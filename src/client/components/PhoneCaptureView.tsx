import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  Lock,
  LogOut,
  Mic,
  MicOff,
  Send,
  ShieldCheck,
  Upload,
  Video,
  X,
} from "lucide-react";
import type { ObservationVisibility, StudentSummary } from "../types.ts";

interface PhoneCaptureViewProps {
  students: StudentSummary[];
  selectedClassroomId: string;
  onBackToPortal: () => void;
  onSignOut: () => void;
  onUploaded: () => void;
}

interface StagedFile {
  file: File;
  previewUrl: string;
  isVideo: boolean;
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function isAppleMobileDevice(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  return /iPad|iPhone|iPod/.test(ua) || (ua.includes("Macintosh") && navigator.maxTouchPoints > 1);
}

function piiSafeName(stu: StudentSummary): string {
  const lastInitial = stu.lastName?.trim() ? `${stu.lastName.trim()[0].toUpperCase()}.` : "";
  return `${stu.preferredName || stu.firstName} ${lastInitial}`.trim();
}

export function PhoneCaptureView({
  students,
  selectedClassroomId,
  onBackToPortal,
  onSignOut,
  onUploaded,
}: PhoneCaptureViewProps) {
  const [staged, setStaged] = useState<StagedFile[]>([]);
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [caption, setCaption] = useState("");
  const [visibility, setVisibility] = useState<ObservationVisibility>("DRAFT_PARENTS");
  const [submitting, setSubmitting] = useState(false);
  const [progressText, setProgressText] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "ok" | "error"; text: string } | null>(null);

  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const filesInputRef = useRef<HTMLInputElement | null>(null);
  const captionRef = useRef<HTMLTextAreaElement | null>(null);

  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
      staged.forEach((s) => URL.revokeObjectURL(s.previewUrl));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function addFiles(list: FileList | null) {
    if (!list) return;
    const next: StagedFile[] = [];
    for (const file of Array.from(list)) {
      if (!file.type.startsWith("image/") && !file.type.startsWith("video/")) continue;
      next.push({
        file,
        previewUrl: URL.createObjectURL(file),
        isVideo: file.type.startsWith("video/"),
      });
    }
    if (next.length > 0) {
      setStaged((prev) => [...prev, ...next]);
      setFeedback(null);
    }
    if (photoInputRef.current) photoInputRef.current.value = "";
    if (videoInputRef.current) videoInputRef.current.value = "";
    if (filesInputRef.current) filesInputRef.current.value = "";
  }

  function removeFile(idx: number) {
    setStaged((prev) => {
      const item = prev[idx];
      if (item) URL.revokeObjectURL(item.previewUrl);
      return prev.filter((_, i) => i !== idx);
    });
  }

  function toggleStudent(id: string) {
    setSelectedStudentIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function toggleVoice() {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }
    if (isAppleMobileDevice()) {
      captionRef.current?.focus();
      setFeedback({
        type: "ok",
        text: "iPad / iPhone tip: Tap the microphone key on your Apple keyboard for reliable built-in dictation.",
      });
      return;
    }
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechCtor) {
      captionRef.current?.focus();
      setFeedback({
        type: "error",
        text: "Browser voice dictation is not supported here — use your device keyboard's microphone key instead.",
      });
      return;
    }
    const rec = new SpeechCtor();
    rec.continuous = false;
    rec.interimResults = false;
    rec.lang = "en-US";
    rec.onresult = (event) => {
      const parts: string[] = [];
      for (let i = 0; i < event.results.length; i += 1) {
        parts.push(event.results[i][0].transcript);
      }
      const text = parts.join(" ").trim();
      if (text) setCaption((prev) => (prev ? `${prev} ${text}` : text));
    };
    rec.onerror = (event) => {
      setIsListening(false);
      setFeedback({
        type: "error",
        text:
          event?.error === "not-allowed" || event?.error === "service-not-allowed"
            ? "Microphone permission was blocked. Allow microphone access in your browser, or use your device keyboard's microphone key."
            : "Voice dictation stopped — try again or use your device keyboard's microphone key.",
      });
    };
    rec.onend = () => setIsListening(false);
    recognitionRef.current = rec;
    setIsListening(true);
    rec.start();
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (staged.length === 0) {
      setFeedback({ type: "error", text: "Snap or attach at least one photo or video first." });
      return;
    }
    if (selectedStudentIds.length === 0) {
      setFeedback({ type: "error", text: "Tap at least one child chip to tag." });
      return;
    }

