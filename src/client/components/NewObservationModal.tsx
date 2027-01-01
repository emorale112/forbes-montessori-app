import { useEffect, useRef, useState } from "react";
import {
  Check,
  CheckCircle2,
  ImagePlus,
  Mic,
  MicOff,
  PenSquare,
  PenTool,
  Plus,
  Send,
  X,
} from "lucide-react";
import { HandwritingPad } from "./HandwritingPad.tsx";
import {
  AMI_CHOICE_CODES,
  AMI_COMPLETION_CODES,
  AMI_PRESENTATION_CODES,
  AMI_TYPE_CODES,
  AMI_WORK_CODES,
} from "../amiConstants.ts";
import type {
  CurriculumItem,
  ObservationVisibility,
  StudentSummary,
} from "../types.ts";

interface NewObservationModalProps {
  isOpen: boolean;
  students: StudentSummary[];
  curriculum: CurriculumItem[];
  domains: string[];
  selectedClassroomId: string;
  initialStudentId?: string | null;
  onClose: () => void;
  onSaved: (summaryText: string) => void;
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

interface StagedMedia {
  file: File;
  previewUrl: string;
  isVideo: boolean;
}

export function NewObservationModal({
  isOpen,
  students,
  curriculum,
  domains,
  selectedClassroomId,
  initialStudentId,
  onClose,
  onSaved,
}: NewObservationModalProps) {
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [selectedDomains, setSelectedDomains] = useState<string[]>([]);
  const [lessonId, setLessonId] = useState<string>("");
  const [visibility, setVisibility] = useState<ObservationVisibility>("INTERNAL");
  const [body, setBody] = useState("");
  const [stagedMedia, setStagedMedia] = useState<StagedMedia[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [uploadProgressText, setUploadProgressText] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "ok" | "error"; text: string } | null>(null);

  const [isListening, setIsListening] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);
  const [showHandwritingPad, setShowHandwritingPad] = useState(false);

