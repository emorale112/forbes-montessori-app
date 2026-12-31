import { useCallback, useEffect, useState } from "react";
import {
  CalendarCheck,
  Clock,
  Heart,
  Lock,
  MessageSquare,
  Newspaper,
  Send,
  Sparkles,
} from "lucide-react";
import type {
  CareLogItem,
  MessageItem,
  NewsletterItem,
  SignupEventItem,
  StudentDetailResponse,
  StudentSummary,
} from "../types.ts";

interface ParentPortalViewProps {
  students: StudentSummary[];
}

export function ParentPortalView({ students }: ParentPortalViewProps) {
  const [tab, setTab] = useState<"feed" | "progress" | "messages" | "community">("feed");
  const [selectedId, setSelectedId] = useState<string>(students[0]?.id ?? "");
  const [detail, setDetail] = useState<StudentDetailResponse | null>(null);
  const [loading, setLoading] = useState(false);

  const [careLogs, setCareLogs] = useState<CareLogItem[]>([]);
  const [attendanceStatus, setAttendanceStatus] = useState<string | null>(null);

  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [quietHours, setQuietHours] = useState("");
  const [draftMsg, setDraftMsg] = useState("");

  const [newsletters, setNewsletters] = useState<NewsletterItem[]>([]);
  const [signupEvents, setSignupEvents] = useState<SignupEventItem[]>([]);
  const [signupMessage, setSignupMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedId && students[0]) {
      setSelectedId(students[0].id);
    }
  }, [students, selectedId]);

  useEffect(() => {
    if (!selectedId) return;
    let cancelled = false;
    setLoading(true);
    Promise.all([
      fetch(`/api/students/${encodeURIComponent(selectedId)}`).then((r) =>
        r.ok ? (r.json() as Promise<StudentDetailResponse>) : null
      ),
      fetch(`/api/care-logs?studentId=${encodeURIComponent(selectedId)}`).then((r) =>
        r.ok
          ? (r.json() as Promise<{ careLogs: CareLogItem[]; attendance: { status: string } | null }>)
          : null
      ),
    ])
      .then(([stuData, careData]) => {
        if (cancelled) return;
        setDetail(stuData);
        setCareLogs(careData?.careLogs ?? []);
        setAttendanceStatus(careData?.attendance?.status ?? null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedId]);

  const loadFamilyComms = useCallback(async () => {
    const activeHouseholdId =
      students.find((s) => s.id === selectedId)?.householdId ?? students[0]?.householdId;
    const msgQs = activeHouseholdId
      ? `?householdId=${encodeURIComponent(activeHouseholdId)}`
      : "";
    const [mRes, nRes, sRes, uRes] = await Promise.all([
      fetch(`/api/messages${msgQs}`),
      fetch("/api/newsletters"),
      fetch("/api/signups"),
      fetch("/api/messages/unread"),
    ]);
    if (mRes.ok) {
      const mData = (await mRes.json()) as { messages: MessageItem[]; quietHours: string };
      setMessages(mData.messages);
      setQuietHours(mData.quietHours);
    }
    if (nRes.ok) {
      const nData = (await nRes.json()) as { newsletters: NewsletterItem[] };
      setNewsletters(nData.newsletters);
    }
    if (sRes.ok) {
      const sData = (await sRes.json()) as { events: SignupEventItem[] };
      setSignupEvents(sData.events);
    }
    if (uRes.ok) {
      const uData = (await uRes.json()) as { totalUnread?: number };
      setUnreadCount(uData.totalUnread ?? 0);
    }
  }, [selectedId, students]);

  useEffect(() => {
    void loadFamilyComms();
  }, [loadFamilyComms]);

  // Live 15-second auto-refresh for parent messages & community updates
  useEffect(() => {
    const id = window.setInterval(() => {
      void loadFamilyComms();
    }, 15_000);
    return () => window.clearInterval(id);
  }, [loadFamilyComms]);

  // Mark thread read automatically when family opens Messages tab
  useEffect(() => {
    if (tab !== "messages" || unreadCount === 0) return;
    const activeHouseholdId =
      students.find((s) => s.id === selectedId)?.householdId ?? students[0]?.householdId;
    void fetch("/api/messages/mark-read", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ householdId: activeHouseholdId }),
    }).then((res) => {
      if (res.ok) setUnreadCount(0);
    });
  }, [tab, unreadCount, selectedId, students]);

  async function handleSendParentMsg(e: React.FormEvent) {
    e.preventDefault();
    if (!draftMsg.trim()) return;
    const activeHouseholdId = students.find((s) => s.id === selectedId)?.householdId;
    const res = await fetch("/api/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ householdId: activeHouseholdId, body: draftMsg.trim() }),
    });
    if (res.ok) {
      setDraftMsg("");
      await loadFamilyComms();
    }
  }

  async function toggleSlotClaim(slotId: string, currentlyMine: boolean) {
    setSignupMessage(null);
    const activeHouseholdId = students.find((s) => s.id === selectedId)?.householdId;
    const res = currentlyMine
      ? await fetch(
          `/api/signups/slots/${encodeURIComponent(slotId)}/claim${
            activeHouseholdId ? `?householdId=${encodeURIComponent(activeHouseholdId)}` : ""
          }`,
          { method: "DELETE" }
        )
      : await fetch(`/api/signups/slots/${encodeURIComponent(slotId)}/claim`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ householdId: activeHouseholdId }),
        });

    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      setSignupMessage(data.error ?? "Could not update signup slot.");
      return;
    }
    setSignupMessage(currentlyMine ? "Signup slot released." : "Slot reserved for your family!");
    await loadFamilyComms();
  }

  const publishedObservations = (detail?.observations ?? []).filter(
    (o) => o.visibility === "PUBLISHED"
  );

  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-[#5D1694] text-white p-5 sm:p-6 border-b-4 border-b-[#EDD015] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 shadow-xs">
        <div>
          <p className="inline-flex items-center gap-1.5 rounded-full bg-[#EDD015]/20 border border-[#EDD015]/50 px-2.5 py-0.5 text-[11px] font-semibold text-[#FDF7CC]">
            <Lock className="h-3 w-3 text-[#EDD015]" />
            Family Portal · Strictly Scoped to One Family
          </p>
          <h1 className="mt-2 text-2xl font-semibold">Forbes Academy Parent Portal</h1>
          <p className="mt-1 text-sm text-white/85">
            Your child&apos;s published moments, Montessori journey, daily care logs, messages, newsletters, and signups.
          </p>
        </div>
        {students.length > 0 && (
          <select
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            aria-label="Select child"
            className="rounded-xl bg-white text-sage-900 px-3 py-2 text-sm font-medium shrink-0"
          >
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.preferredName} {s.lastName} ({s.classroomName})
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Parent Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { key: "feed", label: "Daily Feed & Care", icon: Heart },
          { key: "progress", label: "Montessori Journey", icon: Sparkles },
          { key: "messages", label: "Messages", icon: MessageSquare },
          { key: "community", label: "Newsletters & Signups", icon: Newspaper },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key as typeof tab)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold border cursor-pointer ${
                tab === t.key
                  ? "bg-sage-800 text-white border-sage-800"
                  : "bg-white text-sage-800 border-stone-200 hover:bg-stone-50"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
              {t.key === "messages" && unreadCount > 0 && (
                <span className="rounded-full bg-[#EDD015] text-[#26133B] px-1.5 py-0.5 text-[10px] font-bold">
                  {unreadCount}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {loading && !detail ? (
        <div className="rounded-2xl bg-white border border-stone-200 p-8 text-center text-sm text-sage-700">
          Loading family portal...
        </div>
      ) : tab === "feed" && detail ? (
        <div className="space-y-4">
          {(attendanceStatus || careLogs.length > 0) && (
            <section className="rounded-2xl bg-[#FDF7CC] border border-[#E0C304]/45 p-4 space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-[#481278]">
                <span>Today&apos;s Daily Care Summary</span>
                {attendanceStatus && (
                  <span className="rounded-full bg-white px-2.5 py-0.5 text-[10px]">
                    {attendanceStatus.replace("_", " ")}
                  </span>
                )}
              </div>
              {careLogs.map((log) => (
                <p key={log.id} className="text-xs text-[#26133B]">
                  <strong>{log.category.replace("_", " ")}:</strong> {log.summary}
                </p>
              ))}
            </section>
          )}

          <section className="rounded-2xl bg-white border border-stone-200 p-5 space-y-3">
            <h2 className="text-base font-semibold text-sage-900 flex items-center gap-2">
              <Heart className="h-4 w-4 text-terracotta-500" />
              Moments Shared for {detail.student.preferredName}
            </h2>
            {publishedObservations.length === 0 ? (
              <p className="text-sm text-sage-700/75">
                No published updates yet. Internal notes stay private to guides.
              </p>
            ) : (
              <div className="space-y-3">
                {publishedObservations.map((obs) => (
                  <article
                    key={obs.id}
                    className="rounded-xl bg-stone-50 border border-stone-200 p-4 space-y-2.5"
                  >
                    <div className="flex items-center justify-between text-xs text-sage-700/80">
                      <span className="font-medium text-sage-800">
                        {obs.lesson ? `Work: ${obs.lesson.title}` : "Daily Classroom Moment"}
                      </span>
                      <span>
                        {new Date(obs.observedAt).toLocaleDateString("en-US", {
                          month: "long",
                          day: "numeric",
                        })}
                      </span>
                    </div>
                    <p className="text-sm text-sage-900 leading-relaxed">{obs.body}</p>
                    {(obs.media ?? []).length > 0 && (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {(obs.media ?? []).map((m) =>
                          m.mediaType === "VIDEO" ? (
                            <video
                              key={m.id}
                              src={m.url}
                              controls
                              className="rounded-xl w-full h-40 object-cover bg-black"
                            />
                          ) : (
                            <img
                              key={m.id}
                              src={m.url}
                              alt={m.caption ?? "Shared classroom photo"}
                              className="rounded-xl w-full h-40 object-cover border border-stone-200"
                            />
                          )
                        )}
                      </div>
                    )}
                    <div className="flex flex-wrap gap-1.5">
                      {obs.domains.map((domain) => (
                        <span
                          key={domain}
                          className="rounded-full bg-sage-100 text-sage-800 px-2.5 py-0.5 text-[11px] font-medium"
                        >
                          {domain}
                        </span>
                      ))}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : tab === "progress" && detail ? (
        <section className="rounded-2xl bg-white border border-stone-200 p-5 space-y-3">
          <h2 className="text-base font-semibold text-sage-900 flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-sage-800" />
            {detail.student.preferredName}&apos;s Montessori Journey
          </h2>
          {detail.progress.length === 0 ? (
            <p className="text-sm text-sage-700/75">No lessons shared yet.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {detail.progress.map((item) => (
                <div
                  key={item.curriculumItemId}
                  className="rounded-xl border border-stone-200 p-4 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-sage-900">{item.lesson.title}</p>
                      <p className="text-xs text-sage-700/80">{item.lesson.area}</p>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold shrink-0 ${
                        item.status === "MASTERED"
                          ? "bg-emerald-100 text-emerald-800"
                          : item.status === "PRACTICED"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-sky-50 text-sky-700"
                      }`}
                    >
                      {item.status === "MASTERED"
                        ? "Confident & Independent"
                        : item.status === "PRACTICED"
                        ? "Practicing"
                        : "Recently Introduced"}
                    </span>
                  </div>
                  {item.lesson.parentFriendlySummary && (
                    <p className="text-xs text-sage-900/80 leading-relaxed">
                      {item.lesson.parentFriendlySummary}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      ) : tab === "messages" ? (
        <section className="rounded-2xl bg-white border border-stone-200 flex flex-col h-[420px]">
          <div className="px-4 py-3 border-b border-stone-200 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-sage-900">Messages with Guides</p>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#FDF7CC] px-2.5 py-0.5 text-[10px] font-semibold text-[#481278]">
              <Clock className="h-3 w-3" />
              Quiet Hours: {quietHours || "Evenings & Weekends"}
            </span>
          </div>
          <div className="flex-1 overflow-y-auto p-4 space-y-2.5 bg-stone-50/40">
            {messages.length === 0 ? (
              <p className="text-xs text-sage-700/70 text-center py-8">
                Send a note directly to your child&apos;s teaching team here.
              </p>
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  className={`rounded-2xl px-3.5 py-2.5 max-w-[85%] text-xs space-y-1 ${
                    m.senderRole === "PARENT"
                      ? "bg-[#5D1694] text-white ml-auto"
                      : "bg-white border border-stone-200 mr-auto"
                  }`}
                >
                  <p className="font-semibold opacity-90">{m.senderName}</p>
                  <p className="leading-relaxed whitespace-pre-wrap">{m.body}</p>
                </div>
              ))
            )}
          </div>
          <form onSubmit={(e) => void handleSendParentMsg(e)} className="p-3 border-t border-stone-200 flex gap-2">
            <input
              type="text"
              value={draftMsg}
              onChange={(e) => setDraftMsg(e.target.value)}
              placeholder="Write a message to your guides..."
              className="flex-1 rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={!draftMsg.trim()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-sage-800 px-4 py-2 text-xs font-semibold text-white hover:bg-sage-700 disabled:opacity-50 cursor-pointer"
            >
              <Send className="h-3.5 w-3.5" />
              Send
            </button>
          </form>
        </section>
      ) : (
        <div className="space-y-5">
          {signupMessage && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs font-medium text-emerald-800">
              {signupMessage}
            </div>
          )}

          <section className="space-y-3">
            <h2 className="text-base font-semibold text-sage-900 flex items-center gap-2">
              <CalendarCheck className="h-4 w-4 text-sage-800" />
              Conferences &amp; Volunteer Signups
            </h2>
            {signupEvents.map((ev) => (
              <article key={ev.id} className="rounded-2xl bg-white border border-stone-200 p-5 space-y-3">
                <div>
                  <span className="rounded-full bg-[#FDF7CC] text-[#481278] px-2.5 py-0.5 text-[10px] font-semibold">
                    {ev.category}
                  </span>
                  <h3 className="text-base font-semibold text-sage-900 mt-1">{ev.title}</h3>
                  {ev.description && <p className="text-xs text-sage-700/85 mt-0.5">{ev.description}</p>}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {ev.slots.map((slot) => (
                    <div
                      key={slot.id}
                      className="rounded-xl bg-stone-50 border border-stone-200 p-3 flex items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-sage-900">{slot.label}</p>
                        <p className="text-[11px] text-sage-700/80">
                          {slot.claimedCount}/{slot.capacity} reserved
                        </p>
                      </div>
                      {slot.claimedByMe ? (
                        <button
                          type="button"
                          onClick={() => void toggleSlotClaim(slot.id, true)}
                          className="rounded-lg bg-emerald-100 text-emerald-800 px-2.5 py-1 text-[11px] font-semibold hover:bg-red-50 hover:text-red-700 cursor-pointer"
                        >
                          Reserved (Cancel)
                        </button>
                      ) : slot.isFull ? (
                        <span className="rounded-full bg-stone-200 text-sage-700 px-2 py-0.5 text-[10px] font-semibold">
                          Full
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void toggleSlotClaim(slot.id, false)}
                          className="rounded-lg bg-sage-800 text-white px-2.5 py-1 text-[11px] font-semibold hover:bg-sage-700 cursor-pointer"
                        >
                          Reserve
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </article>
            ))}
          </section>

          <section className="space-y-3">
            <h2 className="text-base font-semibold text-sage-900 flex items-center gap-2">
              <Newspaper className="h-4 w-4 text-sage-800" />
              Published Newsletters
            </h2>
            {newsletters.length === 0 ? (
              <p className="text-sm text-sage-700/75 rounded-2xl bg-white border border-stone-200 p-5">
                No published newsletters yet.
              </p>
            ) : (
              newsletters.map((nl) => (
                <article key={nl.id} className="rounded-2xl bg-white border border-stone-200 p-5 space-y-2">
                  <p className="text-xs text-sage-700 font-medium">
                    {nl.monthLabel} · {nl.classroomName}
                  </p>
                  <h3 className="text-base font-semibold text-sage-900">{nl.title}</h3>
                  <p className="text-sm text-sage-900/85 whitespace-pre-wrap leading-relaxed">{nl.body}</p>
                </article>
              ))
            )}
          </section>
        </div>
      )}
    </div>
  );
}
