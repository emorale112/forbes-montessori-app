import { useCallback, useEffect, useState } from "react";
import {
  Bug,
  CheckCircle2,
  HelpCircle,
  Lightbulb,
  MessageSquarePlus,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import type {
  FeedbackCategory,
  FeedbackItem,
  FeedbackStatus,
  UserRole,
} from "../types.ts";

interface FeedbackModalProps {
  isOpen: boolean;
  userRole: UserRole;
  pageContext: string;
  selectedClassroomId: string;
  onClose: () => void;
}

const CATEGORIES: Array<{
  key: FeedbackCategory;
  label: string;
  icon: typeof Bug;
  style: string;
}> = [
  { key: "BUG", label: "Bug / Glitch", icon: Bug, style: "bg-red-50 text-red-700 border-red-200" },
  { key: "IDEA", label: "Idea", icon: Lightbulb, style: "bg-[#FDF7CC] text-[#481278] border-[#E0C304]/60" },
  { key: "NICE_TO_HAVE", label: "Nice to Have", icon: Sparkles, style: "bg-sky-50 text-sky-800 border-sky-200" },
  { key: "QUESTION", label: "Question", icon: HelpCircle, style: "bg-stone-100 text-sage-800 border-stone-200" },
];

const STATUS_STYLE: Record<FeedbackStatus, string> = {
  OPEN: "bg-amber-100 text-amber-900",
  IN_REVIEW: "bg-sky-100 text-sky-800",
  DONE: "bg-emerald-100 text-emerald-800",
};

export function FeedbackModal({
  isOpen,
  userRole,
  pageContext,
  selectedClassroomId,
  onClose,
}: FeedbackModalProps) {
  const isAdmin = userRole === "ADMIN";
  const [tab, setTab] = useState<"submit" | "list">("submit");
  const [category, setCategory] = useState<FeedbackCategory>("IDEA");
  const [title, setTitle] = useState("");
  const [details, setDetails] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<{ type: "ok" | "error"; text: string } | null>(null);

  const [entries, setEntries] = useState<FeedbackItem[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState("");

  const loadFeedback = useCallback(async () => {
    setLoadingList(true);
    try {
      const res = await fetch("/api/feedback");
      if (!res.ok) return;
      const data = (await res.json()) as { feedback: FeedbackItem[] };
      setEntries(data.feedback);
    } finally {
      setLoadingList(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    setToast(null);
    void loadFeedback();
  }, [isOpen, loadFeedback]);

  if (!isOpen) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !details.trim()) return;
    setSubmitting(true);
    setToast(null);
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category,
          title: title.trim(),
          details: details.trim(),
          pageContext,
          classroomId: selectedClassroomId || null,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Could not send feedback.");
      setTitle("");
      setDetails("");
      setToast({
        type: "ok",
        text: "Thank you! Your feedback has been logged directly for the Forbes Academy team.",
      });
      await loadFeedback();
    } catch (err) {
      setToast({
        type: "error",
        text: err instanceof Error ? err.message : "Could not send feedback.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function updateEntry(id: string, status: FeedbackStatus, adminNotes?: string) {
    const res = await fetch(`/api/feedback/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        adminNotes !== undefined ? { status, adminNotes } : { status }
      ),
    });
    if (res.ok) {
      setEditingNoteId(null);
      setNoteDraft("");
      await loadFeedback();
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="fb-modal-title"
      className="fixed inset-0 z-50 bg-[#26133B]/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
    >
      <div className="w-full max-w-xl max-h-[90vh] flex flex-col rounded-2xl bg-white border border-stone-200 border-t-4 border-t-[#EDD015] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 bg-[#F8F4FC] border-b border-stone-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="h-9 w-9 rounded-xl bg-[#5D1694] text-white flex items-center justify-center shrink-0">
              <MessageSquarePlus className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <h2 id="fb-modal-title" className="text-base font-semibold text-[#26133B] leading-tight">
                Lead Feedback &amp; Ideas
              </h2>
              <p className="text-[11px] text-sage-700 truncate">
                From screen: <strong>{pageContext}</strong>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close feedback modal"
            className="rounded-xl p-2 text-sage-700 hover:bg-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-5 pt-3 flex gap-2 border-b border-stone-100 pb-3">
          <button
            type="button"
            onClick={() => setTab("submit")}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold border cursor-pointer ${
              tab === "submit"
                ? "bg-[#5D1694] text-white border-[#5D1694]"
                : "bg-white text-sage-800 border-stone-200 hover:bg-stone-50"
            }`}
          >
            Leave Feedback
          </button>
          <button
            type="button"
            onClick={() => setTab("list")}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold border cursor-pointer ${
              tab === "list"
                ? "bg-[#5D1694] text-white border-[#5D1694]"
                : "bg-white text-sage-800 border-stone-200 hover:bg-stone-50"
            }`}
          >
            {isAdmin ? `All Team Feedback (${entries.length})` : `My Submissions (${entries.length})`}
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {toast && (
            <div
              className={`rounded-xl px-4 py-2.5 text-xs font-medium flex items-center gap-2 ${
                toast.type === "ok"
                  ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                  : "bg-red-50 text-red-700 border border-red-200"
              }`}
            >
              {toast.type === "ok" && <CheckCircle2 className="h-4 w-4 shrink-0" />}
              {toast.text}
            </div>
          )}

          {tab === "submit" ? (
            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-sage-700 mb-2">
                  Type of Feedback
                </label>
                <div className="flex flex-wrap gap-2">
                  {CATEGORIES.map((cat) => {
                    const Icon = cat.icon;
                    const active = category === cat.key;
                    return (
                      <button
                        key={cat.key}
                        type="button"
                        onClick={() => setCategory(cat.key)}
                        className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold border transition-colors cursor-pointer ${
                          active
                            ? "bg-[#5D1694] text-white border-[#5D1694]"
                            : `${cat.style} hover:opacity-90`
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        {cat.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label htmlFor="fb-title" className="block text-xs font-semibold uppercase tracking-wide text-sage-700 mb-1">
                  Short Summary *
                </label>
                <input
                  id="fb-title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Make attendance buttons larger on iPad"
                  className="w-full rounded-xl bg-stone-50 border border-stone-200 px-3.5 py-2.5 text-base"
                />
              </div>

              <div>
                <label htmlFor="fb-details" className="block text-xs font-semibold uppercase tracking-wide text-sage-700 mb-1">
                  Details *
                </label>
                <textarea
                  id="fb-details"
                  rows={4}
                  required
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  placeholder="Tell us what happened, what would feel easier, or what you'd love to see..."
                  className="w-full rounded-xl bg-stone-50 border border-stone-200 px-3.5 py-2.5 text-base"
                />
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl border border-stone-200 px-4 py-2.5 text-xs font-semibold text-sage-800 cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#5D1694] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#481278] disabled:opacity-50 cursor-pointer"
                >
                  <Send className="h-3.5 w-3.5" />
                  {submitting ? "Sending..." : "Submit Feedback"}
                </button>
              </div>
            </form>
          ) : loadingList ? (
            <p className="text-xs text-sage-700 text-center py-6">Loading feedback...</p>
          ) : entries.length === 0 ? (
            <p className="text-xs text-sage-700/75 text-center py-6">
              No feedback submitted yet. Share bugs, ideas, or nice-to-haves anytime!
            </p>
          ) : (
            <div className="space-y-3">
              {entries.map((entry) => {
                const catMeta = CATEGORIES.find((c) => c.key === entry.category) ?? CATEGORIES[1];
                return (
                  <article
                    key={entry.id}
                    className="rounded-xl bg-stone-50 border border-stone-200 p-3.5 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${catMeta.style}`}>
                          {catMeta.label}
                        </span>
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${STATUS_STYLE[entry.status]}`}>
                          {entry.status.replace("_", " ")}
                        </span>
                        <span className="text-[10px] text-sage-700">
                          {entry.pageContext}
                        </span>
                      </div>
                      <span className="text-[10px] text-sage-700/80">
                        {entry.userName} ·{" "}
                        {new Date(entry.createdAt).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                        })}
                      </span>
                    </div>
                    <h3 className="text-sm font-semibold text-sage-900">{entry.title}</h3>
                    <p className="text-xs text-sage-900/85 whitespace-pre-wrap leading-relaxed">
                      {entry.details}
                    </p>
                    {entry.adminNotes && (
                      <div className="rounded-lg bg-white border border-[#5D1694]/15 px-3 py-2 text-[11px] text-[#481278]">
                        <strong>Admin note:</strong> {entry.adminNotes}
                      </div>
                    )}
                    {isAdmin && (
                      <div className="pt-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {(["OPEN", "IN_REVIEW", "DONE"] as const).map((st) => (
                            <button
                              key={st}
                              type="button"
                              onClick={() => void updateEntry(entry.id, st)}
                              className={`rounded-lg px-2.5 py-1 text-[10px] font-semibold border cursor-pointer ${
                                entry.status === st
                                  ? "bg-[#5D1694] text-white border-[#5D1694]"
                                  : "bg-white text-sage-800 border-stone-200 hover:bg-stone-100"
                              }`}
                            >
                              {st.replace("_", " ")}
                            </button>
                          ))}
                          <button
                            type="button"
                            onClick={() => {
                              setEditingNoteId(editingNoteId === entry.id ? null : entry.id);
                              setNoteDraft(entry.adminNotes ?? "");
                            }}
                            className="ml-auto text-[11px] font-semibold text-[#5D1694] underline cursor-pointer"
                          >
                            {entry.adminNotes ? "Edit Note" : "+ Add Note"}
                          </button>
                        </div>
                        {editingNoteId === entry.id && (
                          <div className="flex gap-2">
                            <input
                              type="text"
                              value={noteDraft}
                              onChange={(e) => setNoteDraft(e.target.value)}
                              placeholder="Reply or status update for the lead..."
                              className="flex-1 rounded-lg bg-white border border-stone-200 px-2.5 py-1.5 text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => void updateEntry(entry.id, entry.status, noteDraft)}
                              className="rounded-lg bg-sage-800 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                            >
                              Save
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
