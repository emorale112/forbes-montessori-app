import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Baby,
  BookOpen,
  Cake,
  CheckCircle2,
  CheckSquare,
  ClipboardCheck,
  Download,
  FileSpreadsheet,
  ListTodo,
  PenSquare,
  Pill,
  Plus,
  Sparkles,
  Trash2,
  Users,
} from "lucide-react";
import { formatTime12h, getMedUrgency, localIsoDate } from "./MedicationAlarmBanner.tsx";
import { getProfileTheme, getStudentBirthdayInfo, ordinalAge } from "../studentTheme.ts";
import type {
  BootstrapResponse,
  DailyDashboardResponse,
  MedicationLogStatus,
  MedicationScheduleItem,
  ObservationItem,
  StudentSummary,
} from "../types.ts";

interface ClassroomHubProps {
  bootstrap: BootstrapResponse | null;
  students: StudentSummary[];
  observations: ObservationItem[];
  selectedClassroomId: string;
  selectedClassroomName: string;
  medRefreshTrigger: number;
  onNewObservation: () => void;
  onOpenObservations: () => void;
  onOpenStudent: (studentId: string) => void;
  onDataChanged: () => void;
  onMedicationChanged: () => void;
}

const CARE_CATEGORIES = ["MEAL", "NAP", "DIAPER", "SUPPLIES_NEEDED", "MOOD"] as const;

