import { useCallback, useEffect, useState } from "react";
import {
  Cake,
  CalendarCheck,
  CalendarPlus,
  Clock,
  Heart,
  Lock,
  MessageSquare,
  Newspaper,
  Send,
  Sparkles,
} from "lucide-react";
import { NewsletterCard } from "./NewsletterCard.tsx";
import { getProfileTheme, getStudentBirthdayInfo, ordinalAge } from "../studentTheme.ts";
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
  uiTheme?: "editorial" | "classic";
}

export function ParentPortalView({ students, uiTheme = "editorial" }: ParentPortalViewProps) {
  const isEditorial = uiTheme === "editorial";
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

  const [slotNotes, setSlotNotes] = useState<Record<string, string>>({});

  function downloadSignupIcs(ev: SignupEventItem, slotLabel: string) {
    const cleanSlug = ev.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "event";
    const dateDigits = ev.eventDate ? ev.eventDate.replace(/-/g, "") : new Date().toISOString().slice(0, 10).replace(/-/g, "");

    // Parse optional "9:00 AM – 9:20 AM" style range from slot label
    const timeMatches = [...slotLabel.matchAll(/(\d{1,2}):(\d{2})\s*(AM|PM)/gi)];
    const to24 = (hStr: string, mStr: string, ap: string) => {
      let h = Number(hStr);
      if (ap.toUpperCase() === "PM" && h < 12) h += 12;
      if (ap.toUpperCase() === "AM" && h === 12) h = 0;
      return `${String(h).padStart(2, "0")}${mStr}00`;
    };

    const dtLines =
      timeMatches.length >= 2
        ? [
            `DTSTART:${dateDigits}T${to24(timeMatches[0][1], timeMatches[0][2], timeMatches[0][3])}`,
            `DTEND:${dateDigits}T${to24(timeMatches[1][1], timeMatches[1][2], timeMatches[1][3])}`,
          ]
        : [`DTSTART;VALUE=DATE:${dateDigits}`];

    const escapeIcs = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
    const ics = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Forbes Academy Montessori//Parent Portal//EN",
      "BEGIN:VEVENT",
      `UID:${ev.id}-${Date.now()}@portal.forbes.academy`,
      ...dtLines,
      `SUMMARY:${escapeIcs(`${ev.title} (${slotLabel})`)}`,
      `DESCRIPTION:${escapeIcs([ev.description, ev.classroomName].filter(Boolean).join(" · "))}`,
      "LOCATION:Forbes Academy Montessori",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");

    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${cleanSlug}.ics`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function toggleSlotClaim(slotId: string, currentlyMine: boolean) {
    setSignupMessage(null);
    const activeHouseholdId = students.find((s) => s.id === selectedId)?.householdId;
    const note = (slotNotes[slotId] ?? "").trim();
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
          body: JSON.stringify({ householdId: activeHouseholdId, notes: note || undefined }),
        });

    const data = (await res.json()) as { emailSent?: boolean; error?: string };
    if (!res.ok) {
      setSignupMessage(data.error ?? "Could not update signup slot.");
      return;
    }
    if (!currentlyMine) {
      setSlotNotes((prev) => ({ ...prev, [slotId]: "" }));
    }
    setSignupMessage(
      currentlyMine
        ? data.emailSent
          ? "Signup slot released. Cancellation email sent!"
          : "Signup slot released."
        : data.emailSent
        ? "Slot reserved! Confirmation email sent to your inbox."
        : "Slot reserved for your family!"
    );
    await loadFamilyComms();
  }

  const publishedObservations = (detail?.observations ?? []).filter(
    (o) => o.visibility === "PUBLISHED"
  );
  const activeStudent = students.find((s) => s.id === selectedId) ?? null;
  const activeTheme = getProfileTheme(activeStudent?.customFields.profile_theme);
  const activeBday = getStudentBirthdayInfo(activeStudent?.dateOfBirth);

  return (
    <div className="space-y-5">
      {isEditorial ? (
        <div className="rounded-2xl bg-white border border-[#EAECEF] border-l-4 border-l-[#7C3AED] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 shadow-xs">
          <div className="flex items-center gap-4">
            {activeStudent?.avatarUrl ? (
              <img
                src={activeStudent.avatarUrl}
                alt={`${activeStudent.preferredName} portrait`}
                className="h-14 w-14 rounded-2xl object-cover ring-2 ring-[#DDD6FE] shrink-0"
              />
            ) : activeStudent ? (
              <div
                className={`h-14 w-14 rounded-2xl ${activeTheme.avatarBgClass} ${activeTheme.avatarTextClass} ring-2 ring-[#DDD6FE] font-semibold text-lg flex items-center justify-center shrink-0`}
              >
                {activeStudent.firstName[0]}
                {activeStudent.lastName[0]}
              </div>
            ) : null}
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-widest text-[#6D28D9] flex items-center gap-1.5">
                <Lock className="h-3 w-3" />
                Family Portal · Private to Your Household
              </p>
              <h1 className="mt-1 font-editorial text-3xl font-bold text-[#111827]">
                Forbes Academy Parent Portal
              </h1>
              <p className="mt-0.5 text-sm text-[#6B7280]">
                Your child&apos;s published moments, Montessori journey, daily care logs, messages, newsletters, and signups.
              </p>
            </div>
          </div>
          {students.length > 0 && (
            <select
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
              aria-label="Select child"
              className="rounded-xl bg-[#FCFCFD] border border-[#EAECEF] text-[#111827] px-3 py-2 text-sm font-medium shrink-0"
            >
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.preferredName} {s.lastName} ({s.classroomName})
                </option>
              ))}
            </select>
          )}
        </div>
      ) : (
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#5D1694] via-[#6D28D9] to-[#7E34B3] text-white p-5 sm:p-6 border-b-4 border-b-[#EDD015] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 shadow-md">
          <div className="pointer-events-none absolute -top-10 -right-10 h-36 w-36 rounded-full bg-white/10" />
          <div className="relative flex items-center gap-3.5">
            {activeStudent?.avatarUrl ? (
              <img
                src={activeStudent.avatarUrl}
                alt={`${activeStudent.preferredName} portrait`}
                className="h-14 w-14 rounded-2xl object-cover ring-2 ring-[#EDD015] shrink-0"
              />
            ) : activeStudent ? (
              <div
                className={`h-14 w-14 rounded-2xl ${activeTheme.avatarBgClass} ${activeTheme.avatarTextClass} ring-2 ring-[#EDD015] font-semibold text-lg flex items-center justify-center shrink-0`}
              >
                {activeStudent.firstName[0]}
                {activeStudent.lastName[0]}
              </div>
            ) : null}
            <div>
              <p className="inline-flex items-center gap-1.5 rounded-full bg-[#EDD015]/20 border border-[#EDD015]/50 px-2.5 py-0.5 text-[11px] font-semibold text-[#FDF7CC]">
                <Lock className="h-3 w-3 text-[#EDD015]" />
                Family Portal · Strictly Scoped to One Family
              </p>
              <h1 className="mt-1.5 text-2xl font-semibold">Forbes Academy Parent Portal</h1>
              <p className="mt-0.5 text-sm text-white/85">
                Your child&apos;s published moments, Montessori journey, daily care logs, messages, newsletters, and signups.
              </p>
            </div>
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
      )}

      {activeStudent && activeBday && (
        <div
          className={`rounded-2xl p-4 flex items-center gap-3 ${
            isEditorial
              ? "editorial-band-gold border border-[#FDE68A] text-[#111827]"
              : "bg-[#FDF7CC] border border-[#EDD015] text-[#26133B]"
          }`}
        >
          <div className="h-10 w-10 rounded-full bg-[#5D1694] text-[#EDD015] flex items-center justify-center shrink-0">
            <Cake className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-semibold">
              {activeBday.isToday
                ? `Happy ${ordinalAge(activeBday.turningAge)} Birthday, ${activeStudent.preferredName}!`
                : `${activeStudent.preferredName}'s ${ordinalAge(activeBday.turningAge)} Birthday is ${activeBday.label.toLowerCase()}!`}
            </p>
            <p className={`text-xs ${isEditorial ? "text-[#92400E]" : "text-[#481278]"}`}>
              Celebrating another joyful Montessori Walk Around the Sun at Forbes Academy.
            </p>
          </div>
        </div>
      )}

      {/* Parent Tabs */}
      <div className={isEditorial ? "flex flex-wrap gap-1 border-b border-[#EAECEF] pb-0.5" : "flex flex-wrap gap-2"}>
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
              className={
                isEditorial
                  ? `inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
                      tab === t.key
                        ? "border-[#6D28D9] text-[#111827]"
                        : "border-transparent text-[#6B7280] hover:text-[#111827]"
                    }`
                  : `inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold border cursor-pointer ${
                      tab === t.key
                        ? "bg-sage-800 text-white border-sage-800"
                        : "bg-white text-sage-800 border-stone-200 hover:bg-stone-50"
                    }`
              }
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
            <section
              className={`rounded-2xl p-4 space-y-2 ${
                isEditorial
                  ? "editorial-band-gold border border-[#EAECEF]"
                  : "bg-[#FDF7CC] border border-[#E0C304]/45"
              }`}
            >
              <div className={`flex items-center justify-between text-xs font-semibold ${isEditorial ? "text-[#92400E]" : "text-[#481278]"}`}>
                <span>Today&apos;s Daily Care Summary</span>
                {attendanceStatus && (
                  <span className="rounded-full bg-white border border-stone-200 px-2.5 py-0.5 text-[10px]">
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

          <section className="rounded-2xl bg-white border border-stone-200 overflow-hidden">
            <div className={isEditorial ? "editorial-band-purple px-5 py-3.5 border-b border-[#EAECEF]" : "px-5 pt-5"}>
              <h2 className="text-base font-semibold text-sage-900 flex items-center gap-2">
                <Heart className={`h-4 w-4 ${isEditorial ? "text-[#7C3AED]" : "text-terracotta-500"}`} />
                Moments Shared for {detail.student.preferredName}
              </h2>
            </div>
            <div className="p-5 space-y-3">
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
                    {obs.lesson?.parentFriendlySummary && (
                      <div
                        className={`rounded-xl px-3.5 py-2.5 text-xs leading-relaxed ${
                          isEditorial
                            ? "editorial-band-purple text-[#374151]"
                            : "bg-[#F8F4FC] border border-[#5D1694]/15 text-[#26133B]"
                        }`}
                      >
                        <span className="font-semibold text-[#5D1694]">
                          Why this Montessori work matters:{" "}
                        </span>
                        {obs.lesson.parentFriendlySummary}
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
            </div>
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
          <div className={`px-4 py-3 border-b border-stone-200 flex flex-wrap items-center justify-between gap-2 ${isEditorial ? "editorial-band-blue" : ""}`}>
            <p className="text-sm font-semibold text-sage-900">Messages with Guides</p>
            <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${isEditorial ? "bg-white border border-[#FDE68A] text-[#92400E]" : "bg-[#FDF7CC] text-[#481278]"}`}>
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
            {signupEvents.length === 0 ? (
              <p className="text-sm text-sage-700/75 rounded-2xl bg-white border border-stone-200 p-5">
                No open signups right now.
              </p>
            ) : (
              signupEvents.map((ev) => (
                <article key={ev.id} className="rounded-2xl bg-white border border-stone-200 p-5 space-y-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${isEditorial ? "bg-[#FEF9E7] text-[#92400E]" : "bg-[#FDF7CC] text-[#481278]"}`}>
                        {ev.category}
                      </span>
                      <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-medium ${isEditorial ? "bg-[#F5F3FF] text-[#5D1694]" : "bg-[#F8F4FC] text-[#481278]"}`}>
                        {ev.classroomName}
                      </span>
                      {ev.eventDate && (
                        <span className="rounded-full bg-stone-100 text-sage-700 px-2.5 py-0.5 text-[10px] font-medium">
                          {ev.eventDate}
                        </span>
                      )}
                    </div>
                    <h3 className="text-base font-semibold text-sage-900 mt-1.5">{ev.title}</h3>
                    {ev.description && <p className="text-xs text-sage-700/85 mt-0.5">{ev.description}</p>}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {ev.slots.map((slot) => {
                      const myClaim = slot.claims.find((cl) => cl.mine);
                      return (
                        <div
                          key={slot.id}
                          className={`rounded-xl border p-3 space-y-2 text-xs ${
                            slot.claimedByMe
                              ? "bg-emerald-50/60 border-emerald-200"
                              : "bg-stone-50 border-stone-200"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="font-semibold text-sage-900">{slot.label}</p>
                              <p className="text-[11px] text-sage-700/80">
                                {slot.claimedCount}/{slot.capacity} reserved
                              </p>
                              {myClaim?.notes && (
                                <p className="text-[11px] text-emerald-800 mt-0.5">
                                  Note: {myClaim.notes}
                                </p>
                              )}
                            </div>
                            {slot.claimedByMe ? (
                              <button
                                type="button"
                                onClick={() => void toggleSlotClaim(slot.id, true)}
                                className="rounded-lg bg-emerald-100 text-emerald-800 px-2.5 py-1 text-[11px] font-semibold hover:bg-red-50 hover:text-red-700 cursor-pointer shrink-0"
                              >
                                Cancel
                              </button>
                            ) : slot.isFull ? (
                              <span className="rounded-full bg-stone-200 text-sage-700 px-2 py-0.5 text-[10px] font-semibold shrink-0">
                                Full
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => void toggleSlotClaim(slot.id, false)}
                                className="rounded-lg bg-sage-800 text-white px-2.5 py-1 text-[11px] font-semibold hover:bg-sage-700 cursor-pointer shrink-0"
                              >
                                Reserve
                              </button>
                            )}
                          </div>

                          {slot.claimedByMe ? (
                            <button
                              type="button"
                              onClick={() => downloadSignupIcs(ev, slot.label)}
                              className="inline-flex items-center gap-1 rounded-lg bg-white border border-emerald-200 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                            >
                              <CalendarPlus className="h-3.5 w-3.5" />
                              Add to Calendar
                            </button>
                          ) : !slot.isFull ? (
                            <input
                              type="text"
                              value={slotNotes[slot.id] ?? ""}
                              onChange={(e) =>
                                setSlotNotes((prev) => ({ ...prev, [slot.id]: e.target.value }))
                              }
                              placeholder="Optional note (e.g. bringing grapes)"
                              className="w-full rounded-lg bg-white border border-stone-200 px-2.5 py-1 text-[11px]"
                            />
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                </article>
              ))
            )}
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
                <NewsletterCard
                  key={nl.id}
                  title={nl.title}
                  monthLabel={nl.monthLabel}
                  classroomName={nl.classroomName}
                  body={nl.body}
                  templateKey={nl.templateKey}
                  bannerUrl={nl.bannerUrl}
                  blocks={nl.blocks}
                  allowPrint
                />
              ))
            )}
          </section>
        </div>
      )}
    </div>
  );
}
