import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Plus,
  Search,
  Sparkles,
  Users,
} from "lucide-react";
import type {
  LessonStatus,
  StudentDetailResponse,
  StudentSummary,
} from "../types.ts";

interface StudentsViewProps {
  students: StudentSummary[];
  selectedStudentId: string | null;
  onSelectStudent: (id: string | null) => void;
  onDataChanged: () => void;
}

const STATUS_OPTIONS: Array<{ value: LessonStatus; label: string; style: string }> = [
  { value: "PLANNED", label: "Planned", style: "bg-stone-100 text-sage-700 border-stone-200" },
  { value: "PRESENTED", label: "Presented", style: "bg-sky-50 text-sky-700 border-sky-200" },
  { value: "PRACTICED", label: "Practiced", style: "bg-amber-50 text-amber-800 border-amber-200" },
  { value: "MASTERED", label: "Mastered", style: "bg-emerald-50 text-emerald-700 border-emerald-200" },
];

function calculateAge(dob: string | null): string {
  if (!dob) return "";
  const birth = new Date(dob);
  if (Number.isNaN(birth.getTime())) return "";
  const diffMonths =
    (new Date().getFullYear() - birth.getFullYear()) * 12 +
    (new Date().getMonth() - birth.getMonth());
  const years = Math.floor(diffMonths / 12);
  const months = diffMonths % 12;
  if (years < 3) return `${years}y ${Math.max(0, months)}m`;
  return `${years} yrs`;
}

