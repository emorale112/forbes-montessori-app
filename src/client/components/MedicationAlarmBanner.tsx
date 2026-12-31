import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertOctagon,
  Bell,
  BellOff,
  CheckCircle2,
  Clock,
  Pill,
  Volume2,
  VolumeX,
} from "lucide-react";
import type { MedicationLogStatus, MedicationScheduleItem } from "../types.ts";

export function localIsoDate(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function formatTime12h(hhmm: string): string {
  const parts = hhmm.split(":");
  if (parts.length !== 2) return hhmm;
  const h = Number(parts[0]);
  const m = Number(parts[1]);
  if (Number.isNaN(h) || Number.isNaN(m)) return hhmm;
  const period = h >= 12 ? "PM" : "AM";
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, "0")} ${period}`;
}

export type MedUrgency = "OVERDUE" | "DUE_NOW" | "UPCOMING" | "SCHEDULED" | "LOGGED";

export function getMedUrgency(item: MedicationScheduleItem, now: Date): {
  urgency: MedUrgency;
  diffMinutes: number;
} {
  if (item.log) return { urgency: "LOGGED", diffMinutes: 0 };
  const [hStr, mStr] = item.scheduledTime.split(":");
  const schedMinutes = Number(hStr) * 60 + Number(mStr);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const diffMinutes = schedMinutes - nowMinutes;

  if (diffMinutes < -10) return { urgency: "OVERDUE", diffMinutes };
  if (diffMinutes <= 0) return { urgency: "DUE_NOW", diffMinutes };
  if (diffMinutes <= 15) return { urgency: "UPCOMING", diffMinutes };
  return { urgency: "SCHEDULED", diffMinutes };
}

interface MedicationAlarmBannerProps {
  selectedClassroomId: string;
  refreshTrigger: number;
  onLogged: () => void;
}

const SOUND_PREF_KEY = "forbes_med_alarm_sound";
const SNOOZE_MS = 5 * 60 * 1000;

export function MedicationAlarmBanner({
  selectedClassroomId,
  refreshTrigger,
  onLogged,
}: MedicationAlarmBannerProps) {
  const [medications, setMedications] = useState<MedicationScheduleItem[]>([]);
  const [now, setNow] = useState<Date>(() => new Date());
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SOUND_PREF_KEY) === "1";
    } catch {
      return false;
    }
  });
  const [snoozedUntil, setSnoozedUntil] = useState<Record<string, number>>({});
  const [loggingId, setLoggingId] = useState<string | null>(null);
  const [skipMenuId, setSkipMenuId] = useState<string | null>(null);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const lastChimeRef = useRef<number>(0);
  const notifiedKeysRef = useRef<Set<string>>(new Set());

  const playChime = useCallback((urgent: boolean) => {
    try {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === "suspended") {
        void ctx.resume();
      }

      const start = ctx.currentTime + 0.02;
      const tones = urgent ? [784, 988, 784] : [587, 880];
      tones.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = urgent ? "triangle" : "sine";
        osc.frequency.setValueAtTime(freq, start + idx * 0.22);
        gain.gain.setValueAtTime(0.001, start + idx * 0.22);
        gain.gain.exponentialRampToValueAtTime(0.18, start + idx * 0.22 + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, start + idx * 0.22 + 0.2);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start + idx * 0.22);
        osc.stop(start + idx * 0.22 + 0.21);
      });
    } catch {
      // Ignore autoplay errors on locked devices
    }
  }, []);

  const fetchToday = useCallback(async () => {
    const params = new URLSearchParams({ date: localIsoDate() });
    if (selectedClassroomId) params.set("classroomId", selectedClassroomId);
    try {
      const res = await fetch(`/api/medications/today?${params.toString()}`);
      if (!res.ok) return;
      const data = (await res.json()) as { medications: MedicationScheduleItem[] };
      setMedications(data.medications);
    } catch {
      // Keep prior schedule silently during transient network hiccups
    }
  }, [selectedClassroomId]);

  useEffect(() => {
    void fetchToday();
  }, [fetchToday, refreshTrigger]);

  // Poll server every 30s
  useEffect(() => {
    const id = window.setInterval(() => {
      void fetchToday();
    }, 30_000);
    return () => window.clearInterval(id);
  }, [fetchToday]);

  // Re-evaluate local clock every 15s
  useEffect(() => {
    const id = window.setInterval(() => {
      setNow(new Date());
    }, 15_000);
    return () => window.clearInterval(id);
  }, []);

  const nowMs = now.getTime();
  const pendingMeds = medications.filter((m) => !m.log);

  const alertedItems = pendingMeds
    .map((item) => ({ item, ...getMedUrgency(item, now) }))
    .filter((x) => {
      if (x.urgency !== "OVERDUE" && x.urgency !== "DUE_NOW" && x.urgency !== "UPCOMING") {
        return false;
      }
      const until = snoozedUntil[x.item.id] ?? 0;
      return nowMs >= until;
    })
    .sort((a, b) => {
      const rank: Record<MedUrgency, number> = {
        OVERDUE: 0,
        DUE_NOW: 1,
        UPCOMING: 2,
        SCHEDULED: 3,
        LOGGED: 4,
      };
      if (rank[a.urgency] !== rank[b.urgency]) return rank[a.urgency] - rank[b.urgency];
      return a.item.scheduledTime.localeCompare(b.item.scheduledTime);
    });

  const hasOverdue = alertedItems.some((x) => x.urgency === "OVERDUE");
  const hasDueNow = alertedItems.some((x) => x.urgency === "DUE_NOW");

  // Audio chime + Browser Notification trigger
  useEffect(() => {
    if (!hasOverdue && !hasDueNow) return;

    const elapsed = Date.now() - lastChimeRef.current;
    if (soundEnabled && elapsed >= 29_000) {
      playChime(hasOverdue);
      lastChimeRef.current = Date.now();
    }

    if (typeof Notification !== "undefined" && Notification.permission === "granted") {
      for (const entry of alertedItems) {
        if (entry.urgency !== "OVERDUE" && entry.urgency !== "DUE_NOW") continue;
        const key = `${localIsoDate()}:${entry.item.id}:${entry.urgency}`;
        if (notifiedKeysRef.current.has(key)) continue;
        notifiedKeysRef.current.add(key);
        new Notification(
          entry.urgency === "OVERDUE"
            ? `OVERDUE Medication: ${entry.item.studentName}`
            : `Medication Due Now: ${entry.item.studentName}`,
          {
            body: `${entry.item.medicationName} (${entry.item.dosage}) scheduled for ${formatTime12h(
              entry.item.scheduledTime
            )}`,
            tag: key,
          }
        );
      }
    }
  }, [alertedItems, hasDueNow, hasOverdue, playChime, soundEnabled]);

  function toggleSound() {
    const next = !soundEnabled;
    setSoundEnabled(next);
    try {
      localStorage.setItem(SOUND_PREF_KEY, next ? "1" : "0");
    } catch {
      // ignore storage failure
    }
    if (next) {
      playChime(false);
      lastChimeRef.current = Date.now();
      if (typeof Notification !== "undefined" && Notification.permission === "default") {
        void Notification.requestPermission().catch(() => undefined);
      }
    }
  }

  async function logDose(id: string, status: MedicationLogStatus) {
    setLoggingId(id);
    setSkipMenuId(null);
    try {
      const res = await fetch(`/api/medications/${encodeURIComponent(id)}/log`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date: localIsoDate(), status }),
      });
      if (res.ok) {
        await fetchToday();
        onLogged();
      }
    } finally {
      setLoggingId(null);
    }
  }

  function snooze(id: string) {
    setSnoozedUntil((prev) => ({ ...prev, [id]: Date.now() + SNOOZE_MS }));
  }

  // Show a calm, slim bar if doses are scheduled later today so staff can unlock sound early
  if (alertedItems.length === 0) {
    if (pendingMeds.length === 0) return null;
    const nextMed = pendingMeds[0];
    return (
      <div className="mb-4 rounded-xl bg-[#F8F4FC] border border-[#5D1694]/15 px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 text-[#481278]">
          <Pill className="h-3.5 w-3.5 shrink-0" />
          <span>
            <strong>{pendingMeds.length}</strong> medication{pendingMeds.length === 1 ? "" : "s"} remaining today · Next:{" "}
            <strong>
              {nextMed.studentName} at {formatTime12h(nextMed.scheduledTime)}
            </strong>
          </span>
        </div>
        <button
          type="button"
          onClick={toggleSound}
          className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold border transition-colors cursor-pointer ${
            soundEnabled
              ? "bg-[#5D1694] text-white border-[#5D1694]"
              : "bg-white text-[#481278] border-[#5D1694]/25 hover:bg-[#5D1694]/5"
          }`}
        >
          {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
          {soundEnabled ? "Alarms On" : "Enable Alarm Sound"}
        </button>
      </div>
    );
  }

  const containerStyle = hasOverdue
    ? "bg-red-600 text-white border-red-700 shadow-lg"
    : hasDueNow
    ? "bg-amber-500 text-[#26133B] border-amber-600 shadow-md"
    : "bg-[#FDF7CC] text-[#26133B] border-[#EDD015]";

  return (
    <section
      role="alert"
      aria-live="assertive"
      className={`mb-5 rounded-2xl border-2 p-4 space-y-3 ${containerStyle}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-bold text-sm">
          {hasOverdue ? (
            <AlertOctagon className="h-5 w-5 shrink-0 animate-pulse" />
          ) : hasDueNow ? (
            <Bell className="h-5 w-5 shrink-0 animate-bounce" />
          ) : (
            <Clock className="h-5 w-5 shrink-0" />
          )}
          <span>
            {hasOverdue
              ? "OVERDUE Medication Alert"
              : hasDueNow
              ? "Medication Due Now"
              : "Upcoming Medication (within 15 min)"}
          </span>
        </div>
        <button
          type="button"
          onClick={toggleSound}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold border cursor-pointer ${
            hasOverdue
              ? "bg-white/15 border-white/40 text-white hover:bg-white/25"
              : "bg-white/80 border-black/15 text-[#26133B] hover:bg-white"
          }`}
        >
          {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
          {soundEnabled ? "Sound On" : "Sound Off — Tap to Enable"}
        </button>
      </div>

      <div className="space-y-2">
        {alertedItems.map(({ item, urgency, diffMinutes }) => {
          const isBusy = loggingId === item.id;
          const timeBadge =
            urgency === "OVERDUE"
              ? `${Math.abs(diffMinutes)} min overdue`
              : urgency === "DUE_NOW"
              ? "Due now"
              : `In ${diffMinutes} min`;
          return (
            <div
              key={item.id}
              className={`rounded-xl p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${
                hasOverdue ? "bg-white text-[#26133B]" : "bg-white/95 text-[#26133B]"
              }`}
            >
              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-sm">{item.studentName}</span>
                  <span className="text-xs font-medium text-sage-700">
                    {item.classroomName}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                      urgency === "OVERDUE"
                        ? "bg-red-100 text-red-800"
                        : urgency === "DUE_NOW"
                        ? "bg-amber-100 text-amber-900"
                        : "bg-[#FDF7CC] text-[#481278]"
                    }`}
                  >
                    {formatTime12h(item.scheduledTime)} · {timeBadge}
                  </span>
                </div>
                <p className="text-xs font-semibold text-[#481278]">
                  {item.medicationName} — {item.dosage}
                </p>
                {item.instructions && (
                  <p className="text-xs text-sage-700">{item.instructions}</p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void logDose(item.id, "GIVEN")}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {isBusy ? "Saving..." : "Mark Given"}
                </button>
                {skipMenuId === item.id ? (
                  <>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void logDose(item.id, "SKIPPED")}
                      className="rounded-xl bg-stone-200 px-2.5 py-2 text-xs font-semibold text-sage-900 hover:bg-stone-300 cursor-pointer"
                    >
                      Skip
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void logDose(item.id, "ABSENT")}
                      className="rounded-xl bg-stone-200 px-2.5 py-2 text-xs font-semibold text-sage-900 hover:bg-stone-300 cursor-pointer"
                    >
                      Absent
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void logDose(item.id, "REFUSED")}
                      className="rounded-xl bg-red-100 px-2.5 py-2 text-xs font-semibold text-red-800 hover:bg-red-200 cursor-pointer"
                    >
                      Refused
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => setSkipMenuId(item.id)}
                    className="rounded-xl border border-stone-300 bg-white px-2.5 py-2 text-xs font-semibold text-sage-800 hover:bg-stone-100 cursor-pointer"
                  >
                    Skip / Absent
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => snooze(item.id)}
                  className="inline-flex items-center gap-1 rounded-xl border border-stone-300 bg-white px-2.5 py-2 text-xs font-semibold text-sage-700 hover:bg-stone-100 cursor-pointer"
                  title="Snooze alarm chime for 5 minutes"
                >
                  <BellOff className="h-3.5 w-3.5" />
                  Snooze 5m
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
