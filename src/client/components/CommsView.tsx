import { useCallback, useEffect, useState } from "react";
import {
  CalendarPlus,
  CheckCircle2,
  Clock,
  Mail,
  MessageSquare,
  Newspaper,
  Plus,
  Send,
  Trash2,
} from "lucide-react";
import type {
  Classroom,
  MessageItem,
  MessageThreadSummary,
  NewsletterItem,
  SignupEventItem,
} from "../types.ts";

interface CommsViewProps {
  classrooms: Classroom[];
  onUnreadChanged?: () => void;
}

export function CommsView({ classrooms, onUnreadChanged }: CommsViewProps) {
  const [tab, setTab] = useState<"messages" | "newsletters" | "signups">("messages");
  const [toast, setToast] = useState<string | null>(null);

  // Messaging state
  const [threads, setThreads] = useState<MessageThreadSummary[]>([]);
  const [activeHouseholdId, setActiveHouseholdId] = useState<string>("");
  const [threadMessages, setThreadMessages] = useState<MessageItem[]>([]);
  const [quietHours, setQuietHours] = useState("");
  const [draftMessage, setDraftMessage] = useState("");

  // Newsletters state
  const [newsletters, setNewsletters] = useState<NewsletterItem[]>([]);
  const [nlTitle, setNlTitle] = useState("");
  const [nlMonth, setNlMonth] = useState(
    new Date().toLocaleDateString("en-US", { month: "long", year: "numeric" })
  );
  const [nlClassroomId, setNlClassroomId] = useState("");
  const [nlBody, setNlBody] = useState("");

  // Signups state
  const [events, setEvents] = useState<SignupEventItem[]>([]);
  const [evTitle, setEvTitle] = useState("");
  const [evCategory, setEvCategory] = useState("CONFERENCE");
  const [evDate, setEvDate] = useState("");
  const [evDesc, setEvDesc] = useState("");
  const [slotDrafts, setSlotDrafts] = useState<Array<{ label: string; capacity: number }>>([
    { label: "", capacity: 1 },
  ]);

  function flash(msg: string) {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3000);
  }

  const markThreadRead = useCallback(
    async (householdId: string) => {
      if (!householdId) return;
      const res = await fetch("/api/messages/mark-read", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ householdId }),
      });
      if (res.ok) {
        onUnreadChanged?.();
      }
    },
    [onUnreadChanged]
  );

  const loadMessages = useCallback(
    async (hhId?: string, shouldMarkRead = false) => {
      const qs = hhId ? `?householdId=${encodeURIComponent(hhId)}` : "";
      const res = await fetch(`/api/messages${qs}`);
      if (!res.ok) return;
      const data = (await res.json()) as {
        threads: MessageThreadSummary[];
        activeHouseholdId: string | null;
        messages: MessageItem[];
        quietHours: string;
      };
      const resolvedHh = hhId || data.activeHouseholdId || "";
      setThreads(data.threads);
      setActiveHouseholdId(resolvedHh);
      setThreadMessages(data.messages);
      setQuietHours(data.quietHours);

      const targetThread = data.threads.find((t) => t.householdId === resolvedHh);
      if (shouldMarkRead && resolvedHh && (targetThread?.unreadCount ?? 0) > 0) {
        await markThreadRead(resolvedHh);
        setThreads((prev) =>
          prev.map((t) => (t.householdId === resolvedHh ? { ...t, unreadCount: 0 } : t))
        );
      }
    },
    [markThreadRead]
  );

  const loadNewsletters = useCallback(async () => {
    const res = await fetch("/api/newsletters");
    if (!res.ok) return;
    const data = (await res.json()) as { newsletters: NewsletterItem[] };
    setNewsletters(data.newsletters);
  }, []);

  const loadSignups = useCallback(async () => {
    const res = await fetch("/api/signups");
    if (!res.ok) return;
    const data = (await res.json()) as { events: SignupEventItem[] };
    setEvents(data.events);
  }, []);

  useEffect(() => {
    void loadMessages(undefined, true);
    void loadNewsletters();
    void loadSignups();
  }, [loadMessages, loadNewsletters, loadSignups]);

  // Live 15-second auto-refresh while viewing Direct Messages
  useEffect(() => {
    if (tab !== "messages") return;
    const id = window.setInterval(() => {
      void loadMessages(activeHouseholdId || undefined, true);
    }, 15_000);
    return () => window.clearInterval(id);
  }, [tab, activeHouseholdId, loadMessages]);

  async function handleSendMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!activeHouseholdId || !draftMessage.trim()) return;
    const res = await fetch("/api/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ householdId: activeHouseholdId, body: draftMessage.trim() }),
    });
    if (res.ok) {
      setDraftMessage("");
      await loadMessages(activeHouseholdId, false);
      onUnreadChanged?.();
    }
  }

  async function handleCreateNewsletter(status: "DRAFT" | "PUBLISHED") {
    if (!nlTitle.trim() || !nlBody.trim()) return;
    const res = await fetch("/api/newsletters", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: nlTitle.trim(),
        monthLabel: nlMonth.trim(),
        classroomId: nlClassroomId || null,
        body: nlBody.trim(),
        status,
      }),
    });
    if (res.ok) {
      setNlTitle("");
      setNlBody("");
      await loadNewsletters();
      flash(status === "PUBLISHED" ? "Newsletter published to Parent Portal!" : "Saved newsletter draft.");
    }
  }

  async function toggleNewsletterPublish(nl: NewsletterItem) {
    const nextStatus = nl.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED";
    const res = await fetch(`/api/newsletters/${encodeURIComponent(nl.id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      await loadNewsletters();
      flash(nextStatus === "PUBLISHED" ? "Newsletter published!" : "Moved back to Draft.");
    }
  }

  async function handleCreateSignupEvent(e: React.FormEvent) {
    e.preventDefault();
    const cleanSlots = slotDrafts.filter((s) => s.label.trim());
    if (!evTitle.trim() || cleanSlots.length === 0) return;
    const res = await fetch("/api/signups", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: evTitle.trim(),
        category: evCategory,
        eventDate: evDate || null,
        description: evDesc.trim() || null,
        slots: cleanSlots,
      }),
    });
    if (res.ok) {
      setEvTitle("");
      setEvDesc("");
      setEvDate("");
      setSlotDrafts([{ label: "", capacity: 1 }]);
      await loadSignups();
      flash("Signup event published for families!");
    }
  }

  const totalUnread = threads.reduce((sum, t) => sum + (t.unreadCount ?? 0), 0);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-sage-900 flex items-center gap-2">
          <Mail className="h-5 w-5 text-sage-800" />
          Community &amp; Comms Hub
        </h1>
        <p className="text-sm text-sage-700/80">
          Direct 1:1 parent messaging with quiet hours, monthly newsletters, and integrated conference/volunteer signups.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setTab("messages")}
          className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold border cursor-pointer ${
            tab === "messages"
              ? "bg-sage-800 text-white border-sage-800"
              : "bg-white text-sage-800 border-stone-200 hover:bg-stone-50"
          }`}
        >
          <MessageSquare className="h-3.5 w-3.5" />
          Direct Messages
          {totalUnread > 0 && (
            <span className="rounded-full bg-[#EDD015] text-[#26133B] px-1.5 py-0.5 text-[10px] font-bold">
              {totalUnread}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setTab("newsletters")}
          className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold border cursor-pointer ${
            tab === "newsletters"
              ? "bg-sage-800 text-white border-sage-800"
              : "bg-white text-sage-800 border-stone-200 hover:bg-stone-50"
          }`}
        >
          <Newspaper className="h-3.5 w-3.5" />
          Newsletter Studio
        </button>
        <button
          type="button"
          onClick={() => setTab("signups")}
          className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold border cursor-pointer ${
            tab === "signups"
              ? "bg-sage-800 text-white border-sage-800"
              : "bg-white text-sage-800 border-stone-200 hover:bg-stone-50"
          }`}
        >
          <CalendarPlus className="h-3.5 w-3.5" />
          Parent Signups
        </button>
      </div>

      {toast && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs font-medium text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {toast}
        </div>
      )}

      {/* TAB 1: DIRECT MESSAGING */}
      {tab === "messages" && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-2xl bg-white border border-stone-200 p-3 space-y-1.5 max-h-[460px] overflow-y-auto">
            <p className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-sage-700/80">
              Families
            </p>
            {threads.length === 0 ? (
              <p className="px-2 text-xs text-sage-700/70">No families yet.</p>
            ) : (
              threads.map((t) => (
                <button
                  key={t.householdId}
                  type="button"
                  onClick={() => void loadMessages(t.householdId, true)}
                  className={`w-full text-left rounded-xl p-2.5 transition-colors cursor-pointer ${
                    activeHouseholdId === t.householdId
                      ? "bg-sage-100 text-sage-900 border border-sage-800/20"
                      : "hover:bg-stone-50"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold truncate">{t.familyName}</span>
                    {(t.unreadCount ?? 0) > 0 ? (
                      <span className="rounded-full bg-[#EDD015] text-[#26133B] px-1.5 py-0.5 text-[10px] font-bold">
                        {t.unreadCount} new
                      </span>
                    ) : t.messageCount > 0 ? (
                      <span className="rounded-full bg-stone-200 text-sage-700 px-1.5 py-0.5 text-[10px]">
                        {t.messageCount}
                      </span>
                    ) : null}
                  </div>
                  <p className="text-[11px] text-sage-700/75 truncate mt-0.5">
                    {t.lastMessage ? t.lastMessage.body : "No messages yet"}
                  </p>
                </button>
              ))
            )}
          </div>

          <div className="md:col-span-2 rounded-2xl bg-white border border-stone-200 flex flex-col h-[460px]">
            <div className="px-4 py-3 border-b border-stone-200 flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold text-sage-900">
                {threads.find((t) => t.householdId === activeHouseholdId)?.familyName ?? "Select a family"}
              </p>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FDF7CC] px-2.5 py-0.5 text-[10px] font-semibold text-[#481278]">
                <Clock className="h-3 w-3" />
                Quiet Hours: {quietHours || "Evenings & Weekends"}
              </span>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-2.5 bg-stone-50/40">
              {threadMessages.length === 0 ? (
                <p className="text-xs text-sage-700/70 text-center py-8">
                  Start a direct, private conversation with this family inside the portal—no scattered email threads!
                </p>
              ) : (
                threadMessages.map((m) => (
                  <div
                    key={m.id}
                    className={`rounded-2xl px-3.5 py-2.5 max-w-[85%] text-xs space-y-1 ${
                      m.senderRole === "PARENT"
                        ? "bg-white border border-stone-200 mr-auto"
                        : "bg-[#5D1694] text-white ml-auto"
                    }`}
                  >
                    <p className="font-semibold opacity-90">{m.senderName}</p>
                    <p className="leading-relaxed whitespace-pre-wrap">{m.body}</p>
                    <p className="text-[10px] opacity-70">
                      {new Date(m.createdAt).toLocaleString("en-US", {
                        month: "short",
                        day: "numeric",
                        hour: "numeric",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                ))
              )}
            </div>

            <form onSubmit={(e) => void handleSendMessage(e)} className="p-3 border-t border-stone-200 flex gap-2">
              <input
                type="text"
                value={draftMessage}
                onChange={(e) => setDraftMessage(e.target.value)}
                placeholder="Write a message..."
                className="flex-1 rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                disabled={!activeHouseholdId || !draftMessage.trim()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-sage-800 px-4 py-2 text-xs font-semibold text-white hover:bg-sage-700 disabled:opacity-50 cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" />
                Send
              </button>
            </form>
          </div>
        </div>
      )}

      {/* TAB 2: NEWSLETTER STUDIO */}
      {tab === "newsletters" && (
        <div className="space-y-5">
          <div className="rounded-2xl bg-white border border-stone-200 p-5 space-y-3 shadow-xs">
            <h2 className="text-sm font-semibold text-sage-900">Create Monthly Newsletter</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                value={nlTitle}
                onChange={(e) => setNlTitle(e.target.value)}
                placeholder="Title (e.g., January Classroom Highlights)"
                className="sm:col-span-2 rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-sm"
              />
              <input
                type="text"
                value={nlMonth}
                onChange={(e) => setNlMonth(e.target.value)}
                placeholder="Month label"
                className="rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-sm"
              />
            </div>
            <select
              value={nlClassroomId}
              onChange={(e) => setNlClassroomId(e.target.value)}
              className="w-full sm:w-72 rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-sm"
            >
              <option value="">Audience: Whole School</option>
              {classrooms.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  Audience: {cls.name} only
                </option>
              ))}
            </select>
            <textarea
              rows={4}
              value={nlBody}
              onChange={(e) => setNlBody(e.target.value)}
              placeholder="Share classroom highlights, upcoming dates, and Montessori reflections for home..."
              className="w-full rounded-xl bg-stone-50 border border-stone-200 px-3 py-2.5 text-sm"
            />
            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => void handleCreateNewsletter("DRAFT")}
                className="rounded-xl border border-stone-200 px-4 py-2 text-xs font-semibold text-sage-900 hover:bg-stone-50 cursor-pointer"
              >
                Save Draft
              </button>
              <button
                type="button"
                onClick={() => void handleCreateNewsletter("PUBLISHED")}
                className="rounded-xl bg-sage-800 px-4 py-2 text-xs font-semibold text-white hover:bg-sage-700 cursor-pointer"
              >
                Publish to Parent Portal
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {newsletters.map((nl) => (
              <article key={nl.id} className="rounded-2xl bg-white border border-stone-200 p-5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs text-sage-700 font-medium">
                      {nl.monthLabel} · {nl.classroomName}
                    </p>
                    <h3 className="text-base font-semibold text-sage-900">{nl.title}</h3>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        nl.status === "PUBLISHED"
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-stone-100 text-sage-700"
                      }`}
                    >
                      {nl.status}
                    </span>
                    <button
                      type="button"
                      onClick={() => void toggleNewsletterPublish(nl)}
                      className="rounded-lg border border-stone-200 px-2.5 py-1 text-[11px] font-semibold text-sage-800 hover:bg-sage-100 cursor-pointer"
                    >
                      {nl.status === "PUBLISHED" ? "Unpublish" : "Publish"}
                    </button>
                  </div>
                </div>
                <p className="text-sm text-sage-900/85 whitespace-pre-wrap leading-relaxed">{nl.body}</p>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: PARENT SIGNUPS */}
      {tab === "signups" && (
        <div className="space-y-5">
          <form
            onSubmit={(e) => void handleCreateSignupEvent(e)}
            className="rounded-2xl bg-white border border-stone-200 p-5 space-y-3 shadow-xs"
          >
            <h2 className="text-sm font-semibold text-sage-900">Create Parent Signup Event</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                required
                value={evTitle}
                onChange={(e) => setEvTitle(e.target.value)}
                placeholder="e.g., Fall Classroom Volunteering"
                className="sm:col-span-2 rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-sm"
              />
              <select
                value={evCategory}
                onChange={(e) => setEvCategory(e.target.value)}
                className="rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-sm"
              >
                <option value="CONFERENCE">Conferences</option>
                <option value="VOLUNTEER">Volunteering</option>
                <option value="EVENT">School Event</option>
                <option value="SUPPLIES">Snack / Supplies</option>
              </select>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="date"
                value={evDate}
                onChange={(e) => setEvDate(e.target.value)}
                className="rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-sm"
              />
              <input
                type="text"
                value={evDesc}
                onChange={(e) => setEvDesc(e.target.value)}
                placeholder="Short description for parents"
                className="sm:col-span-2 rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-sm"
              />
            </div>

            <div className="space-y-2 pt-1">
              <p className="text-xs font-semibold text-sage-700">Available Time Slots / Items</p>
              {slotDrafts.map((slot, idx) => (
                <div key={idx} className="flex gap-2">
                  <input
                    type="text"
                    required
                    value={slot.label}
                    onChange={(e) =>
                      setSlotDrafts((prev) =>
                        prev.map((s, i) => (i === idx ? { ...s, label: e.target.value } : s))
                      )
                    }
                    placeholder="e.g., Fri 9:00 AM – 9:20 AM or Fruit Tray"
                    className="flex-1 rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-xs"
                  />
                  <input
                    type="number"
                    min={1}
                    value={slot.capacity}
                    onChange={(e) =>
                      setSlotDrafts((prev) =>
                        prev.map((s, i) =>
                          i === idx ? { ...s, capacity: Math.max(1, Number(e.target.value) || 1) } : s
                        )
                      )
                    }
                    className="w-20 rounded-xl bg-stone-50 border border-stone-200 px-2 py-2 text-xs"
                    title="Max families"
                  />
                  {slotDrafts.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setSlotDrafts((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-stone-400 hover:text-red-600 p-1 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))}
              <button
                type="button"
                onClick={() => setSlotDrafts((prev) => [...prev, { label: "", capacity: 1 }])}
                className="inline-flex items-center gap-1 text-xs font-semibold text-sage-800 hover:underline cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Another Slot
              </button>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                className="rounded-xl bg-sage-800 px-4 py-2 text-xs font-semibold text-white hover:bg-sage-700 cursor-pointer"
              >
                Create Signup Event
              </button>
            </div>
          </form>

          <div className="space-y-4">
            {events.map((ev) => (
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
                          {slot.claimedCount}/{slot.capacity} filled
                          {slot.claims.length > 0
                            ? ` · ${slot.claims.map((cl) => cl.label).join(", ")}`
                            : ""}
                        </p>
                      </div>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold shrink-0 ${
                          slot.isFull ? "bg-emerald-100 text-emerald-800" : "bg-sage-100 text-sage-800"
                        }`}
                      >
                        {slot.isFull ? "Full" : "Open"}
                      </span>
                    </div>
                  ))}
                </div>
              </article>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