  // Optional AMI Codes & Timing (PR, OC 1, OC 2)
  const [showAmiCodes, setShowAmiCodes] = useState(false);
  const [amiChoice, setAmiChoice] = useState("");
  const [amiType, setAmiType] = useState("");
  const [amiWork, setAmiWork] = useState("");
  const [amiCompletion, setAmiCompletion] = useState("");
  const [amiPresentation, setAmiPresentation] = useState("");
  const [amiStartTime, setAmiStartTime] = useState("");
  const [amiEndTime, setAmiEndTime] = useState("");
  const [amiFollowUp, setAmiFollowUp] = useState("");
  const [amiReflections, setAmiReflections] = useState("");

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const bodyRef = useRef<HTMLTextAreaElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  useEffect(() => {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    setSpeechSupported(Boolean(win.SpeechRecognition || win.webkitSpeechRecognition));
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  // Pre-tag child whenever opened (avoid auto-focus so iPadOS doesn't force floating keyboard)
  useEffect(() => {
    if (!isOpen) return;
    setFeedback(null);
    setShowHandwritingPad(false);
    setSelectedStudentIds(initialStudentId ? [initialStudentId] : []);
  }, [isOpen, initialStudentId]);

  useEffect(() => {
    return () => {
      stagedMedia.forEach((m) => URL.revokeObjectURL(m.previewUrl));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!isOpen) return null;

  function resetDraft(keepStudentId?: string | null) {
    stagedMedia.forEach((m) => URL.revokeObjectURL(m.previewUrl));
    setStagedMedia([]);
    setBody("");
    setSelectedDomains([]);
    setLessonId("");
    setVisibility("INTERNAL");
    setSelectedStudentIds(keepStudentId ? [keepStudentId] : []);
    setShowHandwritingPad(false);
    setShowAmiCodes(false);
    setAmiChoice("");
    setAmiType("");
    setAmiWork("");
    setAmiCompletion("");
    setAmiPresentation("");
    setAmiStartTime("");
    setAmiEndTime("");
    setAmiFollowUp("");
    setAmiReflections("");
  }

  function handleCancel() {
    recognitionRef.current?.stop();
    setIsListening(false);
    resetDraft(null);
    setFeedback(null);
    onClose();
  }

  function handleFilesSelected(fileList: FileList | null) {
    if (!fileList) return;
    const additions: StagedMedia[] = [];
    for (const file of Array.from(fileList)) {
      if (!file.type.startsWith("image/") && !file.type.startsWith("video/")) continue;
      additions.push({
        file,
        previewUrl: URL.createObjectURL(file),
        isVideo: file.type.startsWith("video/"),
      });
    }
    setStagedMedia((prev) => [...prev, ...additions]);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function removeStagedMedia(index: number) {
    setStagedMedia((prev) => {
      const target = prev[index];
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((_, i) => i !== index);
    });
  }

  function toggleVoiceCapture() {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }
    if (isAppleMobileDevice()) {
      bodyRef.current?.focus();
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
      bodyRef.current?.focus();
      setFeedback({
        type: "error",
        text: "Browser voice dictation is not supported here — use your device keyboard's microphone key instead.",
      });
      return;
    }
    const recognition = new SpeechCtor();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = "en-US";
    recognition.onresult = (event) => {
      const chunks: string[] = [];
      for (let i = 0; i < event.results.length; i += 1) {
        chunks.push(event.results[i][0].transcript);
      }
      const transcript = chunks.join(" ").trim();
      if (transcript) {
        setBody((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
    };
    recognition.onerror = (event) => {
      setIsListening(false);
      setFeedback({
        type: "error",
        text:
          event?.error === "not-allowed" || event?.error === "service-not-allowed"
            ? "Microphone permission was blocked. Allow microphone access in your browser, or use your device keyboard's microphone key."
            : "Voice dictation stopped — try again or use your device keyboard's microphone key.",
      });
    };
    recognition.onend = () => setIsListening(false);
    recognitionRef.current = recognition;
    setIsListening(true);
    recognition.start();
  }

  function toggleStudent(id: string) {
    setSelectedStudentIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function toggleDomain(domain: string) {
    setSelectedDomains((prev) =>
      prev.includes(domain) ? prev.filter((item) => item !== domain) : [...prev, domain]
    );
  }

  async function saveObservation(mode: "close" | "another") {
    if (selectedStudentIds.length === 0) {
      setFeedback({ type: "error", text: "Tap at least one child chip above to tag." });
      return;
    }
    if (!body.trim()) {
      setFeedback({ type: "error", text: "Please enter or dictate an observation note." });
      return;
    }

    setSubmitting(true);
    setUploadProgressText(null);
    setFeedback(null);
    try {
      const hasAmi = Boolean(
        amiChoice ||
          amiType ||
          amiWork ||
          amiCompletion ||
          amiPresentation ||
          amiStartTime ||
          amiEndTime ||
          amiFollowUp.trim() ||
          amiReflections.trim()
      );
      const res = await fetch("/api/observations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          classroomId: selectedClassroomId || null,
          studentIds: selectedStudentIds,
          curriculumItemId: lessonId || null,
          domains: selectedDomains,
          amiCodes: hasAmi
            ? {
                choice: amiChoice || null,
                type: amiType || null,
                work: amiWork || null,
                completion: amiCompletion || null,
                presentation: amiPresentation || null,
                startTime: amiStartTime || null,
                endTime: amiEndTime || null,
                followUp: amiFollowUp.trim() || null,
                reflections: amiReflections.trim() || null,
              }
            : null,
          body: body.trim(),
          visibility,
        }),
      });
      const createdData = (await res.json()) as {
        observation?: { id: string };
        error?: string;
      };
      if (!res.ok || !createdData.observation) {
        throw new Error(createdData.error ?? "Failed to save observation");
      }

      const observationId = createdData.observation.id;
      let uploadedCount = 0;

      for (let i = 0; i < stagedMedia.length; i += 1) {
        setUploadProgressText(`Uploading file ${i + 1} of ${stagedMedia.length}...`);
        const formData = new FormData();
        formData.append("file", stagedMedia[i].file);
        formData.append("observationId", observationId);
        const upRes = await fetch("/api/media/upload", {
          method: "POST",
          body: formData,
        });
        if (!upRes.ok) {
          throw new Error(`Observation saved, but upload #${i + 1} failed.`);
        }
        uploadedCount += 1;
      }

      const summary =
        uploadedCount > 0
          ? `Observation & ${uploadedCount} photo/video file(s) saved!`
          : "Observation saved!";

      onSaved(summary);

      if (mode === "another") {
        resetDraft(initialStudentId ?? null);
        setFeedback({ type: "ok", text: `${summary} Ready for another note.` });
      } else {
        resetDraft(null);
        setFeedback(null);
        onClose();
      }
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Could not save observation",
      });
    } finally {
      setUploadProgressText(null);
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-obs-title"
      className="fixed inset-0 z-40 bg-[#26133B]/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
    >
      <div className="w-full max-w-2xl max-h-[92vh] flex flex-col rounded-2xl bg-white border border-stone-200 border-t-4 border-t-[#EDD015] shadow-2xl overflow-hidden">
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-stone-200 flex items-center justify-between gap-3 bg-[#F8F4FC]">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="h-9 w-9 rounded-xl bg-[#5D1694] text-white flex items-center justify-center shrink-0">
              <PenSquare className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <h2 id="new-obs-title" className="text-base sm:text-lg font-semibold text-[#26133B] leading-tight">
                New Observation
              </h2>
              <p className="text-[11px] text-sage-700 truncate">
                Saves right here — you won&apos;t lose your place in the portal.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleCancel}
            aria-label="Close observation modal"
            className="rounded-xl p-2 text-sage-700 hover:bg-white hover:text-[#26133B] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Composer Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* 1. Tag Child(ren) */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-sage-700 mb-2">
              1. Tag Child or Multiple Children *
            </label>
            <div className="flex flex-wrap gap-2">
              {students.map((stu) => {
                const active = selectedStudentIds.includes(stu.id);
                return (
                  <button
                    key={stu.id}
                    type="button"
                    onClick={() => toggleStudent(stu.id)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-medium border transition-colors cursor-pointer ${
                      active
                        ? "bg-[#5D1694] text-white border-[#5D1694] shadow-xs"
                        : "bg-white text-sage-900 border-stone-300 hover:bg-[#F8F4FC] hover:border-[#5D1694]/40"
                    }`}
                  >
                    {active && <Check className="h-3.5 w-3.5 shrink-0" />}
                    <span>
                      {stu.preferredName} {stu.lastName}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Note + Stylus / Voice */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
              <label
                htmlFor="modal-obs-body"
                className="text-xs font-semibold uppercase tracking-wide text-sage-700"
              >
                2. Observation Note *
              </label>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowHandwritingPad((prev) => !prev)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium border cursor-pointer ${
                    showHandwritingPad
                      ? "bg-[#5D1694] text-white border-[#5D1694]"
                      : "bg-stone-50 text-sage-800 border-stone-200 hover:bg-stone-100"
                  }`}
                >
                  <PenTool className="h-3.5 w-3.5" />
                  {showHandwritingPad ? "Hide Stylus Pad" : "Handwrite (Stylus)"}
                </button>
                <button
                  type="button"
                  onClick={toggleVoiceCapture}
                  title={
                    speechSupported
                      ? "Dictate observation"
                      : "Voice dictation not supported in this browser"
                  }
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium border cursor-pointer ${
                    isListening
                      ? "bg-red-50 text-red-700 border-red-200"
                      : "bg-stone-50 text-sage-800 border-stone-200 hover:bg-stone-100"
                  }`}
                >
                  {isListening ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                  {isListening ? "Stop dictation" : "Voice-to-Text"}
                </button>
              </div>
            </div>
            <textarea
              ref={bodyRef}
              id="modal-obs-body"
              rows={4}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              autoCorrect="on"
              spellCheck={true}
              placeholder="Write your observation note here..."
              className="w-full rounded-xl bg-stone-50 border border-stone-200 px-3.5 py-2.5 text-base focus:outline-none focus:ring-2 focus:ring-[#5D1694]/30"
            />
            {showHandwritingPad && (
              <div className="mt-2.5">
                <HandwritingPad
                  onTranscribed={(text) => {
                    setBody((prev) => (prev ? `${prev}\n${text}` : text));
                    setFeedback({
                      type: "ok",
                      text: "Handwriting converted to text and added to your note!",
                    });
                  }}
                  onAttachImage={(file) => {
                    setStagedMedia((prev) => [
                      ...prev,
                      { file, previewUrl: URL.createObjectURL(file), isVideo: false },
                    ]);
                    setFeedback({
                      type: "ok",
                      text: "Handwritten note attached as an image (saves to private R2).",
                    });
                  }}
                />
              </div>
            )}
          </div>

          {/* 3. Optional Details */}
          <div className="rounded-xl bg-stone-50/70 border border-stone-200 p-4 space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-sage-700 mb-2">
                Developmental Topics (Optional)
              </label>
              <div className="flex flex-wrap gap-1.5">
                {domains.map((domain) => {
                  const active = selectedDomains.includes(domain);
                  return (
                    <button
                      key={domain}
                      type="button"
                      onClick={() => toggleDomain(domain)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-medium border transition-colors cursor-pointer ${
                        active
                          ? "bg-[#EDD015] text-[#26133B] border-[#E0C304]"
                          : "bg-white text-sage-700 border-stone-200 hover:bg-stone-100"
                      }`}
                    >
                      {domain}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Collapsible AMI Codes & Timing (PR / OC 1 / OC 2) */}
            <div className="border-t border-stone-200/80 pt-3">
              <button
                type="button"
                onClick={() => setShowAmiCodes((v) => !v)}
                className="text-xs font-semibold text-[#5D1694] hover:underline cursor-pointer"
              >
                {showAmiCodes ? "Hide AMI Codes & Timing" : "+ Add AMI Codes & Timing (Optional)"}
              </button>
              {showAmiCodes && (
                <div className="mt-2.5 space-y-2.5 rounded-xl bg-white border border-stone-200 p-3">
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    <select value={amiChoice} onChange={(e) => setAmiChoice(e.target.value)} className="rounded-lg bg-stone-50 border border-stone-200 px-2 py-1.5 text-xs">
                      <option value="">Choice…</option>
                      {AMI_CHOICE_CODES.map((c) => (
                        <option key={c.code} value={c.code}>{c.code} · {c.short}</option>
                      ))}
                    </select>
                    <select value={amiType} onChange={(e) => setAmiType(e.target.value)} className="rounded-lg bg-stone-50 border border-stone-200 px-2 py-1.5 text-xs">
                      <option value="">Type…</option>
                      {AMI_TYPE_CODES.map((t) => (
                        <option key={t.code} value={t.code}>{t.code} · {t.short}</option>
                      ))}
                    </select>
                    <select value={amiWork} onChange={(e) => setAmiWork(e.target.value)} className="rounded-lg bg-stone-50 border border-stone-200 px-2 py-1.5 text-xs">
                      <option value="">Work…</option>
                      {AMI_WORK_CODES.map((w) => (
                        <option key={w.code} value={w.code}>{w.code} · {w.label}</option>
                      ))}
                    </select>
                    <select value={amiCompletion} onChange={(e) => setAmiCompletion(e.target.value)} className="rounded-lg bg-stone-50 border border-stone-200 px-2 py-1.5 text-xs">
                      <option value="">Completion…</option>
                      {AMI_COMPLETION_CODES.map((c) => (
                        <option key={c.code} value={c.code}>{c.code} · {c.short}</option>
                      ))}
                    </select>
                    <select value={amiPresentation} onChange={(e) => setAmiPresentation(e.target.value)} className="rounded-lg bg-stone-50 border border-stone-200 px-2 py-1.5 text-xs">
                      <option value="">Pres.…</option>
                      {AMI_PRESENTATION_CODES.map((p) => (
                        <option key={p.code} value={p.code}>{p.code} · {p.short}</option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <input type="time" value={amiStartTime} onChange={(e) => setAmiStartTime(e.target.value)} aria-label="Start time" className="rounded-lg bg-stone-50 border border-stone-200 px-2 py-1.5 text-xs" />
                    <input type="time" value={amiEndTime} onChange={(e) => setAmiEndTime(e.target.value)} aria-label="End time" className="rounded-lg bg-stone-50 border border-stone-200 px-2 py-1.5 text-xs" />
                    <input type="text" value={amiFollowUp} onChange={(e) => setAmiFollowUp(e.target.value)} placeholder="Follow-up points (optional)" className="col-span-2 rounded-lg bg-stone-50 border border-stone-200 px-2.5 py-1.5 text-xs" />
                  </div>
                  <input type="text" value={amiReflections} onChange={(e) => setAmiReflections(e.target.value)} placeholder="Points to consider / reflections (optional)" className="w-full rounded-lg bg-stone-50 border border-stone-200 px-2.5 py-1.5 text-xs" />
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="modal-obs-lesson"
                  className="block text-xs font-semibold uppercase tracking-wide text-sage-700 mb-1"
                >
                  Link Montessori Lesson (Optional)
                </label>
                <select
                  id="modal-obs-lesson"
                  value={lessonId}
                  onChange={(e) => setLessonId(e.target.value)}
                  className="w-full rounded-xl bg-white border border-stone-200 px-3 py-2 text-sm"
                >
                  <option value="">None — Standalone general note</option>
                  {curriculum.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.area}: {item.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="modal-obs-vis"
                  className="block text-xs font-semibold uppercase tracking-wide text-sage-700 mb-1"
                >
                  Visibility
                </label>
                <select
                  id="modal-obs-vis"
                  value={visibility}
                  onChange={(e) => setVisibility(e.target.value as ObservationVisibility)}
                  className="w-full rounded-xl bg-white border border-stone-200 px-3 py-2 text-sm"
                >
                  <option value="INTERNAL">Internal Guide Note Only (Default — Private)</option>
                  <option value="DRAFT_PARENTS">Draft for Parents (Lead Review)</option>
                  <option value="PUBLISHED">Published to Parent Portal</option>
                </select>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wide text-sage-700">
                  Photos &amp; Videos (Optional · Private R2)
                </span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*,video/*"
                  multiple
                  onChange={(e) => handleFilesSelected(e.target.files)}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-stone-300 px-3 py-1.5 text-xs font-semibold text-sage-800 hover:bg-sage-100 cursor-pointer"
                >
                  <ImagePlus className="h-3.5 w-3.5" />
                  Attach Files
                </button>
              </div>

              {stagedMedia.length > 0 && (
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                  {stagedMedia.map((m, idx) => (
                    <div
                      key={m.previewUrl}
                      className="relative rounded-xl overflow-hidden border border-stone-200 bg-stone-100 h-20"
                    >
                      {m.isVideo ? (
                        <video src={m.previewUrl} className="w-full h-full object-cover" />
                      ) : (
                        <img
                          src={m.previewUrl}
                          alt="Upload preview"
                          className="w-full h-full object-cover"
                        />
                      )}
                      <button
                        type="button"
                        onClick={() => removeStagedMedia(idx)}
                        aria-label="Remove attachment"
                        className="absolute top-1 right-1 rounded-full bg-black/70 p-1 text-white hover:bg-black cursor-pointer"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {feedback && (
            <div
              className={`rounded-xl px-4 py-2.5 text-xs font-medium flex items-center gap-2 ${
                feedback.type === "ok"
                  ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                  : "bg-red-50 text-red-700 border border-red-200"
              }`}
            >
              {feedback.type === "ok" && <CheckCircle2 className="h-4 w-4 shrink-0" />}
              {feedback.text}
            </div>
          )}
        </div>

        {/* Sticky Modal Footer */}
        <div className="px-5 py-3.5 border-t border-stone-200 bg-stone-50 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            disabled={submitting}
            onClick={handleCancel}
            className="rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-xs sm:text-sm font-medium text-sage-800 hover:bg-stone-100 disabled:opacity-50 cursor-pointer"
          >
            Cancel
          </button>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={submitting}
              onClick={() => void saveObservation("another")}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#5D1694]/30 bg-white px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-[#5D1694] hover:bg-[#F8F4FC] disabled:opacity-50 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Save &amp; Add Another
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void saveObservation("close")}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#5D1694] px-4 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-[#481278] disabled:opacity-50 cursor-pointer"
            >
              <Send className="h-4 w-4" />
              {uploadProgressText ?? (submitting ? "Saving..." : "Save & Close")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
