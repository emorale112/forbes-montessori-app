import { useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2, ImagePlus, Mic, MicOff, PenTool, Send, X } from "lucide-react";
import { HandwritingPad } from "./HandwritingPad.tsx";
import type {
  CurriculumItem,
  ObservationItem,
  ObservationVisibility,
  StudentSummary,
} from "../types.ts";

interface ObservationsViewProps {
  students: StudentSummary[];
  observations: ObservationItem[];
  curriculum: CurriculumItem[];
  domains: string[];
  selectedClassroomId: string;
  onCreated: () => void;
  onOpenStudent: (id: string) => void;
  preselectedStudentId?: string | null;
  onClearPreselectedStudent?: () => void;
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface StagedMedia {
  file: File;
  previewUrl: string;
  isVideo: boolean;
}

export function ObservationsView({
  students,
  observations,
  curriculum,
  domains,
  selectedClassroomId,
  onCreated,
  onOpenStudent,
  preselectedStudentId,
  onClearPreselectedStudent,
}: ObservationsViewProps) {
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [selectedDomains, setSelectedDomains] = useState<string[]>([]);
  const [lessonId, setLessonId] = useState<string>("");
  const [visibility, setVisibility] = useState<ObservationVisibility>("PUBLISHED");
  const [body, setBody] = useState("");
  const [stagedMedia, setStagedMedia] = useState<StagedMedia[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [uploadProgressText, setUploadProgressText] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "ok" | "error"; text: string } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const obsBodyRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (!preselectedStudentId) return;
    setSelectedStudentIds((prev) =>
      prev.includes(preselectedStudentId) ? prev : [...prev, preselectedStudentId]
    );
    window.setTimeout(() => {
      obsBodyRef.current?.focus();
    }, 80);
    onClearPreselectedStudent?.();
  }, [preselectedStudentId, onClearPreselectedStudent]);

  // Filters for multi-space view
  const [filterDomain, setFilterDomain] = useState<string>("");
  const [filterStudentId, setFilterStudentId] = useState<string>("");
  const [filterVisibility, setFilterVisibility] = useState<string>("");

  // Optional Voice-to-Text
  const [isListening, setIsListening] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);
  const [showHandwritingPad, setShowHandwritingPad] = useState(false);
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

  useEffect(() => {
    return () => {
      stagedMedia.forEach((m) => URL.revokeObjectURL(m.previewUrl));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechCtor) {
      setFeedback({ type: "error", text: "Voice dictation is not supported in this browser." });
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
    recognition.onerror = () => setIsListening(false);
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

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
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
      const res = await fetch("/api/observations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          classroomId: selectedClassroomId || null,
          studentIds: selectedStudentIds,
          curriculumItemId: lessonId || null,
          domains: selectedDomains,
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
        setUploadProgressText(`Uploading photo/video ${i + 1} of ${stagedMedia.length}...`);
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

      stagedMedia.forEach((m) => URL.revokeObjectURL(m.previewUrl));
      setStagedMedia([]);
      setBody("");
      setSelectedStudentIds([]);
      setSelectedDomains([]);
      setLessonId("");
      setFeedback({
        type: "ok",
        text:
          uploadedCount > 0
            ? `Observation & ${uploadedCount} photo/video file(s) saved securely to private R2!`
            : "Observation saved! It now appears across each tagged child's profile, topic filters, and portal.",
      });
      onCreated();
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

  const filteredObservations = useMemo(() => {
    return observations.filter((obs) => {
      if (filterDomain && !obs.domains.includes(filterDomain)) return false;
      if (filterStudentId && !(obs.students ?? []).some((s) => s.id === filterStudentId)) {
        return false;
      }
      if (filterVisibility && obs.visibility !== filterVisibility) return false;
      return true;
    });
  }, [observations, filterDomain, filterStudentId, filterVisibility]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-sage-900">Observations &amp; Media Capture</h1>
        <p className="text-sm text-sage-700/80">
          Tag multiple children in one tap, attach photos/videos privately (stored in Cloudflare R2), and optionally link a Montessori lesson.
        </p>
      </div>

      {/* Quick Capture Composer */}
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="rounded-2xl bg-white border border-stone-200 p-5 space-y-4 shadow-xs"
      >
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wide text-sage-700 mb-2">
            1. Tag Child or Multiple Children
          </label>
          <div className="flex flex-wrap gap-2">
            {students.map((stu) => {
              const active = selectedStudentIds.includes(stu.id);
              return (
                <button
                  key={stu.id}
                  type="button"
                  onClick={() => toggleStudent(stu.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium border transition-colors cursor-pointer ${
                    active
                      ? "bg-sage-800 text-stone-50 border-sage-800"
                      : "bg-stone-50 text-sage-900 border-stone-200 hover:bg-sage-100"
                  }`}
                >
                  <span className="h-5 w-5 rounded-full bg-white/20 flex items-center justify-center text-[10px] font-semibold">
                    {stu.firstName[0]}
                  </span>
                  {stu.preferredName}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wide text-sage-700 mb-2">
            2. Developmental Topics (Multi-Space Tags)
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
                      ? "bg-terracotta-500 text-white border-terracotta-500"
                      : "bg-white text-sage-700 border-stone-200 hover:bg-stone-50"
                  }`}
                >
                  {domain}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
            <label
              htmlFor="obs-body"
              className="text-xs font-semibold uppercase tracking-wide text-sage-700"
            >
              3. Observation Note
            </label>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowHandwritingPad((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium border cursor-pointer ${
                  showHandwritingPad
                    ? "bg-sage-800 text-white border-sage-800"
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
            ref={obsBodyRef}
            id="obs-body"
            rows={3}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Type, dictate, or use Apple Pencil Scribble / Stylus Pad..."
            className="w-full rounded-xl bg-stone-50 border border-stone-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-sage-800/30"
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

        {/* Private Photo / Video Upload */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-sage-700">
              4. Photos &amp; Videos (Private R2 · Max 25 MB each)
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
              className="inline-flex items-center gap-1.5 rounded-xl bg-sage-100 border border-sage-800/15 px-3 py-1.5 text-xs font-semibold text-sage-800 hover:bg-sage-800 hover:text-white transition-colors cursor-pointer"
            >
              <ImagePlus className="h-3.5 w-3.5" />
              Add Photos / Videos
            </button>
          </div>

          {stagedMedia.length > 0 && (
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
              {stagedMedia.map((m, idx) => (
                <div key={m.previewUrl} className="relative rounded-xl overflow-hidden border border-stone-200 bg-stone-100 h-24">
                  {m.isVideo ? (
                    <video src={m.previewUrl} className="w-full h-full object-cover" />
                  ) : (
                    <img src={m.previewUrl} alt="Upload preview" className="w-full h-full object-cover" />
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

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="obs-lesson"
              className="block text-xs font-semibold uppercase tracking-wide text-sage-700 mb-1"
            >
              Link Montessori Lesson (Optional)
            </label>
            <select
              id="obs-lesson"
              value={lessonId}
              onChange={(e) => setLessonId(e.target.value)}
              className="w-full rounded-xl bg-white border border-stone-200 px-3 py-2 text-sm"
            >
              <option value="">None — Standalone general observation</option>
              {curriculum.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.area}: {item.title}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label
              htmlFor="obs-vis"
              className="block text-xs font-semibold uppercase tracking-wide text-sage-700 mb-1"
            >
              Visibility
            </label>
            <select
              id="obs-vis"
              value={visibility}
              onChange={(e) => setVisibility(e.target.value as ObservationVisibility)}
              className="w-full rounded-xl bg-white border border-stone-200 px-3 py-2 text-sm"
            >
              <option value="PUBLISHED">Published to Parent Portal</option>
              <option value="DRAFT_PARENTS">Draft for Parents (Lead Review)</option>
              <option value="INTERNAL">Internal Guide Note Only</option>
            </select>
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

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-xl bg-sage-800 px-4 py-2.5 text-sm font-medium text-stone-50 hover:bg-sage-700 disabled:opacity-50 transition-colors cursor-pointer"
          >
            <Send className="h-4 w-4" />
            {uploadProgressText ?? (submitting ? "Saving..." : "Save Observation")}
          </button>
        </div>
      </form>

      {/* Multi-Space Filter Bar */}
      <section className="space-y-3">
        <div className="flex flex-wrap gap-2 items-center">
          <select
            value={filterDomain}
            onChange={(e) => setFilterDomain(e.target.value)}
            aria-label="Filter by developmental topic"
            className="rounded-xl bg-white border border-stone-200 px-3 py-2 text-xs font-medium text-sage-900"
          >
            <option value="">All Topics</option>
            {domains.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          <select
            value={filterStudentId}
            onChange={(e) => setFilterStudentId(e.target.value)}
            aria-label="Filter by student"
            className="rounded-xl bg-white border border-stone-200 px-3 py-2 text-xs font-medium text-sage-900"
          >
            <option value="">All Children</option>
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.preferredName} {s.lastName}
              </option>
            ))}
          </select>

          <select
            value={filterVisibility}
            onChange={(e) => setFilterVisibility(e.target.value)}
            aria-label="Filter by visibility"
            className="rounded-xl bg-white border border-stone-200 px-3 py-2 text-xs font-medium text-sage-900"
          >
            <option value="">All Visibility</option>
            <option value="PUBLISHED">Published</option>
            <option value="DRAFT_PARENTS">Draft for Parents</option>
            <option value="INTERNAL">Internal Only</option>
          </select>

          <span className="ml-auto text-xs text-sage-700/80">
            Showing {filteredObservations.length} observation{filteredObservations.length === 1 ? "" : "s"}
          </span>
        </div>

        <div className="space-y-3">
          {filteredObservations.map((obs) => (
            <article
              key={obs.id}
              className="rounded-2xl bg-white border border-stone-200 p-4 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(obs.students ?? []).map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => onOpenStudent(s.id)}
                      className="rounded-full bg-sage-100 text-sage-800 px-2.5 py-0.5 font-medium hover:bg-sage-800 hover:text-stone-50 transition-colors cursor-pointer"
                    >
                      {s.preferredName}
                    </button>
                  ))}
                  {obs.lesson ? (
                    <span className="rounded-full bg-stone-100 text-sage-800 px-2.5 py-0.5">
                      Lesson: {obs.lesson.title}
                    </span>
                  ) : (
                    <span className="rounded-full bg-terracotta-100 text-[#481278] px-2.5 py-0.5 font-medium">
                      General Observation
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      obs.visibility === "PUBLISHED"
                        ? "bg-emerald-50 text-emerald-700"
                        : obs.visibility === "DRAFT_PARENTS"
                        ? "bg-sky-50 text-sky-700"
                        : "bg-stone-100 text-sage-700"
                    }`}
                  >
                    {obs.visibility === "PUBLISHED"
                      ? "Parents"
                      : obs.visibility === "DRAFT_PARENTS"
                      ? "Draft"
                      : "Internal"}
                  </span>
                  <span className="text-sage-700/70">
                    {new Date(obs.observedAt).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                    })}
                  </span>
                </div>
              </div>
              <p className="text-sm text-sage-900/85 leading-relaxed">{obs.body}</p>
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
                        alt={m.caption ?? "Classroom observation photo"}
                        className="rounded-xl w-full h-40 object-cover border border-stone-200"
                      />
                    )
                  )}
                </div>
              )}
              <div className="flex flex-wrap gap-1.5">
                {obs.domains.map((domain) => (
                  <button
                    key={domain}
                    type="button"
                    onClick={() => setFilterDomain(domain === filterDomain ? "" : domain)}
                    className="rounded-md bg-stone-100 px-2 py-0.5 text-[11px] font-medium text-sage-700 hover:bg-sage-100 cursor-pointer"
                  >
                    #{domain}
                  </button>
                ))}
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