export function ClassroomHub({
  bootstrap,
  students,
  observations,
  selectedClassroomId,
  selectedClassroomName,
  medRefreshTrigger,
  onNewObservation,
  onOpenObservations,
  onOpenStudent,
  onDataChanged,
  onMedicationChanged,
}: ClassroomHubProps) {
  const [daily, setDaily] = useState<DailyDashboardResponse | null>(null);
  const [hubTab, setHubTab] = useState<"focus" | "care" | "lessons">("focus");
  const [todayMeds, setTodayMeds] = useState<MedicationScheduleItem[]>([]);
  const [loggingMedId, setLoggingMedId] = useState<string | null>(null);
  const [newNnTitle, setNewNnTitle] = useState("");
  const [newNnCategory, setNewNnCategory] = useState("Operations");
  const [showAddNn, setShowAddNn] = useState(false);

  const [newTodoTitle, setNewTodoTitle] = useState("");
  const [newTodoDue, setNewTodoDue] = useState("");

  const [careStudentId, setCareStudentId] = useState("");
  const [careCategory, setCareCategory] = useState<string>("MEAL");
  const [careSummary, setCareSummary] = useState("");
  const [savingCare, setSavingCare] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const loadDaily = useCallback(async () => {
    const qs = selectedClassroomId
      ? `?classroomId=${encodeURIComponent(selectedClassroomId)}`
      : "";
    const medParams = new URLSearchParams({ date: localIsoDate() });
    if (selectedClassroomId) medParams.set("classroomId", selectedClassroomId);

    const [dailyRes, medRes] = await Promise.all([
      fetch(`/api/dashboard/daily${qs}`),
      fetch(`/api/medications/today?${medParams.toString()}`),
    ]);
    if (dailyRes.ok) {
      const data = (await dailyRes.json()) as DailyDashboardResponse;
      setDaily(data);
    }
    if (medRes.ok) {
      const medData = (await medRes.json()) as { medications: MedicationScheduleItem[] };
      setTodayMeds(medData.medications);
    }
  }, [selectedClassroomId]);

  useEffect(() => {
    void loadDaily();
  }, [loadDaily, students.length, observations.length, medRefreshTrigger]);

  async function logMedication(medId: string, status: MedicationLogStatus) {
    setLoggingMedId(medId);
    try {
      const res = await fetch(`/api/medications/${encodeURIComponent(medId)}/log`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date: localIsoDate(), status }),
      });
      if (res.ok) {
        await loadDaily();
        onMedicationChanged();
        flash(status === "GIVEN" ? "Medication marked as given." : `Medication marked ${status.toLowerCase()}.`);
      }
    } finally {
      setLoggingMedId(null);
    }
  }

  useEffect(() => {
    if (!careStudentId && students[0]) {
      setCareStudentId(students[0].id);
    }
  }, [students, careStudentId]);

  function flash(msg: string) {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3000);
  }

  async function toggleNonNegotiable(id: string, nextCompleted: boolean) {
    await fetch(`/api/dashboard/non-negotiables/${encodeURIComponent(id)}/toggle`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ date: daily?.date, completed: nextCompleted }),
    });
    await loadDaily();
  }

  async function handleAddNonNegotiable(e: React.FormEvent) {
    e.preventDefault();
    if (!newNnTitle.trim()) return;
    const res = await fetch("/api/dashboard/non-negotiables", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: newNnTitle.trim(),
        category: newNnCategory,
        classroomId: selectedClassroomId || null,
      }),
    });
    if (res.ok) {
      setNewNnTitle("");
      setShowAddNn(false);
      await loadDaily();
      flash("Added daily non-negotiable.");
    }
  }

  async function deleteNonNegotiable(id: string) {
    await fetch(`/api/dashboard/non-negotiables/${encodeURIComponent(id)}`, { method: "DELETE" });
    await loadDaily();
  }

  async function handleAddTodo(e: React.FormEvent) {
    e.preventDefault();
    if (!newTodoTitle.trim()) return;
    const res = await fetch("/api/dashboard/todos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: newTodoTitle.trim(),
        dueDate: newTodoDue || null,
        classroomId: selectedClassroomId || null,
      }),
    });
    if (res.ok) {
      setNewTodoTitle("");
      setNewTodoDue("");
      await loadDaily();
    }
  }

  async function toggleTodo(id: string, nextCompleted: boolean) {
    await fetch(`/api/dashboard/todos/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ completed: nextCompleted }),
    });
    await loadDaily();
  }

  async function deleteTodo(id: string) {
    await fetch(`/api/dashboard/todos/${encodeURIComponent(id)}`, { method: "DELETE" });
    await loadDaily();
  }

  async function markAttendance(studentId: string, status: string) {
    await fetch("/api/attendance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ studentId, date: daily?.date, status }),
    });
    await loadDaily();
  }

  async function handleLogCare(e: React.FormEvent) {
    e.preventDefault();
    if (!careStudentId || !careSummary.trim()) return;
    setSavingCare(true);
    try {
      const res = await fetch("/api/care-logs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId: careStudentId,
          date: daily?.date,
          category: careCategory,
          summary: careSummary.trim(),
        }),
      });
      if (res.ok) {
        setCareSummary("");
        await loadDaily();
        flash("Care log saved and visible to family!");
      }
    } finally {
      setSavingCare(false);
    }
  }

  async function markPlannedAsPresented(studentId: string, curriculumItemId: string, lessonTitle: string) {
    await fetch(`/api/students/${encodeURIComponent(studentId)}/progress`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ curriculumItemId, status: "PRESENTED" }),
    });
    await loadDaily();
    onDataChanged();
    flash(`Marked "${lessonTitle}" as Presented.`);
  }

  const allergyStudents = students.filter((s) => Boolean(s.allergyMedicalAlerts));
  const nnTotal = daily?.nonNegotiables.length ?? 0;
  const nnDone = (daily?.nonNegotiables ?? []).filter((n) => n.completed).length;
  const nnPct = nnTotal > 0 ? Math.round((nnDone / nnTotal) * 100) : 0;
  const attByStudent = new Map((daily?.attendance ?? []).map((a) => [a.studentId, a.status]));
  const presentCount = (daily?.attendance ?? []).filter(
    (a) => a.status === "PRESENT" || a.status === "LATE" || a.status === "EXTENDED_DAY"
  ).length;

  const todayDisplay = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

  const lessonsAndNudgesCount =
    (daily?.plannedLessons.length ?? 0) +
    (daily?.nudges.staleObservationStudents.length ?? 0) +
    ((daily?.nudges.draftObservationCount ?? 0) > 0 ? 1 : 0);

  return (
    <div className="space-y-5">
      {/* Compact Header Banner */}
      <section className="rounded-2xl bg-[#5D1694] text-white p-4 sm:p-5 border-b-4 border-b-[#EDD015] shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#FDF7CC]">
              {selectedClassroomName} · Today&apos;s Guide Dashboard
            </p>
            <h1 className="mt-0.5 text-xl sm:text-2xl font-semibold tracking-tight">{todayDisplay}</h1>
          </div>
          <button
            type="button"
            onClick={onNewObservation}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#EDD015] px-4 py-2 text-sm font-semibold text-[#26133B] hover:bg-[#EBD859] shrink-0 cursor-pointer"
          >
            <PenSquare className="h-4 w-4" />
            New Observation
          </button>
        </div>

        {/* Summary KPI Strip */}
        <div className="mt-4 grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          <div className="rounded-xl bg-white/12 border border-white/15 px-3 py-2.5">
            <p className="text-[10px] font-medium text-[#FDF7CC]">Non-Negotiables</p>
            <p className="text-lg font-bold leading-snug">
              {nnDone}/{nnTotal}
            </p>
          </div>
          <div className="rounded-xl bg-white/12 border border-white/15 px-3 py-2.5">
            <p className="text-[10px] font-medium text-[#FDF7CC]">Checked In Today</p>
            <p className="text-lg font-bold leading-snug">
              {presentCount}/{students.length}
            </p>
          </div>
          <div className="rounded-xl bg-white/12 border border-white/15 px-3 py-2.5">
            <p className="text-[10px] font-medium text-[#FDF7CC]">Curriculum / TEKS</p>
            <p className="text-lg font-bold leading-snug">
              {bootstrap?.stats.curriculumItems ?? 0} / {bootstrap?.stats.teksStandards ?? 0}
            </p>
          </div>
          <div className="rounded-xl bg-white/12 border border-white/15 px-3 py-2.5">
            <p className="text-[10px] font-medium text-[#FDF7CC]">Allergy Flags</p>
            <p className="text-lg font-bold leading-snug">{allergyStudents.length}</p>
          </div>
        </div>
      </section>

      {/* Calm 3-Tab Switcher */}
      <div
        role="tablist"
        aria-label="Dashboard sections"
        className="grid grid-cols-3 gap-1.5 rounded-2xl bg-white border border-stone-200 p-1.5 shadow-2xs"
      >
        <button
          role="tab"
          type="button"
          aria-selected={hubTab === "focus"}
          onClick={() => setHubTab("focus")}
          className={`rounded-xl px-3 py-2.5 text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
            hubTab === "focus"
              ? "bg-[#5D1694] text-white shadow-xs"
              : "text-sage-800 hover:bg-stone-50"
          }`}
        >
          Today&apos;s Focus
          {todayMeds.filter((m) => !m.log).length > 0 && (
            <span
              className={`ml-1.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                hubTab === "focus" ? "bg-[#EDD015] text-[#26133B]" : "bg-[#5D1694]/10 text-[#481278]"
              }`}
            >
              {todayMeds.filter((m) => !m.log).length}
            </span>
          )}
        </button>
        <button
          role="tab"
          type="button"
          aria-selected={hubTab === "care"}
          onClick={() => setHubTab("care")}
          className={`rounded-xl px-3 py-2.5 text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
            hubTab === "care"
              ? "bg-[#5D1694] text-white shadow-xs"
              : "text-sage-800 hover:bg-stone-50"
          }`}
        >
          Attendance &amp; Care
          <span
            className={`ml-1.5 hidden sm:inline rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
              hubTab === "care" ? "bg-white/20 text-white" : "bg-stone-100 text-sage-700"
            }`}
          >
            {presentCount}/{students.length}
          </span>
        </button>
        <button
          role="tab"
          type="button"
          aria-selected={hubTab === "lessons"}
          onClick={() => setHubTab("lessons")}
          className={`rounded-xl px-3 py-2.5 text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
            hubTab === "lessons"
              ? "bg-[#5D1694] text-white shadow-xs"
              : "text-sage-800 hover:bg-stone-50"
          }`}
        >
          Lessons &amp; Exports
          {lessonsAndNudgesCount > 0 && (
            <span
              className={`ml-1.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                hubTab === "lessons" ? "bg-white/20 text-white" : "bg-stone-100 text-sage-700"
              }`}
            >
              {lessonsAndNudgesCount}
            </span>
          )}
        </button>
      </div>

      {toast && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs font-medium text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {toast}
        </div>
      )}

      {/* TAB 1: TODAY'S FOCUS */}
      {hubTab === "focus" && (
        <div className="space-y-4">
          {/* Today's Scheduled Medications — sleek single line when empty */}
          {todayMeds.length === 0 ? (
            <div className="rounded-xl bg-white border border-stone-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-sage-700/85">
              <span className="inline-flex items-center gap-2">
                <Pill className="h-3.5 w-3.5 text-[#5D1694]" />
                No medications scheduled today.
              </span>
              <span className="text-[11px] text-sage-700/70">
                Add schedules inside any child&apos;s profile under Students
              </span>
            </div>
          ) : (
            <section className="rounded-2xl bg-white border border-stone-200 p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-sage-900 flex items-center gap-2">
                  <Pill className="h-4 w-4 text-[#5D1694]" />
                  Today&apos;s Scheduled Medications ({todayMeds.length})
                </h2>
                <span className="text-[11px] text-sage-700/80">
                  Staff-only · Full-screen alarm triggers when due
                </span>
              </div>
              <div className="space-y-2">
                {todayMeds.map((med) => {
                  const { urgency } = getMedUrgency(med, new Date());
                  const isBusy = loggingMedId === med.id;
                  return (
                    <div
                      key={med.id}
                      className={`rounded-xl border p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${
                        med.log
                          ? "bg-emerald-50/50 border-emerald-200"
                          : urgency === "OVERDUE"
                          ? "bg-red-50 border-red-300"
                          : urgency === "DUE_NOW"
                          ? "bg-amber-50 border-amber-300"
                          : urgency === "UPCOMING"
                          ? "bg-[#FDF7CC]/70 border-[#EDD015]"
                          : "bg-stone-50/70 border-stone-200"
                      }`}
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-md bg-white border border-stone-200 px-2 py-0.5 text-xs font-bold text-[#481278]">
                            {formatTime12h(med.scheduledTime)}
                          </span>
                          <button
                            type="button"
                            onClick={() => onOpenStudent(med.studentId)}
                            className="text-sm font-semibold text-sage-900 hover:underline cursor-pointer"
                          >
                            {med.studentName}
                          </button>
                          <span className="text-xs text-sage-700/80">
                            {med.medicationName} · {med.dosage}
                          </span>
                        </div>
                        {med.instructions && (
                          <p className="text-[11px] text-sage-700">{med.instructions}</p>
                        )}
                        {med.log && (
                          <p className="text-[11px] font-medium text-emerald-800">
                            {med.log.status} by {med.log.administeredByName} at{" "}
                            {new Date(med.log.administeredAt).toLocaleTimeString("en-US", {
                              hour: "numeric",
                              minute: "2-digit",
                            })}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {med.log ? (
                          <span
                            className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
                              med.log.status === "GIVEN"
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-stone-200 text-sage-800"
                            }`}
                          >
                            {med.log.status}
                          </span>
                        ) : (
                          <>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void logMedication(med.id, "GIVEN")}
                              className="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                            >
                              {isBusy ? "Saving..." : "Mark Given"}
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void logMedication(med.id, "ABSENT")}
                              className="rounded-xl border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-medium text-sage-700 hover:bg-stone-100 cursor-pointer"
                            >
                              Absent
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Non-Negotiables + Guide To-Dos */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="rounded-2xl bg-white border border-stone-200 p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-sage-900 flex items-center gap-2">
                <ClipboardCheck className="h-4 w-4 text-sage-800" />
                Daily Non-Negotiables
              </h2>
              <p className="text-[11px] text-sage-700/80">Auto-resets every morning · Tracks who completed each item</p>
            </div>
            <button
              type="button"
              onClick={() => setShowAddNn((prev) => !prev)}
              className="rounded-lg bg-sage-100 px-2.5 py-1 text-[11px] font-semibold text-sage-800 hover:bg-sage-800 hover:text-white cursor-pointer"
            >
              {showAddNn ? "Close" : "+ Add"}
            </button>
          </div>

          <div className="h-2 rounded-full bg-stone-100 overflow-hidden">
            <div className="h-full bg-[#5D1694] transition-all" style={{ width: `${nnPct}%` }} />
          </div>

          {showAddNn && (
            <form onSubmit={(e) => void handleAddNonNegotiable(e)} className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                required
                value={newNnTitle}
                onChange={(e) => setNewNnTitle(e.target.value)}
                placeholder="e.g., Check outdoor playground gate"
                className="flex-1 rounded-xl bg-stone-50 border border-stone-200 px-3 py-1.5 text-xs"
              />
              <select
                value={newNnCategory}
                onChange={(e) => setNewNnCategory(e.target.value)}
                className="rounded-xl bg-stone-50 border border-stone-200 px-2 py-1.5 text-xs"
              >
                <option>Safety</option>
                <option>Compliance</option>
                <option>Pedagogy</option>
                <option>Daily Care</option>
                <option>Families</option>
                <option>Operations</option>
              </select>
              <button
                type="submit"
                className="rounded-xl bg-sage-800 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
              >
                Save
              </button>
            </form>
          )}

          <div className="space-y-2">
            {(daily?.nonNegotiables ?? []).map((item) => (
              <div
                key={item.id}
                className={`rounded-xl border p-3 flex items-start justify-between gap-2 transition-colors ${
                  item.completed ? "bg-emerald-50/70 border-emerald-200" : "bg-stone-50/60 border-stone-200"
                }`}
              >
                <label className="flex items-start gap-2.5 flex-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={item.completed}
                    onChange={(e) => void toggleNonNegotiable(item.id, e.target.checked)}
                    className="mt-0.5 rounded border-stone-300 text-sage-800"
                  />
                  <div className="min-w-0">
                    <p
                      className={`text-xs font-medium ${
                        item.completed ? "line-through text-emerald-900/80" : "text-sage-900"
                      }`}
                    >
                      {item.title}
                    </p>
                    <p className="text-[10px] text-sage-700/75 mt-0.5">
                      {item.category}
                      {item.completed && item.completedByName
                        ? ` · Done by ${item.completedByName}`
                        : ""}
                    </p>
                  </div>
                </label>
                <button
                  type="button"
                  onClick={() => void deleteNonNegotiable(item.id)}
                  aria-label="Remove non-negotiable"
                  className="text-stone-400 hover:text-red-600 p-0.5 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Guide To-Do List */}
        <section className="rounded-2xl bg-white border border-stone-200 p-5 space-y-3.5">
          <div>
            <h2 className="text-sm font-semibold text-sage-900 flex items-center gap-2">
              <ListTodo className="h-4 w-4 text-sage-800" />
              Guide To-Do List
            </h2>
            <p className="text-[11px] text-sage-700/80">Quick shelf prep, material repairs, and classroom follow-ups</p>
          </div>

          <form onSubmit={(e) => void handleAddTodo(e)} className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              required
              value={newTodoTitle}
              onChange={(e) => setNewTodoTitle(e.target.value)}
              placeholder="Add classroom task..."
              className="flex-1 rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-xs"
            />
            <input
              type="date"
              value={newTodoDue}
              onChange={(e) => setNewTodoDue(e.target.value)}
              className="rounded-xl bg-stone-50 border border-stone-200 px-2.5 py-2 text-xs"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1 rounded-xl bg-sage-800 px-3 py-2 text-xs font-semibold text-white hover:bg-sage-700 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Add
            </button>
          </form>

          {(daily?.todos ?? []).length === 0 ? (
            <p className="text-xs text-sage-700/70 py-4 text-center">
              All clear! Add a classroom reminder above anytime.
            </p>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {(daily?.todos ?? []).map((todo) => (
                <div
                  key={todo.id}
                  className="rounded-xl bg-stone-50 border border-stone-200 px-3 py-2.5 flex items-center justify-between gap-2"
                >
                  <label className="flex items-center gap-2.5 flex-1 min-w-0 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={todo.completed}
                      onChange={(e) => void toggleTodo(todo.id, e.target.checked)}
                      className="rounded border-stone-300 text-sage-800"
                    />
                    <span
                      className={`text-xs truncate ${
                        todo.completed ? "line-through text-sage-700/60" : "text-sage-900 font-medium"
                      }`}
                    >
                      {todo.title}
                    </span>
                    {todo.dueDate && (
                      <span className="text-[10px] rounded-full bg-white border border-stone-200 px-2 py-0.5 text-sage-700 shrink-0">
                        Due {todo.dueDate}
                      </span>
                    )}
                  </label>
                  <button
                    type="button"
                    onClick={() => void deleteTodo(todo.id)}
                    aria-label="Delete task"
                    className="text-stone-400 hover:text-red-600 p-0.5 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
          </div>

          {/* Upcoming Birthdays — Montessori Walk Around the Sun (only shown when within 7 days) */}
          {(() => {
            const upcomingBirthdays = students
              .map((stu) => ({ stu, bday: getStudentBirthdayInfo(stu.dateOfBirth) }))
              .filter(
                (entry): entry is { stu: StudentSummary; bday: NonNullable<ReturnType<typeof getStudentBirthdayInfo>> } =>
                  entry.bday !== null
              )
              .sort((a, b) => a.bday.daysUntil - b.bday.daysUntil);

            if (upcomingBirthdays.length === 0) return null;
            return (
              <section className="rounded-2xl bg-[#F8F4FC] border border-[#5D1694]/25 p-4 space-y-2.5">
                <div className="flex items-center gap-2">
                  <Cake className="h-4 w-4 text-[#5D1694]" />
                  <h2 className="text-sm font-semibold text-[#26133B]">
                    Upcoming Birthdays — Walk Around the Sun ({upcomingBirthdays.length})
                  </h2>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {upcomingBirthdays.map(({ stu, bday }) => {
                    const theme = getProfileTheme(stu.customFields.profile_theme);
                    return (
                      <button
                        key={stu.id}
                        type="button"
                        onClick={() => onOpenStudent(stu.id)}
                        className="w-full text-left rounded-xl bg-white border border-[#5D1694]/15 p-3 flex items-center justify-between gap-2.5 hover:bg-[#FDF7CC]/40 transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {stu.avatarUrl ? (
                            <img
                              src={stu.avatarUrl}
                              alt={`${stu.preferredName} portrait`}
                              className={`h-9 w-9 rounded-full object-cover shrink-0 ${theme.ringClass}`}
                            />
                          ) : (
                            <div
                              className={`h-9 w-9 rounded-full ${theme.avatarBgClass} ${theme.avatarTextClass} font-semibold text-xs flex items-center justify-center shrink-0`}
                            >
                              {stu.firstName[0]}
                              {stu.lastName[0]}
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-sage-900 truncate">
                              {stu.preferredName} {stu.lastName} · Turning {ordinalAge(bday.turningAge)}
                            </p>
                            <p className="text-[11px] text-sage-700/80 truncate">
                              {stu.classroomName}
                              {stu.customFields.birthday_notes
                                ? ` · ${stu.customFields.birthday_notes}`
                                : ""}
                            </p>
                          </div>
                        </div>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold shrink-0 ${
                            bday.isToday
                              ? "bg-[#EDD015] text-[#26133B]"
                              : "bg-[#F8F4FC] text-[#481278]"
                          }`}
                        >
                          {bday.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })()}

          {/* Allergy & Medical Watch (only shown when flags exist) */}
          {allergyStudents.length > 0 && (
            <section className="rounded-2xl bg-amber-50/70 border border-amber-200 p-4 space-y-2.5">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-600" />
                <h2 className="text-sm font-semibold text-amber-950">
                  Allergy &amp; Medical Watch ({allergyStudents.length})
                </h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {allergyStudents.map((stu) => (
                  <button
                    key={stu.id}
                    type="button"
                    onClick={() => onOpenStudent(stu.id)}
                    className="w-full text-left rounded-xl bg-white border border-amber-200/80 p-3 flex items-center justify-between gap-2 hover:bg-amber-50 transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-amber-950">
                        {stu.preferredName} {stu.lastName}
                        <span className="ml-1.5 font-normal text-amber-800/80">
                          · {stu.classroomName}
                        </span>
                      </p>
                      <p className="text-[11px] text-amber-900 truncate mt-0.5">
                        {stu.allergyMedicalAlerts}
                      </p>
                    </div>
                    <span className="text-xs font-medium text-amber-900 shrink-0">→</span>
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* TAB 2: ATTENDANCE & CARE */}
      {hubTab === "care" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="rounded-2xl bg-white border border-stone-200 p-5 space-y-3">
          <h2 className="text-sm font-semibold text-sage-900 flex items-center gap-2">
            <Users className="h-4 w-4 text-sage-800" />
            Quick Daily Attendance
          </h2>
          {students.length === 0 ? (
            <p className="text-xs text-sage-700/75">Add students under the Students tab to take attendance.</p>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {students.map((stu) => {
                const status = attByStudent.get(stu.id);
                return (
                  <div
                    key={stu.id}
                    className="rounded-xl bg-stone-50 border border-stone-200 p-2.5 flex flex-wrap items-center justify-between gap-2"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenStudent(stu.id)}
                      className="text-xs font-semibold text-sage-900 hover:text-sage-800 hover:underline cursor-pointer"
                    >
                      {stu.preferredName} {stu.lastName}
                    </button>
                    <div className="flex gap-1">
                      {(["PRESENT", "EXTENDED_DAY", "ABSENT"] as const).map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => void markAttendance(stu.id, opt)}
                          className={`rounded-lg px-2 py-1 text-[10px] font-semibold border transition-colors cursor-pointer ${
                            status === opt
                              ? opt === "ABSENT"
                                ? "bg-red-100 text-red-800 border-red-200"
                                : opt === "EXTENDED_DAY"
                                ? "bg-[#5D1694] text-white border-[#5D1694]"
                                : "bg-emerald-100 text-emerald-800 border-emerald-200"
                              : "bg-white text-sage-700/75 border-stone-200 hover:bg-stone-100"
                          }`}
                        >
                          {opt === "EXTENDED_DAY" ? "Ext. Day" : opt === "PRESENT" ? "Present" : "Absent"}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="rounded-2xl bg-white border border-stone-200 p-5 space-y-3">
          <h2 className="text-sm font-semibold text-sage-900 flex items-center gap-2">
            <Baby className="h-4 w-4 text-sage-800" />
            Infant / Toddler Daily Care Log
          </h2>
          <form onSubmit={(e) => void handleLogCare(e)} className="space-y-2.5">
            <div className="grid grid-cols-2 gap-2">
              <select
                value={careStudentId}
                onChange={(e) => setCareStudentId(e.target.value)}
                className="rounded-xl bg-stone-50 border border-stone-200 px-2.5 py-2 text-xs"
              >
                <option value="">Select child...</option>
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.preferredName} {s.lastName}
                  </option>
                ))}
              </select>
              <select
                value={careCategory}
                onChange={(e) => setCareCategory(e.target.value)}
                className="rounded-xl bg-stone-50 border border-stone-200 px-2.5 py-2 text-xs"
              >
                {CARE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat.replace("_", " ")}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                required
                value={careSummary}
                onChange={(e) => setCareSummary(e.target.value)}
                placeholder="e.g., Ate all lunch pasta & berries, nap 12:30–2:15 PM"
                className="flex-1 rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-xs"
              />
              <button
                type="submit"
                disabled={savingCare || !careStudentId}
                className="rounded-xl bg-sage-800 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sage-700 disabled:opacity-50 cursor-pointer"
              >
                Log
              </button>
            </div>
          </form>

          {(daily?.careLogs ?? []).length > 0 && (
            <div className="space-y-1.5 max-h-36 overflow-y-auto pt-1">
              {(daily?.careLogs ?? []).map((log) => (
                <div
                  key={log.id}
                  className="rounded-lg bg-sage-100/50 border border-stone-200 px-3 py-1.5 text-xs flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <span className="font-semibold text-sage-900">{log.studentName}: </span>
                    <span className="text-sage-800">{log.summary}</span>
                  </div>
                  <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-sage-700 shrink-0">
                    {log.category.replace("_", " ")}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
        </div>
      )}

      {/* TAB 3: LESSONS & EXPORTS */}
      {hubTab === "lessons" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="rounded-2xl bg-white border border-stone-200 p-5 space-y-3">
          <h2 className="text-sm font-semibold text-sage-900 flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-sage-800" />
            Ready to Present (Planned Lessons)
          </h2>
          {(daily?.plannedLessons ?? []).length === 0 ? (
            <p className="text-xs text-sage-700/75">
              Mark any lesson as <strong>Planned</strong> on a student&apos;s profile and it will appear right here for today&apos;s work cycle.
            </p>
          ) : (
            <div className="space-y-2">
              {(daily?.plannedLessons ?? []).map((pl) => (
                <div
                  key={`${pl.studentId}-${pl.curriculumItemId}`}
                  className="rounded-xl bg-stone-50 border border-stone-200 p-3 flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-xs font-semibold text-sage-900">{pl.lessonTitle}</p>
                    <p className="text-[11px] text-sage-700/80">
                      {pl.studentName} · {pl.area}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      void markPlannedAsPresented(pl.studentId, pl.curriculumItemId, pl.lessonTitle)
                    }
                    className="rounded-lg bg-sage-800 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-sage-700 shrink-0 cursor-pointer"
                  >
                    Mark Presented
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-2xl bg-white border border-stone-200 p-5 space-y-3">
          <h2 className="text-sm font-semibold text-sage-900 flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#5D1694]" />
            Follow-the-Child Nudges
          </h2>
          {(daily?.nudges.draftObservationCount ?? 0) > 0 && (
            <button
              type="button"
              onClick={onOpenObservations}
              className="w-full text-left rounded-xl bg-sky-50 border border-sky-200 px-3 py-2.5 text-xs text-sky-900 font-medium cursor-pointer"
            >
              {daily?.nudges.draftObservationCount} draft observation(s) waiting for Lead review →
            </button>
          )}
          {(daily?.nudges.staleObservationStudents ?? []).length === 0 ? (
            <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2.5 flex items-center gap-2">
              <CheckSquare className="h-4 w-4 shrink-0" />
              Every student has a recent observation logged within the last 7 days!
            </p>
          ) : (
            <div className="space-y-2">
              {(daily?.nudges.staleObservationStudents ?? []).map((stu) => (
                <button
                  key={stu.id}
                  type="button"
                  onClick={() => onOpenStudent(stu.id)}
                  className="w-full text-left rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-xs flex items-center justify-between hover:border-sage-800/40 cursor-pointer"
                >
                  <span className="font-medium text-sage-900">
                    {stu.firstName} {stu.lastName}
                  </span>
                  <span className="text-sage-700">
                    {stu.daysSinceLast === null
                      ? "No observation yet"
                      : `${stu.daysSinceLast} days since last note`}
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>
          </div>

          <section className="rounded-2xl bg-[#FDF7CC] border border-[#E0C304]/45 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-[#481278] font-semibold text-sm">
                <FileSpreadsheet className="h-4 w-4 text-[#5D1694]" />
                One-Click CSV Exports
              </div>
              <p className="mt-1 text-xs text-sage-900/75 leading-relaxed">
                Download clean spreadsheets ready for Excel or Google Sheets anytime.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 shrink-0">
              <a
                href="/api/export/students.csv"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-white border border-terracotta-500/30 px-3.5 py-2 text-xs font-semibold text-sage-900 hover:bg-stone-50 transition-colors"
              >
                <Download className="h-3.5 w-3.5" />
                Students CSV
              </a>
              <a
                href="/api/export/progress.csv"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-sage-800 px-3.5 py-2 text-xs font-semibold text-stone-50 hover:bg-sage-700 transition-colors"
              >
                <Download className="h-3.5 w-3.5" />
                Progress &amp; TEKS CSV
              </a>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