    setSubmitting(true);
    setFeedback(null);
    try {
      const noteText =
        caption.trim() || `Captured ${staged.length} classroom moment${staged.length === 1 ? "" : "s"} via Quick Camera.`;

      const obsRes = await fetch("/api/observations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          classroomId: selectedClassroomId || null,
          studentIds: selectedStudentIds,
          domains: [],
          body: noteText,
          visibility,
        }),
      });
      const obsData = (await obsRes.json()) as {
        observation?: { id: string };
        error?: string;
      };
      if (!obsRes.ok || !obsData.observation) {
        throw new Error(obsData.error ?? "Could not create capture note.");
      }

      const observationId = obsData.observation.id;
      for (let i = 0; i < staged.length; i += 1) {
        setProgressText(`Uploading ${i + 1} of ${staged.length} to private R2...`);
        const fd = new FormData();
        fd.append("file", staged[i].file);
        fd.append("observationId", observationId);
        const upRes = await fetch("/api/media/upload", { method: "POST", body: fd });
        if (!upRes.ok) {
          throw new Error(`Upload #${i + 1} failed. Please retry.`);
        }
      }

      // Immediately clear image previews from device memory
      staged.forEach((s) => URL.revokeObjectURL(s.previewUrl));
      setStaged([]);
      setSelectedStudentIds([]);
      setCaption("");
      setFeedback({
        type: "ok",
        text: "Uploaded privately to Forbes Academy R2 & cleared from this screen! Ready for review on your iPad.",
      });
      onUploaded();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Upload failed.",
      });
    } finally {
      setProgressText(null);
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F8F4FC] text-[#26133B] flex flex-col">
      {/* Compact PII-Safe Header */}
      <header className="sticky top-0 z-20 bg-[#5D1694] text-white px-4 py-3 border-b-4 border-b-[#EDD015] flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBackToPortal}
          className="inline-flex items-center gap-1 rounded-xl bg-white/15 px-3 py-2 text-xs font-semibold hover:bg-white/25 cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          Portal
        </button>

        <div className="text-center min-w-0">
          <p className="text-sm font-semibold leading-none truncate">Quick Camera</p>
          <p className="text-[10px] text-[#FDF7CC] mt-1 inline-flex items-center gap-1">
            <ShieldCheck className="h-3 w-3" />
            PII-Safe · Private R2
          </p>
        </div>

        <button
          type="button"
          onClick={onSignOut}
          className="inline-flex items-center gap-1 rounded-xl bg-white/15 px-3 py-2 text-xs font-semibold hover:bg-white/25 cursor-pointer"
          title="Lock & Sign Out"
        >
          <LogOut className="h-4 w-4" />
          Lock
        </button>
      </header>

      <main className="flex-1 w-full max-w-lg mx-auto px-4 py-5 space-y-5 safe-bottom">
        {/* Privacy Guarantee Banner */}
        <div className="rounded-2xl bg-[#FDF7CC] border border-[#E0C304]/50 px-4 py-3 text-xs text-[#481278] flex items-start gap-2.5">
          <Lock className="h-4 w-4 shrink-0 mt-0.5 text-[#5D1694]" />
          <p className="leading-relaxed">
            <strong>Privacy-First Capture:</strong> Photos &amp; videos stream straight into Forbes Academy&apos;s private Cloudflare R2 storage without saving to a personal Camera Roll. Only first names &amp; initials appear on this screen.
          </p>
        </div>

        {/* Hidden native camera/file inputs */}
        <input
          ref={photoInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => addFiles(e.target.files)}
        />
        <input
          ref={videoInputRef}
          type="file"
          accept="video/*"
          capture="environment"
          className="hidden"
          onChange={(e) => addFiles(e.target.files)}
        />
        <input
          ref={filesInputRef}
          type="file"
          accept="image/*,video/*"
          multiple
          className="hidden"
          onChange={(e) => addFiles(e.target.files)}
        />

        {/* Large Thumb-Friendly Camera Actions */}
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => photoInputRef.current?.click()}
            className="rounded-2xl bg-[#5D1694] text-white py-5 px-4 flex flex-col items-center justify-center gap-2 shadow-sm active:scale-[0.99] transition-transform cursor-pointer"
          >
            <Camera className="h-7 w-7 text-[#EDD015]" />
            <span className="text-sm font-semibold">Take Photo</span>
          </button>
          <button
            type="button"
            onClick={() => videoInputRef.current?.click()}
            className="rounded-2xl bg-[#481278] text-white py-5 px-4 flex flex-col items-center justify-center gap-2 shadow-sm active:scale-[0.99] transition-transform cursor-pointer"
          >
            <Video className="h-7 w-7 text-[#EDD015]" />
            <span className="text-sm font-semibold">Record Video</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => filesInputRef.current?.click()}
          className="w-full rounded-xl bg-white border border-stone-200 py-2.5 text-xs font-semibold text-sage-800 inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Upload className="h-4 w-4" />
          Choose from Device Files
        </button>

        {/* Preview Grid */}
        {staged.length > 0 && (
          <div className="grid grid-cols-3 gap-2.5">
            {staged.map((m, idx) => (
              <div
                key={m.previewUrl}
                className="relative rounded-xl overflow-hidden border border-stone-200 bg-black h-28"
              >
                {m.isVideo ? (
                  <video src={m.previewUrl} className="w-full h-full object-cover" />
                ) : (
                  <img src={m.previewUrl} alt="Capture preview" className="w-full h-full object-cover" />
                )}
                <button
                  type="button"
                  onClick={() => removeFile(idx)}
                  aria-label="Remove item"
                  className="absolute top-1.5 right-1.5 rounded-full bg-black/75 p-1 text-white cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {/* PII-Safe Student Chips (First Name + Last Initial ONLY) */}
          <div className="rounded-2xl bg-white border border-stone-200 p-4 space-y-2.5">
            <p className="text-xs font-semibold uppercase tracking-wide text-sage-700">
              Tag Children (First Name &amp; Initial Only)
            </p>
            <div className="flex flex-wrap gap-2">
              {students.map((stu) => {
                const active = selectedStudentIds.includes(stu.id);
                return (
                  <button
                    key={stu.id}
                    type="button"
                    onClick={() => toggleStudent(stu.id)}
                    className={`rounded-full px-4 py-2 text-sm font-medium border transition-colors cursor-pointer ${
                      active
                        ? "bg-[#5D1694] text-white border-[#5D1694]"
                        : "bg-stone-50 text-sage-900 border-stone-200"
                    }`}
                  >
                    {piiSafeName(stu)}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Caption + Voice-to-Text */}
          <div className="rounded-2xl bg-white border border-stone-200 p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="phone-cap" className="text-xs font-semibold uppercase tracking-wide text-sage-700">
                Quick Caption (Optional)
              </label>
              <button
                type="button"
                onClick={toggleVoice}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold border cursor-pointer ${
                  isListening
                    ? "bg-red-50 text-red-700 border-red-200"
                    : "bg-stone-50 text-sage-800 border-stone-200"
                }`}
              >
                {isListening ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                {isListening ? "Stop" : "Dictate"}
              </button>
            </div>
            <textarea
              ref={captionRef}
              id="phone-cap"
              rows={2}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Optional short note to add context on the iPad later..."
              className="w-full rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-base"
            />
            <select
              value={visibility}
              onChange={(e) => setVisibility(e.target.value as ObservationVisibility)}
              className="w-full rounded-xl bg-stone-50 border border-stone-200 px-3 py-2.5 text-sm"
            >
              <option value="DRAFT_PARENTS">Save as Draft for Lead Review on iPad</option>
              <option value="PUBLISHED">Publish Directly to Parent Portal</option>
              <option value="INTERNAL">Internal Guide Note Only</option>
            </select>
          </div>

          {feedback && (
            <div
              className={`rounded-xl px-4 py-3 text-xs font-medium flex items-center gap-2 ${
                feedback.type === "ok"
                  ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                  : "bg-red-50 text-red-700 border border-red-200"
              }`}
            >
              {feedback.type === "ok" && <CheckCircle2 className="h-4 w-4 shrink-0" />}
              {feedback.text}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || staged.length === 0 || selectedStudentIds.length === 0}
            className="w-full rounded-2xl bg-[#5D1694] text-white py-3.5 text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-[#481278] disabled:opacity-45 shadow-sm cursor-pointer"
          >
            <Send className="h-4 w-4" />
            {progressText ?? (submitting ? "Uploading..." : `Upload Privately (${staged.length})`)}
          </button>
        </form>
      </main>
    </div>
  );
}