export function StudentsView({
  students,
  selectedStudentId,
  onSelectStudent,
  onDataChanged,
}: StudentsViewProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [detail, setDetail] = useState<StudentDetailResponse | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [lessonSearch, setLessonSearch] = useState("");
  const [savingLessonId, setSavingLessonId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return students;
    return students.filter((s) =>
      `${s.firstName} ${s.lastName} ${s.preferredName} ${s.householdName} ${s.classroomName} ${s.allergyMedicalAlerts ?? ""}`
        .toLowerCase()
        .includes(q)
    );
  }, [students, searchQuery]);

  async function fetchDetail(id: string) {
    setLoadingDetail(true);
    setDetailError(null);
    try {
      const res = await fetch(`/api/students/${encodeURIComponent(id)}`);
      if (!res.ok) throw new Error(`Unable to load student (${res.status})`);
      const data = (await res.json()) as StudentDetailResponse;
      setDetail(data);
    } catch (err) {
      setDetailError(err instanceof Error ? err.message : "Failed to load student profile");
    } finally {
      setLoadingDetail(false);
    }
  }

  useEffect(() => {
    if (!selectedStudentId) {
      setDetail(null);
      return;
    }
    void fetchDetail(selectedStudentId);
  }, [selectedStudentId]);

  async function updateProgress(curriculumItemId: string, status: LessonStatus, title?: string) {
    if (!selectedStudentId) return;
    setSavingLessonId(curriculumItemId);
    setStatusMessage(null);
    try {
      const res = await fetch(`/api/students/${encodeURIComponent(selectedStudentId)}/progress`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ curriculumItemId, status }),
      });
      if (!res.ok) throw new Error("Could not update lesson status");
      await fetchDetail(selectedStudentId);
      onDataChanged();
      setStatusMessage(title ? `Updated "${title}" → ${status}` : "Progress updated");
    } catch (err) {
      setDetailError(err instanceof Error ? err.message : "Update failed");
    } finally {
      setSavingLessonId(null);
    }
  }

  // Student Breakdown View
  if (selectedStudentId) {
    const areaMap = new Map<string, { total: number; mastered: number; inProgress: number }>();
    for (const item of detail?.progress ?? []) {
      const current = areaMap.get(item.lesson.area) ?? { total: 0, mastered: 0, inProgress: 0 };
      current.total += 1;
      if (item.status === "MASTERED") current.mastered += 1;
      else if (item.status === "PRESENTED" || item.status === "PRACTICED") current.inProgress += 1;
      areaMap.set(item.lesson.area, current);
    }

    const availableFiltered = (detail?.availableLessons ?? []).filter((lesson) => {
      const q = lessonSearch.trim().toLowerCase();
      if (!q) return true;
      return `${lesson.title} ${lesson.area} ${lesson.album ?? ""}`.toLowerCase().includes(q);
    });

    return (
      <div className="space-y-5">
        <button
          type="button"
          onClick={() => onSelectStudent(null)}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-sage-800 hover:text-sage-700 cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Students
        </button>

        {loadingDetail && !detail ? (
          <div className="rounded-2xl bg-white border border-stone-200 p-8 text-center text-sm text-sage-700">
            Loading student breakdown...
          </div>
        ) : detailError ? (
          <div className="rounded-2xl bg-red-50 border border-red-200 p-5 text-sm text-red-700">
            {detailError}
          </div>
        ) : detail ? (
          <>
            {/* Profile Header */}
            <section className="rounded-2xl bg-white border border-stone-200 p-5 sm:p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-2xl font-semibold text-sage-900">
                      {detail.student.firstName} {detail.student.lastName}
                    </h1>
                    <span className="rounded-full bg-sage-100 text-sage-800 px-2.5 py-0.5 text-xs font-medium">
                      {detail.student.classroomName} · {detail.student.curriculumFramework}
                    </span>
                    {detail.student.dateOfBirth && (
                      <span className="text-xs text-sage-700/80">
                        {calculateAge(detail.student.dateOfBirth)}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-sage-700/85">
                    {detail.student.householdName}
                    {detail.student.primaryEmail ? ` · ${detail.student.primaryEmail}` : ""}
                    {detail.student.primaryPhone ? ` · ${detail.student.primaryPhone}` : ""}
                  </p>
                  {detail.siblings.length > 0 && (
                    <p className="mt-1 text-xs text-sage-700 flex items-center gap-1.5">
                      <Users className="h-3.5 w-3.5" />
                      Linked sibling{detail.siblings.length === 1 ? "" : "s"}:{" "}
                      {detail.siblings.map((sib, idx) => (
                        <button
                          key={sib.id}
                          type="button"
                          onClick={() => onSelectStudent(sib.id)}
                          className="underline font-medium hover:text-sage-900 cursor-pointer"
                        >
                          {sib.firstName}
                          {idx < detail.siblings.length - 1 ? "," : ""}
                        </button>
                      ))}
                    </p>
                  )}
                </div>
                <div className="text-xs text-sage-700/70 font-mono">
                  {detail.student.externalCordeliaId} · {detail.student.externalMrxId}
                </div>
              </div>

              {detail.student.allergyMedicalAlerts && (
                <div className="rounded-xl bg-amber-50 border border-amber-300/70 px-4 py-3 flex items-start gap-2.5 text-amber-950">
                  <AlertTriangle className="h-4 w-4 text-amber-600 mt-0.5 shrink-0" />
                  <div className="text-sm">
                    <span className="font-semibold">Allergy / Medical Alert: </span>
                    {detail.student.allergyMedicalAlerts}
                  </div>
                </div>
              )}

              {/* Cordelia-style Custom Fields */}
              {Object.keys(detail.student.customFields).length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                  {Object.entries(detail.student.customFields).map(([key, val]) => (
                    <div key={key} className="rounded-xl bg-stone-50 border border-stone-200 px-3 py-2">
                      <p className="text-[11px] font-medium uppercase tracking-wide text-sage-700/75">
                        {key.replace(/_/g, " ")}
                      </p>
                      <p className="text-xs font-medium text-sage-900 mt-0.5">{String(val)}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {statusMessage && (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs font-medium text-emerald-800 flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4" />
                {statusMessage}
              </div>
            )}

            {/* Area Progress Bars */}
            <section className="rounded-2xl bg-white border border-stone-200 p-5">
              <h2 className="text-sm font-semibold text-sage-900 mb-3">
                Montessori Area Breakdown
              </h2>
              {areaMap.size === 0 ? (
                <p className="text-sm text-sage-700/70">No lessons assigned yet. Assign one below.</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {Array.from(areaMap.entries()).map(([area, stats]) => {
                    const masteredPct = Math.round((stats.mastered / stats.total) * 100);
                    const inProgressPct = Math.round((stats.inProgress / stats.total) * 100);
                    return (
                      <div key={area} className="rounded-xl bg-stone-50 border border-stone-200 p-3">
                        <div className="flex items-center justify-between text-xs font-medium">
                          <span className="text-sage-900">{area}</span>
                          <span className="text-sage-700">
                            {stats.mastered}/{stats.total} mastered
                          </span>
                        </div>
                        <div className="mt-2 h-2 rounded-full bg-stone-200 overflow-hidden flex">
                          <div
                            className="bg-emerald-600 h-full"
                            style={{ width: `${masteredPct}%` }}
                          />
                          <div
                            className="bg-amber-400 h-full"
                            style={{ width: `${inProgressPct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Student-First Quick-Assign Lesson (Lead 2 request) */}
            <section className="rounded-2xl bg-sage-100/70 border border-sage-800/15 p-5 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-sage-900 flex items-center gap-2">
                    <Plus className="h-4 w-4 text-sage-800" />
                    Quick-Assign Lesson to {detail.student.preferredName}
                  </h2>
                  <p className="text-xs text-sage-700/80">
                    Assign AMI, NAMC, or Forbes Shared Library lessons directly from this student profile.
                  </p>
                </div>
                <div className="relative w-full sm:w-64">
                  <Search className="h-4 w-4 text-sage-700/60 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={lessonSearch}
                    onChange={(e) => setLessonSearch(e.target.value)}
                    placeholder="Search lessons..."
                    className="w-full rounded-xl bg-white border border-stone-200 pl-9 pr-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-sage-800/30"
                  />
                </div>
              </div>

              {availableFiltered.length === 0 ? (
                <p className="text-xs text-sage-700/75">
                  All matching lessons for this program are already assigned.
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
                  {availableFiltered.map((lesson) => (
                    <div
                      key={lesson.id}
                      className="rounded-xl bg-white border border-stone-200 p-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-sage-900 truncate">{lesson.title}</p>
                        <p className="text-[11px] text-sage-700/80 truncate">
                          {lesson.area} · {lesson.layer === "FORBES_SHARED" ? "Forbes Shared" : lesson.layer.replace("STANDARD_", "")}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={savingLessonId === lesson.id}
                        onClick={() => void updateProgress(lesson.id, "PRESENTED", lesson.title)}
                        className="shrink-0 rounded-lg bg-sage-800 px-2.5 py-1.5 text-[11px] font-medium text-stone-50 hover:bg-sage-700 disabled:opacity-50 cursor-pointer"
                      >
                        {savingLessonId === lesson.id ? "Adding..." : "+ Present"}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Assigned Lessons & 1-Tap Progress */}
            <section className="rounded-2xl bg-white border border-stone-200 p-5 space-y-3">
              <h2 className="text-sm font-semibold text-sage-900 flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-sage-800" />
                Lesson Progress ({detail.progress.length})
              </h2>
              <div className="space-y-3">
                {detail.progress.map((item) => (
                  <div
                    key={item.curriculumItemId}
                    className="rounded-xl border border-stone-200 p-4 space-y-2.5"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-sage-900">{item.lesson.title}</p>
                        <p className="text-xs text-sage-700/80">
                          {item.lesson.area} · {item.lesson.album}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {STATUS_OPTIONS.map((opt) => (
                          <button
                            key={opt.value}
                            type="button"
                            disabled={savingLessonId === item.curriculumItemId}
                            onClick={() =>
                              void updateProgress(item.curriculumItemId, opt.value, item.lesson.title)
                            }
                            className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-all cursor-pointer ${
                              item.status === opt.value
                                ? `${opt.style} ring-2 ring-sage-800/20`
                                : "bg-white text-sage-700/60 border-stone-200 hover:bg-stone-50"
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    {item.lesson.teks.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {item.lesson.teks.map((std) => (
                          <span
                            key={std.id}
                            className="rounded-md bg-sage-100 text-sage-800 px-2 py-0.5 text-[11px] font-mono font-medium"
                            title={std.description}
                          >
                            TEKS {std.code}
                          </span>
                        ))}
                      </div>
                    )}
                    {item.guideNotes && (
                      <p className="text-xs text-sage-900/75 bg-stone-50 rounded-lg px-3 py-2">
                        {item.guideNotes}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </section>

            {/* Individualized Texas TEKS Alignment Card */}
            <section className="rounded-2xl bg-white border border-stone-200 p-5 space-y-3">
              <div>
                <h2 className="text-sm font-semibold text-sage-900 flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-terracotta-500" />
                  Texas TEKS Alignment Report (Auto-Generated)
                </h2>
                <p className="text-xs text-sage-700/80 mt-0.5">
                  Translated automatically from {detail.student.preferredName}&apos;s authentic Montessori lesson progress.
                </p>
              </div>
              {detail.teksCoverage.length === 0 ? (
                <p className="text-xs text-sage-700/70">
                  No TEKS-mapped lessons recorded yet for this student.
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {detail.teksCoverage.map((std) => (
                    <div key={std.id} className="rounded-xl bg-stone-50 border border-stone-200 p-3 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-mono font-semibold text-sage-900">
                          {std.code} · {std.subject} ({std.gradeBand})
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            std.status === "MASTERED"
                              ? "bg-emerald-100 text-emerald-800"
                              : std.status === "IN_PROGRESS"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-stone-200 text-sage-700"
                          }`}
                        >
                          {std.status === "MASTERED"
                            ? "Mastered"
                            : std.status === "IN_PROGRESS"
                            ? "In Progress"
                            : "Planned"}
                        </span>
                      </div>
                      <p className="text-xs text-sage-900/80">{std.description}</p>
                      <p className="text-[11px] text-sage-700/75">
                        Via: {std.lessons.map((l) => l.title).join(", ")}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Student Multi-Space Observation Timeline */}
            <section className="rounded-2xl bg-white border border-stone-200 p-5 space-y-3">
              <h2 className="text-sm font-semibold text-sage-900">
                Observations Timeline ({detail.observations.length})
              </h2>
              {detail.observations.length === 0 ? (
                <p className="text-sm text-sage-700/70">No observations logged for this child yet.</p>
              ) : (
                <div className="space-y-3">
                  {detail.observations.map((obs) => (
                    <div key={obs.id} className="rounded-xl border border-stone-200 p-3.5 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex flex-wrap items-center gap-1.5">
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
                              ? "Shared with Parents"
                              : obs.visibility === "DRAFT_PARENTS"
                              ? "Draft for Parents"
                              : "Internal Guide Note"}
                          </span>
                          {obs.lesson ? (
                            <span className="rounded-full bg-sage-100 text-sage-800 px-2 py-0.5 text-[11px]">
                              {obs.lesson.title}
                            </span>
                          ) : (
                            <span className="rounded-full bg-terracotta-100 text-terracotta-500 px-2 py-0.5 text-[11px] font-medium">
                              General Observation
                            </span>
                          )}
                        </div>
                        <span className="text-sage-700/70">
                          {new Date(obs.observedAt).toLocaleDateString("en-US", {
                            month: "short",
                            day: "numeric",
                          })}
                        </span>
                      </div>
                      <p className="text-sm text-sage-900/85 leading-relaxed">{obs.body}</p>
                      <div className="flex flex-wrap gap-1.5">
                        {obs.domains.map((domain) => (
                          <span
                            key={domain}
                            className="rounded-md bg-stone-100 px-2 py-0.5 text-[11px] font-medium text-sage-700"
                          >
                            {domain}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        ) : null}
      </div>
    );
  }

  // Directory List View
  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-sage-900">Students</h1>
          <p className="text-sm text-sage-700/80">
            Select any child for their full Breakdown Page, quick lesson assignment, and TEKS alignment.
          </p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="h-4 w-4 text-sage-700/60 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search child, family, allergy..."
            className="w-full rounded-xl bg-white border border-stone-200 pl-9 pr-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-sage-800/30"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {filteredStudents.map((stu) => {
          const total =
            stu.progressCounts.planned +
            stu.progressCounts.presented +
            stu.progressCounts.practiced +
            stu.progressCounts.mastered +
            stu.progressCounts.review;
          return (
            <button
              key={stu.id}
              type="button"
              onClick={() => onSelectStudent(stu.id)}
              className="text-left rounded-2xl bg-white border border-stone-200 p-4 hover:border-sage-800/40 hover:shadow-xs transition-all space-y-3 cursor-pointer"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-11 w-11 rounded-full bg-sage-100 text-sage-800 font-semibold flex items-center justify-center shrink-0">
                    {stu.firstName[0]}
                    {stu.lastName[0]}
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-sage-900 truncate">
                      {stu.firstName} {stu.lastName}
                    </p>
                    <p className="text-xs text-sage-700/80 truncate">
                      {stu.classroomName} · {stu.curriculumFramework} · {calculateAge(stu.dateOfBirth)}
                    </p>
                  </div>
                </div>
                {stu.allergyMedicalAlerts && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 text-amber-900 px-2 py-0.5 text-[10px] font-semibold shrink-0">
                    <AlertTriangle className="h-3 w-3" />
                    Alert
                  </span>
                )}
              </div>

              {stu.allergyMedicalAlerts && (
                <p className="text-xs text-amber-900 bg-amber-50 rounded-lg px-2.5 py-1.5 border border-amber-200/70">
                  {stu.allergyMedicalAlerts}
                </p>
              )}

              <div className="flex items-center justify-between text-xs text-sage-700">
                <span>{stu.householdName}</span>
                <span className="font-medium text-sage-800">
                  {stu.progressCounts.mastered} mastered / {total} tracked →
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
