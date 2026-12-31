import {
  AlertTriangle,
  BookOpen,
  Camera,
  Download,
  FileSpreadsheet,
  Sparkles,
  Users,
} from "lucide-react";
import type { BootstrapResponse, ObservationItem, StudentSummary } from "../types.ts";

interface ClassroomHubProps {
  bootstrap: BootstrapResponse | null;
  students: StudentSummary[];
  observations: ObservationItem[];
  selectedClassroomName: string;
  onQuickCapture: () => void;
  onOpenStudent: (studentId: string) => void;
}

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function ClassroomHub({
  bootstrap,
  students,
  observations,
  selectedClassroomName,
  onQuickCapture,
  onOpenStudent,
}: ClassroomHubProps) {
  const allergyStudents = students.filter((s) => Boolean(s.allergyMedicalAlerts));

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="rounded-2xl bg-white border border-stone-200 p-5 sm:p-7 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-sage-700">
              Classroom Hub · {selectedClassroomName}
            </p>
            <h1 className="mt-1 text-2xl sm:text-3xl font-semibold text-sage-900 tracking-tight">
              Good morning, Guides
            </h1>
            <p className="mt-1 text-sm text-sage-900/75">
              One calm workspace for student breakdowns, multi-space observations, AMI/NAMC lessons, and TEKS progress.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onQuickCapture}
              className="inline-flex items-center gap-2 rounded-xl bg-sage-800 px-4 py-2.5 text-sm font-medium text-stone-50 shadow-xs hover:bg-sage-700 transition-colors cursor-pointer"
            >
              <Camera className="h-4 w-4" />
              New Observation
            </button>
          </div>
        </div>

        {/* Stat Tiles */}
        <div className="mt-6 grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-xl bg-stone-50 border border-stone-200 p-4">
            <div className="flex items-center justify-between text-sage-700/80">
              <span className="text-xs font-medium">Students</span>
              <Users className="h-4 w-4" />
            </div>
            <p className="mt-2 text-2xl font-semibold text-sage-900">{students.length}</p>
            <p className="text-[11px] text-sage-700/70 mt-0.5">
              {allergyStudents.length} medical/allergy flag{allergyStudents.length === 1 ? "" : "s"}
            </p>
          </div>

          <div className="rounded-xl bg-stone-50 border border-stone-200 p-4">
            <div className="flex items-center justify-between text-sage-700/80">
              <span className="text-xs font-medium">Observations</span>
              <Camera className="h-4 w-4" />
            </div>
            <p className="mt-2 text-2xl font-semibold text-sage-900">{observations.length}</p>
            <p className="text-[11px] text-sage-700/70 mt-0.5">Standalone &amp; lesson-linked</p>
          </div>

          <div className="rounded-xl bg-stone-50 border border-stone-200 p-4">
            <div className="flex items-center justify-between text-sage-700/80">
              <span className="text-xs font-medium">Curriculum Library</span>
              <BookOpen className="h-4 w-4" />
            </div>
            <p className="mt-2 text-2xl font-semibold text-sage-900">
              {bootstrap?.stats.curriculumItems ?? "—"}
            </p>
            <p className="text-[11px] text-sage-700/70 mt-0.5">AMI + NAMC + Forbes Shared</p>
          </div>

          <div className="rounded-xl bg-stone-50 border border-stone-200 p-4">
            <div className="flex items-center justify-between text-sage-700/80">
              <span className="text-xs font-medium">TEKS Standards</span>
              <Sparkles className="h-4 w-4" />
            </div>
            <p className="mt-2 text-2xl font-semibold text-sage-900">
              {bootstrap?.stats.teksStandards ?? "—"}
            </p>
            <p className="text-[11px] text-sage-700/70 mt-0.5">Mapped in background</p>
          </div>
        </div>
      </section>

      {/* Allergy Watch + Exports */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <section className="lg:col-span-2 rounded-2xl bg-white border border-stone-200 p-5">
          <div className="flex items-center gap-2 mb-3">
            <AlertTriangle className="h-4 w-4 text-amber-600" />
            <h2 className="text-sm font-semibold text-sage-900">
              Allergy &amp; Medical Watch ({allergyStudents.length})
            </h2>
          </div>
          {allergyStudents.length === 0 ? (
            <p className="text-sm text-sage-700/70">No allergy or medical alerts flagged in this view.</p>
          ) : (
            <div className="space-y-2">
              {allergyStudents.map((stu) => (
                <button
                  key={stu.id}
                  type="button"
                  onClick={() => onOpenStudent(stu.id)}
                  className="w-full text-left rounded-xl bg-amber-50 border border-amber-200/80 p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 hover:bg-amber-100/70 transition-colors cursor-pointer"
                >
                  <div>
                    <p className="text-sm font-semibold text-amber-950">
                      {stu.preferredName} {stu.lastName}
                      <span className="ml-2 text-xs font-normal text-amber-800/80">
                        {stu.classroomName}
                      </span>
                    </p>
                    <p className="text-xs text-amber-900 mt-0.5">{stu.allergyMedicalAlerts}</p>
                  </div>
                  <span className="text-xs font-medium text-amber-900 shrink-0">Open profile →</span>
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-2xl bg-[#FDF7CC] border border-[#E0C304]/45 p-5 flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-[#481278] font-semibold text-sm">
              <FileSpreadsheet className="h-4 w-4 text-[#5D1694]" />
              One-Click Exports
            </div>
            <p className="mt-1.5 text-xs text-sage-900/75 leading-relaxed">
              Export clean CSV spreadsheets ready for Excel or Google Sheets anytime. Demo data is active until your Cordelia &amp; MRX CSVs are placed in <code className="px-1 py-0.5 rounded bg-white/70 font-mono">imports/</code>.
            </p>
          </div>
          <div className="space-y-2">
            <a
              href="/api/export/students.csv"
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-white border border-terracotta-500/30 px-3 py-2 text-xs font-semibold text-sage-900 hover:bg-stone-50 transition-colors"
            >
              <Download className="h-3.5 w-3.5" />
              Export Students CSV
            </a>
            <a
              href="/api/export/progress.csv"
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-sage-800 px-3 py-2 text-xs font-semibold text-stone-50 hover:bg-sage-700 transition-colors"
            >
              <Download className="h-3.5 w-3.5" />
              Export Progress &amp; TEKS CSV
            </a>
          </div>
        </section>
      </div>

      {/* Recent Classroom Feed */}
      <section className="rounded-2xl bg-white border border-stone-200 p-5">
        <h2 className="text-sm font-semibold text-sage-900 mb-3">Recent Classroom Observations</h2>
        {observations.length === 0 ? (
          <p className="text-sm text-sage-700/70">No observations recorded yet for this classroom.</p>
        ) : (
          <div className="divide-y divide-stone-100">
            {observations.slice(0, 4).map((obs) => (
              <div key={obs.id} className="py-3 first:pt-0 last:pb-0 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(obs.students ?? []).map((stu) => (
                      <button
                        key={stu.id}
                        type="button"
                        onClick={() => onOpenStudent(stu.id)}
                        className="rounded-full bg-sage-100 text-sage-800 px-2.5 py-0.5 font-medium hover:bg-sage-800 hover:text-stone-50 transition-colors cursor-pointer"
                      >
                        {stu.preferredName}
                      </button>
                    ))}
                    {obs.lesson ? (
                      <span className="rounded-full bg-stone-100 text-sage-700 px-2 py-0.5">
                        Lesson: {obs.lesson.title}
                      </span>
                    ) : (
                      <span className="rounded-full bg-terracotta-100 text-terracotta-500 px-2 py-0.5 font-medium">
                        Standalone Observation
                      </span>
                    )}
                  </div>
                  <span className="text-sage-700/70">{formatDate(obs.observedAt)}</span>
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
    </div>
  );
}
