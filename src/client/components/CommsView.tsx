import { useCallback, useEffect, useRef, useState } from "react";
import {
  CalendarPlus,
  CheckCircle2,
  Clock,
  Eye,
  ImagePlus,
  Mail,
  MessageSquare,
  Newspaper,
  Pencil,
  Plus,
  Send,
  Trash2,
  X,
} from "lucide-react";
import { NEWSLETTER_TEMPLATES, NewsletterCard } from "./NewsletterCard.tsx";
import type {
  Classroom,
  MessageItem,
  MessageThreadSummary,
  NewsletterBlocks,
  NewsletterItem,
  NewsletterTemplateKey,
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

  // Newsletters state (Rich Studio)
  const [newsletters, setNewsletters] = useState<NewsletterItem[]>([]);
  const [editingNlId, setEditingNlId] = useState<string | null>(null);
  const [nlTemplateKey, setNlTemplateKey] = useState<NewsletterTemplateKey>("forbes_classic");
  const [nlTitle, setNlTitle] = useState("");
  const [nlSubtitle, setNlSubtitle] = useState("");
  const [nlMonth, setNlMonth] = useState(
    new Date().toLocaleDateString("en-US", { month: "long", year: "numeric" })
  );
  const [nlClassroomId, setNlClassroomId] = useState("");
  const [nlWelcome, setNlWelcome] = useState("");
  const [nlQuote, setNlQuote] = useState("");
  const [nlQuoteAuthor, setNlQuoteAuthor] = useState("");
  const [nlHighlights, setNlHighlights] = useState<string[]>([""]);
  const [nlDates, setNlDates] = useState<Array<{ date: string; label: string }>>([
    { date: "", label: "" },
  ]);
  const [nlHomeTip, setNlHomeTip] = useState("");
  const [nlCalloutTitle, setNlCalloutTitle] = useState("");
  const [nlCalloutBody, setNlCalloutBody] = useState("");
  const [nlFooter, setNlFooter] = useState("With warmth,\nYour Forbes Academy Montessori Team");
  const [nlBannerMediaId, setNlBannerMediaId] = useState<string | null>(null);
  const [nlBannerUrl, setNlBannerUrl] = useState<string | null>(null);
  const [nlGallery, setNlGallery] = useState<Array<{ id: string; url: string }>>([]);
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [uploadingGallery, setUploadingGallery] = useState(false);
  const [nlPreview, setNlPreview] = useState(false);
  const bannerInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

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

  function resetNewsletterEditor() {
    setEditingNlId(null);
    setNlTitle("");
    setNlSubtitle("");
    setNlWelcome("");
    setNlQuote("");
    setNlQuoteAuthor("");
    setNlHighlights([""]);
    setNlDates([{ date: "", label: "" }]);
    setNlHomeTip("");
    setNlCalloutTitle("");
    setNlCalloutBody("");
    setNlFooter("With warmth,\nYour Forbes Academy Montessori Team");
    setNlBannerMediaId(null);
    setNlBannerUrl(null);
    setNlGallery([]);
    setNlPreview(false);
  }

  function applyNewsletterTemplate(key: NewsletterTemplateKey) {
    const tpl = NEWSLETTER_TEMPLATES.find((t) => t.key === key);
    if (!tpl) return;
    setNlTemplateKey(key);
    if (!nlTitle.trim()) setNlTitle(tpl.starterTitle);
    setNlSubtitle(tpl.starterBlocks.subtitle ?? "");
    setNlWelcome(tpl.starterBlocks.welcome ?? "");
    setNlQuote(tpl.starterBlocks.quote ?? "");
    setNlQuoteAuthor(tpl.starterBlocks.quoteAuthor ?? "");
    setNlHighlights(
      tpl.starterBlocks.highlights?.length ? [...tpl.starterBlocks.highlights] : [""]
    );
    setNlDates(
      tpl.starterBlocks.dates?.length
        ? tpl.starterBlocks.dates.map((d) => ({ ...d }))
        : [{ date: "", label: "" }]
    );
    setNlHomeTip(tpl.starterBlocks.homeTip ?? "");
    setNlCalloutTitle(tpl.starterBlocks.calloutTitle ?? "");
    setNlCalloutBody(tpl.starterBlocks.calloutBody ?? "");
    setNlFooter(tpl.starterBlocks.footer ?? "");
  }

  function loadNewsletterIntoEditor(nl: NewsletterItem) {
    setEditingNlId(nl.id);
    setNlTemplateKey(nl.templateKey ?? "forbes_classic");
    setNlTitle(nl.title);
    setNlMonth(nl.monthLabel);
    setNlClassroomId(nl.classroomId ?? "");
    setNlBannerMediaId(nl.bannerMediaId ?? null);
    setNlBannerUrl(nl.bannerUrl ?? null);
    const b = nl.blocks;
    setNlSubtitle(b?.subtitle ?? "");
    setNlWelcome(b?.welcome ?? (!b ? nl.body : ""));
    setNlQuote(b?.quote ?? "");
    setNlQuoteAuthor(b?.quoteAuthor ?? "");
    setNlHighlights(b?.highlights?.length ? [...b.highlights] : [""]);
    setNlDates(b?.dates?.length ? b.dates.map((d) => ({ ...d })) : [{ date: "", label: "" }]);
    setNlHomeTip(b?.homeTip ?? "");
    setNlCalloutTitle(b?.calloutTitle ?? "");
    setNlCalloutBody(b?.calloutBody ?? "");
    setNlFooter(b?.footer ?? "");
    const ids = b?.galleryMediaIds ?? [];
    const urls = b?.galleryUrls ?? [];
    setNlGallery(ids.map((id, i) => ({ id, url: urls[i] ?? `/api/media/${id}/file` })));
    setNlPreview(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleBannerUpload(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      flash("Please upload an image file (PNG, JPG, or WebP) for the header banner.");
      return;
    }
    setUploadingBanner(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/media/upload", { method: "POST", body: fd });
      const data = (await res.json()) as {
        media?: { id: string; url: string };
        error?: string;
      };
      if (!res.ok || !data.media) throw new Error(data.error ?? "Banner upload failed.");
      setNlBannerMediaId(data.media.id);
      setNlBannerUrl(data.media.url);
      flash("Header banner uploaded securely to private R2!");
    } catch (err) {
      flash(err instanceof Error ? err.message : "Could not upload banner.");
    } finally {
      setUploadingBanner(false);
      if (bannerInputRef.current) bannerInputRef.current.value = "";
    }
  }

  async function handleGalleryUpload(fileList: FileList | null) {
    if (!fileList) return;
    const remainingSlots = Math.max(0, 4 - nlGallery.length);
    if (remainingSlots === 0) {
      flash("You can add up to 4 inline gallery photos per newsletter.");
      return;
    }
    const files = Array.from(fileList)
      .filter((f) => f.type.startsWith("image/"))
      .slice(0, remainingSlots);
    if (files.length === 0) return;

    setUploadingGallery(true);
    try {
      const added: Array<{ id: string; url: string }> = [];
      for (const file of files) {
        const fd = new FormData();
        fd.append("file", file);
        const res = await fetch("/api/media/upload", { method: "POST", body: fd });
        const data = (await res.json()) as {
          media?: { id: string; url: string };
          error?: string;
        };
        if (res.ok && data.media) {
          added.push({ id: data.media.id, url: data.media.url });
        }
      }
      if (added.length > 0) {
        setNlGallery((prev) => [...prev, ...added].slice(0, 4));
        flash(`Added ${added.length} classroom photo${added.length === 1 ? "" : "s"} to gallery!`);
      }
    } finally {
      setUploadingGallery(false);
      if (galleryInputRef.current) galleryInputRef.current.value = "";
    }
  }

  function currentNewsletterBlocks(): NewsletterBlocks {
    return {
      subtitle: nlSubtitle.trim(),
      welcome: nlWelcome.trim(),
      quote: nlQuote.trim(),
      quoteAuthor: nlQuoteAuthor.trim(),
      highlights: nlHighlights.map((h) => h.trim()).filter(Boolean),
      dates: nlDates
        .map((d) => ({ date: d.date.trim(), label: d.label.trim() }))
        .filter((d) => d.date || d.label),
      homeTip: nlHomeTip.trim(),
      calloutTitle: nlCalloutTitle.trim(),
      calloutBody: nlCalloutBody.trim(),
      footer: nlFooter.trim(),
      galleryMediaIds: nlGallery.map((g) => g.id),
      galleryUrls: nlGallery.map((g) => g.url),
    };
  }

  async function handleSaveNewsletter(status: "DRAFT" | "PUBLISHED") {
    const blocks = currentNewsletterBlocks();
    const hasContent =
      Boolean(blocks.welcome) ||
      Boolean(blocks.quote) ||
      (blocks.highlights?.length ?? 0) > 0 ||
      (blocks.dates?.length ?? 0) > 0 ||
      (blocks.galleryMediaIds?.length ?? 0) > 0 ||
      Boolean(blocks.homeTip) ||
      Boolean(blocks.calloutBody);
    if (!nlTitle.trim() || !hasContent) {
      flash("Add a newsletter title and at least one section before saving.");
      return;
    }

    const payload = {
      title: nlTitle.trim(),
      monthLabel: nlMonth.trim(),
      classroomId: nlClassroomId || null,
      templateKey: nlTemplateKey,
      bannerMediaId: nlBannerMediaId,
      blocks,
      status,
    };

    const res = editingNlId
      ? await fetch(`/api/newsletters/${encodeURIComponent(editingNlId)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        })
      : await fetch("/api/newsletters", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

    if (res.ok) {
      const wasEdit = Boolean(editingNlId);
      resetNewsletterEditor();
      await loadNewsletters();
      flash(
        status === "PUBLISHED"
          ? wasEdit
            ? "Newsletter updated & published!"
            : "Newsletter published to Parent Portal!"
          : wasEdit
          ? "Saved changes to newsletter draft."
          : "Saved newsletter draft."
      );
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
          <div className="rounded-2xl bg-white border border-stone-200 p-5 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-sage-900">
                  {editingNlId ? "Editing Saved Newsletter" : "Forbes Academy Newsletter Studio"}
                </h2>
                <p className="text-xs text-sage-700/80">
                  Pick one of 6 Forbes Academy templates, customize sections &amp; photos, and preview before publishing.
                </p>
              </div>
              <div className="flex items-center gap-2">
                {editingNlId && (
                  <button
                    type="button"
                    onClick={resetNewsletterEditor}
                    className="rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-sage-800 hover:bg-stone-50 cursor-pointer"
                  >
                    Cancel Edit
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setNlPreview((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#5D1694]/25 bg-[#F8F4FC] px-3 py-2 text-xs font-semibold text-[#481278] hover:bg-[#5D1694] hover:text-white transition-colors cursor-pointer"
                >
                  {nlPreview ? <Pencil className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  {nlPreview ? "Back to Editor" : "Live Preview"}
                </button>
              </div>
            </div>

            {/* 6 Visual Template Cards with Color Swatches */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {NEWSLETTER_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.key}
                  type="button"
                  onClick={() => applyNewsletterTemplate(tpl.key)}
                  className={`text-left rounded-xl border p-3 transition-all cursor-pointer flex items-start gap-2.5 ${
                    nlTemplateKey === tpl.key
                      ? "border-[#5D1694] bg-[#F8F4FC] ring-2 ring-[#5D1694]/20"
                      : "border-stone-200 bg-stone-50 hover:bg-white"
                  }`}
                >
                  <span
                    className="h-8 w-8 rounded-lg border border-black/10 shrink-0 overflow-hidden flex flex-col"
                    aria-hidden="true"
                  >
                    <span className="flex-1 w-full" style={{ backgroundColor: tpl.swatchPrimary }} />
                    <span className="h-2 w-full" style={{ backgroundColor: tpl.swatchAccent }} />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#26133B] truncate">{tpl.label}</p>
                    <p className="text-[11px] text-sage-700/85 mt-0.5 leading-snug line-clamp-2">
                      {tpl.description}
                    </p>
                  </div>
                </button>
              ))}
            </div>

            {nlPreview ? (
              <div className="pt-2">
                <NewsletterCard
                  title={nlTitle || "Your Newsletter Title"}
                  monthLabel={nlMonth}
                  classroomName={
                    nlClassroomId
                      ? classrooms.find((c) => c.id === nlClassroomId)?.name ?? "Classroom"
                      : "Whole School"
                  }
                  body=""
                  templateKey={nlTemplateKey}
                  bannerUrl={nlBannerUrl}
                  blocks={currentNewsletterBlocks()}
                />
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="text"
                    value={nlTitle}
                    onChange={(e) => setNlTitle(e.target.value)}
                    placeholder="Title (e.g., January Classroom Reflections)"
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
                <input
                  type="text"
                  value={nlSubtitle}
                  onChange={(e) => setNlSubtitle(e.target.value)}
                  placeholder="Subtitle / issue tagline (optional)"
                  className="w-full rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-sm"
                />

                <div className="flex flex-wrap items-center gap-3">
                  <select
                    value={nlClassroomId}
                    onChange={(e) => setNlClassroomId(e.target.value)}
                    className="rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-sm"
                  >
                    <option value="">Audience: Whole School</option>
                    {classrooms.map((cls) => (
                      <option key={cls.id} value={cls.id}>
                        Audience: {cls.name} only
                      </option>
                    ))}
                  </select>

                  <input
                    ref={bannerInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => void handleBannerUpload(e.target.files?.[0])}
                  />
                  <button
                    type="button"
                    disabled={uploadingBanner}
                    onClick={() => bannerInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-stone-50 border border-stone-300 px-3 py-2 text-xs font-semibold text-sage-900 hover:bg-sage-100 disabled:opacity-50 cursor-pointer"
                  >
                    <ImagePlus className="h-3.5 w-3.5 text-[#5D1694]" />
                    {uploadingBanner
                      ? "Uploading..."
                      : nlBannerUrl
                      ? "Replace Header Image"
                      : "Upload Header / Canva Banner"}
                  </button>
                  {nlBannerUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        setNlBannerMediaId(null);
                        setNlBannerUrl(null);
                      }}
                      className="inline-flex items-center gap-1 text-xs font-medium text-red-700 hover:underline cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" /> Remove image
                    </button>
                  )}
                </div>

                {nlBannerUrl && (
                  <img
                    src={nlBannerUrl}
                    alt="Uploaded banner preview"
                    className="w-full h-36 object-cover rounded-xl border border-stone-200"
                  />
                )}

                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wide text-sage-700 mb-1">
                    Welcome Message
                  </label>
                  <textarea
                    rows={3}
                    value={nlWelcome}
                    onChange={(e) => setNlWelcome(e.target.value)}
                    placeholder="Warm opening note for families..."
                    className="w-full rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-sm"
                  />
                </div>

                {/* Montessori Pull-Quote */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <input
                    type="text"
                    value={nlQuote}
                    onChange={(e) => setNlQuote(e.target.value)}
                    placeholder="Optional Montessori quote..."
                    className="sm:col-span-2 rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-sm italic"
                  />
                  <input
                    type="text"
                    value={nlQuoteAuthor}
                    onChange={(e) => setNlQuoteAuthor(e.target.value)}
                    placeholder="Author (e.g., Maria Montessori)"
                    className="rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-sm"
                  />
                </div>

                {/* Inline Classroom Photo Gallery (up to 4 private R2 photos) */}
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-[11px] font-semibold uppercase tracking-wide text-sage-700">
                      Inline Photo Gallery ({nlGallery.length}/4 · Private R2)
                    </label>
                    <input
                      ref={galleryInputRef}
                      type="file"
                      accept="image/*"
                      multiple
                      className="hidden"
                      onChange={(e) => void handleGalleryUpload(e.target.files)}
                    />
                    <button
                      type="button"
                      disabled={uploadingGallery || nlGallery.length >= 4}
                      onClick={() => galleryInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-stone-50 border border-stone-300 px-2.5 py-1.5 text-xs font-semibold text-sage-800 hover:bg-sage-100 disabled:opacity-50 cursor-pointer"
                    >
                      <ImagePlus className="h-3.5 w-3.5 text-[#5D1694]" />
                      {uploadingGallery ? "Uploading..." : "+ Add Gallery Photos"}
                    </button>
                  </div>
                  {nlGallery.length > 0 && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {nlGallery.map((img) => (
                        <div
                          key={img.id}
                          className="relative rounded-xl overflow-hidden border border-stone-200 h-24 bg-stone-100"
                        >
                          <img src={img.url} alt="Newsletter gallery" className="w-full h-full object-cover" />
                          <button
                            type="button"
                            onClick={() =>
                              setNlGallery((prev) => prev.filter((item) => item.id !== img.id))
                            }
                            aria-label="Remove gallery photo"
                            className="absolute top-1 right-1 rounded-full bg-black/70 p-1 text-white hover:bg-black cursor-pointer"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Highlights bullets */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-semibold uppercase tracking-wide text-sage-700">
                      Classroom Highlights
                    </label>
                    <button
                      type="button"
                      onClick={() => setNlHighlights((prev) => [...prev, ""])}
                      className="text-xs font-semibold text-[#5D1694] hover:underline cursor-pointer"
                    >
                      + Add highlight
                    </button>
                  </div>
                  {nlHighlights.map((item, idx) => (
                    <div key={idx} className="flex gap-2">
                      <input
                        type="text"
                        value={item}
                        onChange={(e) =>
                          setNlHighlights((prev) =>
                            prev.map((v, i) => (i === idx ? e.target.value : v))
                          )
                        }
                        placeholder="e.g., Students explored the Brown Stair and Pink Tower together"
                        className="flex-1 rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-sm"
                      />
                      {nlHighlights.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setNlHighlights((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="p-2 text-stone-400 hover:text-red-600 cursor-pointer"
                          aria-label="Remove highlight"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                {/* Upcoming Dates */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-semibold uppercase tracking-wide text-sage-700">
                      Upcoming Dates
                    </label>
                    <button
                      type="button"
                      onClick={() => setNlDates((prev) => [...prev, { date: "", label: "" }])}
                      className="text-xs font-semibold text-[#5D1694] hover:underline cursor-pointer"
                    >
                      + Add date
                    </button>
                  </div>
                  {nlDates.map((d, idx) => (
                    <div key={idx} className="flex gap-2">
                      <input
                        type="text"
                        value={d.date}
                        onChange={(e) =>
                          setNlDates((prev) =>
                            prev.map((v, i) => (i === idx ? { ...v, date: e.target.value } : v))
                          )
                        }
                        placeholder="e.g., Jan 18"
                        className="w-28 sm:w-36 rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-sm"
                      />
                      <input
                        type="text"
                        value={d.label}
                        onChange={(e) =>
                          setNlDates((prev) =>
                            prev.map((v, i) => (i === idx ? { ...v, label: e.target.value } : v))
                          )
                        }
                        placeholder="Event label (e.g., Family Coffee Morning)"
                        className="flex-1 rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-sm"
                      />
                      {nlDates.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setNlDates((prev) => prev.filter((_, i) => i !== idx))}
                          className="p-2 text-stone-400 hover:text-red-600 cursor-pointer"
                          aria-label="Remove date"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wide text-sage-700 mb-1">
                      Montessori at Home Tip
                    </label>
                    <textarea
                      rows={2}
                      value={nlHomeTip}
                      onChange={(e) => setNlHomeTip(e.target.value)}
                      placeholder="Simple extension families can try at home..."
                      className="w-full rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wide text-sage-700 mb-1">
                      Sign-Off / Footer
                    </label>
                    <textarea
                      rows={2}
                      value={nlFooter}
                      onChange={(e) => setNlFooter(e.target.value)}
                      className="w-full rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                {/* Highlighted Reminder / Callout Box */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <input
                    type="text"
                    value={nlCalloutTitle}
                    onChange={(e) => setNlCalloutTitle(e.target.value)}
                    placeholder="Callout heading (e.g., Reminder)"
                    className="rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-sm"
                  />
                  <input
                    type="text"
                    value={nlCalloutBody}
                    onChange={(e) => setNlCalloutBody(e.target.value)}
                    placeholder="Optional highlighted reminder or action note..."
                    className="sm:col-span-2 rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-sm"
                  />
                </div>
              </div>
            )}

            <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-stone-100">
              <button
                type="button"
                onClick={() => void handleSaveNewsletter("DRAFT")}
                className="rounded-xl border border-stone-200 px-4 py-2 text-xs font-semibold text-sage-900 hover:bg-stone-50 cursor-pointer"
              >
                {editingNlId ? "Save Changes as Draft" : "Save Draft"}
              </button>
              <button
                type="button"
                onClick={() => void handleSaveNewsletter("PUBLISHED")}
                className="rounded-xl bg-[#5D1694] px-4 py-2 text-xs font-semibold text-white hover:bg-[#481278] cursor-pointer"
              >
                {editingNlId ? "Save & Publish" : "Publish to Parent Portal"}
              </button>
            </div>
          </div>

          <div className="space-y-4">
            {newsletters.map((nl) => (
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
                statusBadge={
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        nl.status === "PUBLISHED"
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-white/90 text-sage-800"
                      }`}
                    >
                      {nl.status}
                    </span>
                    <button
                      type="button"
                      onClick={() => loadNewsletterIntoEditor(nl)}
                      className="rounded-lg bg-white/90 border border-black/10 px-2.5 py-1 text-[11px] font-semibold text-[#26133B] hover:bg-white cursor-pointer"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void toggleNewsletterPublish(nl)}
                      className="rounded-lg bg-white/90 border border-black/10 px-2.5 py-1 text-[11px] font-semibold text-[#26133B] hover:bg-white cursor-pointer"
                    >
                      {nl.status === "PUBLISHED" ? "Unpublish" : "Publish"}
                    </button>
                  </div>
                }
              />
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
