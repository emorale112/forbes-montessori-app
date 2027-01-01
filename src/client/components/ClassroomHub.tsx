import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Baby,
  BookOpen,
  Cake,
  Check,
  CheckCircle2,
  CheckSquare,
  ClipboardCheck,
  Download,
  FileSpreadsheet,
  ListTodo,
  Pencil,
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
  uiTheme?: "editorial" | "classic";
  userFullName?: string;
  isAdmin?: boolean;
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
  uiTheme = "editorial",
  userFullName = "Guide",
  isAdmin = false,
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
  const [manageNnMode, setManageNnMode] = useState(false);
  const [editingNnId, setEditingNnId] = useState<string | null>(null);
  const [editNnTitle, setEditNnTitle] = useState("");
  const [editNnCategory, setEditNnCategory] = useState("Operations");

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

  async function handleUpdateNonNegotiable(e: React.FormEvent, id: string) {
    e.preventDefault();
    if (!editNnTitle.trim()) return;
    const res = await fetch(`/api/dashboard/non-negotiables/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: editNnTitle.trim(),
        category: editNnCategory,
      }),
    });
    if (res.ok) {
      setEditingNnId(null);
      await loadDaily();
      flash("Updated daily non-negotiable.");
    }
  }

  async function deleteNonNegotiable(id: string) {
    await fetch(`/api/dashboard/non-negotiables/${encodeURIComponent(id)}`, { method: "DELETE" });
    if (editingNnId === id) setEditingNnId(null);
    await loadDaily();
    flash("Removed daily non-negotiable.");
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

  const isEditorial = uiTheme === "editorial";
  const firstName = userFullName.trim().split(/\s+/)[0] || "Guide";
  const avatarInitials = userFullName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("") || "FA";
  const currentHour = new Date().getHours();
  const greetingText =
    currentHour < 12 ? "Good morning" : currentHour < 17 ? "Good afternoon" : "Good evening";
  const weekdayUpper = new Date()
    .toLocaleDateString("en-US", { weekday: "long" })
    .toUpperCase();
  const fullDateLabel = new Date().toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  // 7-day observation bar chart (Mon -> Sun) for Editorial Studio hero card
  const nowDate = new Date();
  const dayLabels = ["M", "T", "W", "T", "F", "S", "S"];
  const todayMonIdx = (nowDate.getDay() + 6) % 7;
  const startOfWeek = new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate() - todayMonIdx);
  const weeklyCounts = [0, 0, 0, 0, 0, 0, 0];
  let weeklyTotal = 0;
  for (const obs of observations) {
    const d = new Date(obs.observedAt);
    if (Number.isNaN(d.getTime())) continue;
    const diff = Math.floor(
      (new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() - startOfWeek.getTime()) /
        (1000 * 60 * 60 * 24)
    );
    if (diff >= 0 && diff < 7) {
      weeklyCounts[diff] += 1;
      weeklyTotal += 1;
    }
  }
  const maxWeeklyBar = Math.max(1, ...weeklyCounts);

  // Classroom mastery breakdown for Editorial Studio horizontal bars
  const progressTotals = students.reduce(
    (acc, s) => {
      acc.mastered += s.progressCounts.mastered;
      acc.practiced += s.progressCounts.practiced;
      acc.presented += s.progressCounts.presented;
      acc.planned += s.progressCounts.planned;
      return acc;
    },
    { mastered: 0, practiced: 0, presented: 0, planned: 0 }
  );
  const maxProgressBar = Math.max(
    1,
    progressTotals.mastered,
    progressTotals.practiced,
    progressTotals.presented,
    progressTotals.planned
  );

  const editorialBirthdays = students
    .map((stu) => ({ stu, bday: getStudentBirthdayInfo(stu.dateOfBirth) }))
    .filter(
      (entry): entry is { stu: StudentSummary; bday: NonNullable<ReturnType<typeof getStudentBirthdayInfo>> } =>
        entry.bday !== null
    )
    .sort((a, b) => a.bday.daysUntil - b.bday.daysUntil);

  const activeClassroomObj = selectedClassroomId
    ? bootstrap?.classrooms.find((c) => c.id === selectedClassroomId) ?? null
    : null;
  const ratioTarget = activeClassroomObj?.ratioTarget ?? null;
  const adultsNeeded = ratioTarget ? Math.max(1, Math.ceil(presentCount / ratioTarget)) : 0;
  const withinSingleAdult = ratioTarget ? presentCount <= ratioTarget : true;

  return (
    <div className="space-y-5">
      {isEditorial ? (
        /* Editorial Studio Greeting Header (Dribbble-inspired) */
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 pb-1">
          <div>
            <h1 className="font-editorial text-3xl sm:text-4xl font-bold text-[#111827] leading-tight">
              {greetingText}, {firstName}.
            </h1>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <p className="text-sm text-[#6B7280]">
                Here&apos;s what matters today in {selectedClassroomName}.
              </p>
              {ratioTarget ? (
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                    withinSingleAdult
                      ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                      : "bg-amber-50 text-amber-900 border-amber-200"
                  }`}
                >
                  Present: {presentCount} · Target 1:{ratioTarget}{" "}
                  {withinSingleAdult ? "✓" : `(${adultsNeeded} adults)`}
                </span>
              ) : (
                <span
                  title="Select a single classroom in the sidebar to see its 1:ratio target"
                  className="inline-flex items-center gap-1 rounded-full border border-[#EAECEF] bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#374151]"
                >
                  Present: {presentCount}/{students.length}
                  {!selectedClassroomId && (bootstrap?.classrooms.length ?? 0) > 0
                    ? ` across ${bootstrap!.classrooms.length} rooms`
                    : ""}
                </span>
              )}
            </div>
          </div>
          <div className="flex items-center gap-3 self-start sm:self-auto">
            <div className="text-right leading-tight hidden sm:block">
              <p className="text-[10px] font-semibold uppercase tracking-widest text-[#6B7280]">
                {weekdayUpper}
              </p>
              <p className="text-sm font-medium text-[#111827]">{fullDateLabel}</p>
            </div>
            <div className="h-10 w-10 rounded-full bg-[#6D28D9] text-white text-xs font-semibold flex items-center justify-center shadow-xs shrink-0">
              {avatarInitials}
            </div>
            <button
              type="button"
              onClick={onNewObservation}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#EDD015] px-3.5 py-2 text-xs font-semibold text-[#26133B] hover:bg-[#EBD859] shrink-0 cursor-pointer"
            >
              <PenSquare className="h-3.5 w-3.5" />
              New Observation
            </button>
          </div>
        </div>
      ) : (
      /* Compact Header Banner (Classic Mode) */
      <section className="rounded-2xl bg-[#5D1694] text-white p-4 sm:p-5 border-b-4 border-b-[#EDD015] shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#FDF7CC]">
                {selectedClassroomName} · Today&apos;s Guide Dashboard
              </p>
              {ratioTarget ? (
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                    withinSingleAdult
                      ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                      : "bg-amber-50 text-amber-900 border-amber-200"
                  }`}
                >
                  Present: {presentCount} · Target 1:{ratioTarget}{" "}
                  {withinSingleAdult ? "✓" : `(${adultsNeeded} adults)`}
                </span>
              ) : (
                <span
                  title="Select a single classroom to see its 1:ratio target"
                  className="inline-flex items-center gap-1 rounded-full border border-white/25 bg-white/15 px-2 py-0.5 text-[10px] font-semibold text-white"
                >
                  Present: {presentCount}/{students.length}
                  {!selectedClassroomId && (bootstrap?.classrooms.length ?? 0) > 0
                    ? ` across ${bootstrap!.classrooms.length} rooms`
                    : ""}
                </span>
              )}
            </div>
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
      )}

      {/* Calm 3-Tab Switcher */}
      <div
        role="tablist"
        aria-label="Dashboard sections"
        className={
          isEditorial
            ? "inline-flex gap-1 border-b border-[#EAECEF] w-full"
            : "grid grid-cols-3 gap-1.5 rounded-2xl bg-white border border-stone-200 p-1.5 shadow-2xs"
        }
      >
        <button
          role="tab"
          type="button"
          aria-selected={hubTab === "focus"}
          onClick={() => setHubTab("focus")}
          className={
            isEditorial
              ? `px-3.5 py-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
                  hubTab === "focus"
                    ? "border-[#6D28D9] text-[#111827]"
                    : "border-transparent text-[#6B7280] hover:text-[#111827]"
                }`
              : `rounded-xl px-3 py-2.5 text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                  hubTab === "focus"
                    ? "bg-[#5D1694] text-white shadow-xs"
                    : "text-sage-800 hover:bg-stone-50"
                }`
          }
        >
          {isEditorial ? "Daily Overview" : "Today's Focus"}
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
          className={
            isEditorial
              ? `px-3.5 py-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
                  hubTab === "care"
                    ? "border-[#6D28D9] text-[#111827]"
                    : "border-transparent text-[#6B7280] hover:text-[#111827]"
                }`
              : `rounded-xl px-3 py-2.5 text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                  hubTab === "care"
                    ? "bg-[#5D1694] text-white shadow-xs"
                    : "text-sage-800 hover:bg-stone-50"
                }`
          }
        >
          Attendance &amp; Care
          <span
            className={`ml-1.5 hidden sm:inline rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
              hubTab === "care" && !isEditorial ? "bg-white/20 text-white" : "bg-stone-100 text-sage-700"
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
          className={
            isEditorial
              ? `px-3.5 py-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
                  hubTab === "lessons"
                    ? "border-[#6D28D9] text-[#111827]"
                    : "border-transparent text-[#6B7280] hover:text-[#111827]"
                }`
              : `rounded-xl px-3 py-2.5 text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                  hubTab === "lessons"
                    ? "bg-[#5D1694] text-white shadow-xs"
                    : "text-sage-800 hover:bg-stone-50"
                }`
          }
        >
          Lessons &amp; Exports
          {lessonsAndNudgesCount > 0 && (
            <span
              className={`ml-1.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                hubTab === "lessons" && !isEditorial ? "bg-white/20 text-white" : "bg-stone-100 text-sage-700"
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

      {/* TAB 1: EDITORIAL STUDIO 3-COLUMN DAILY OVERVIEW */}
      {hubTab === "focus" && isEditorial && (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
          {/* LEFT COLUMN: Vertical Schedule Timeline + Priorities */}
          <div className="md:col-span-12 md:order-3 md:grid md:grid-cols-2 md:gap-5 md:space-y-0 lg:col-span-3 lg:order-1 lg:block space-y-6 lg:space-y-6">
            {/* Today's Schedule Timeline */}
            <div className="space-y-3">
              <p className="text-[11px] font-semibold uppercase tracking-widest text-[#6B7280]">
                Today&apos;s Schedule
              </p>
              <div className="relative pl-5 space-y-4">
                <div className="absolute left-[5px] top-1.5 bottom-1.5 w-px bg-[#EAECEF]" />
                {[
                  { time: "08:30", title: "Morning Work Cycle", sub: selectedClassroomName, dot: "bg-[#2563EB]" },
                  ...todayMeds.map((med) => ({
                    time: med.scheduledTime,
                    title: `${med.studentName} · ${med.medicationName}`,
                    sub: med.log ? `Logged (${med.log.status})` : `${med.dosage} · Tap to log`,
                    dot: med.log ? "bg-emerald-500" : "bg-[#D97706]",
                    med,
                  })),
                  { time: "12:00", title: "Lunch & Rest", sub: "Transition", dot: "bg-[#D1D5DB]" },
                  { time: "14:00", title: "Afternoon Cycle", sub: "Observations & Dismissal", dot: "bg-[#7C3AED]" },
                ].map((slot, i) => (
                  <div key={`${slot.time}-${i}`} className="relative">
                    <span className={`absolute -left-5 top-1.5 h-2.5 w-2.5 rounded-full ring-4 ring-[#FCFCFD] ${slot.dot}`} />
                    <p className="text-[11px] font-medium text-[#6B7280]">{slot.time}</p>
                    <p className={`text-xs font-semibold ${slot.title === "Lunch & Rest" ? "text-[#9CA3AF]" : "text-[#111827]"}`}>
                      {slot.title}
                    </p>
                    <p className="text-[11px] text-[#6B7280]">{slot.sub}</p>
                    {"med" in slot && slot.med && !slot.med.log && (
                      <button
                        type="button"
                        disabled={loggingMedId === slot.med.id}
                        onClick={() => void logMedication(slot.med!.id, "GIVEN")}
                        className="mt-1 rounded-md bg-[#5D1694] px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-[#481278] cursor-pointer"
                      >
                        Mark Given
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Your Priorities & Watch */}
            <div className="space-y-2.5">
              <p className="text-[11px] font-semibold uppercase tracking-widest text-[#6B7280]">
                Your Priorities
              </p>

              {/* Birthday Card (Warm Cream/Gold tint) */}
              {editorialBirthdays.slice(0, 2).map(({ stu, bday }) => (
                <button
                  key={stu.id}
                  type="button"
                  onClick={() => onOpenStudent(stu.id)}
                  className="w-full text-left rounded-xl bg-[#FEF9E7] border border-[#FDE68A] p-3.5 space-y-1.5 hover:bg-[#FDF3CC] transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#111827] flex items-center gap-1.5">
                      <Cake className="h-3.5 w-3.5 text-[#D97706]" />
                      {stu.preferredName}&apos;s {ordinalAge(bday.turningAge)} Birthday
                    </span>
                    <span className="text-[10px] font-semibold text-[#B45309]">{bday.label}</span>
                  </div>
                  <p className="text-[11px] text-[#92400E]">Walk Around the Sun</p>
                </button>
              ))}

              {/* Allergy Watch Card */}
              {allergyStudents.length > 0 && (
                <button
                  type="button"
                  onClick={() => onOpenStudent(allergyStudents[0].id)}
                  className="w-full text-left rounded-xl bg-[#FEF9E7] border border-[#FDE68A] p-3.5 space-y-1 hover:bg-[#FDF3CC] transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#111827]">Allergy Watch</span>
                    <span className="text-[11px] font-semibold text-[#B45309]">{allergyStudents.length}</span>
                  </div>
                  <p className="text-[11px] text-[#92400E] truncate">
                    {allergyStudents.map((s) => s.preferredName).join(", ")}
                  </p>
                </button>
              )}

              {/* Non-Negotiables Progress Priority Card */}
              <div className="rounded-xl bg-white border border-[#EAECEF] p-3.5 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#111827]">Daily Non-Negotiables</span>
                  <span className="text-[11px] text-[#6B7280] font-medium">{nnPct}%</span>
                </div>
                <p className="text-[11px] text-[#6B7280]">{nnDone} of {nnTotal} checked off</p>
                <div className="h-1.5 w-full rounded-full bg-[#F4F5F7] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#2563EB] transition-all"
                    style={{ width: `${nnPct}%` }}
                  />
                </div>
              </div>

              {/* Observation Nudge Card */}
              <div className="rounded-xl bg-white border border-[#EAECEF] p-3.5 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#111827]">Needs Observation (7d+)</span>
                  <span className="text-[11px] text-[#6B7280] font-medium">
                    {daily?.nudges.staleObservationStudents.length ?? 0}
                  </span>
                </div>
                <p className="text-[11px] text-[#6B7280]">
                  {(daily?.nudges.staleObservationStudents.length ?? 0) === 0
                    ? "Every child observed recently!"
                    : daily!.nudges.staleObservationStudents
                        .slice(0, 3)
                        .map((s) => s.firstName)
                        .join(", ")}
                </p>
                <div className="h-1.5 w-full rounded-full bg-[#F4F5F7] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#7C3AED] transition-all"
                    style={{
                      width: `${
                        students.length > 0
                          ? Math.round(
                              ((students.length - (daily?.nudges.staleObservationStudents.length ?? 0)) /
                                students.length) *
                                100
                            )
                          : 100
                      }%`,
                    }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* CENTER COLUMN: Tinted Left-Accent Grouped Checklists */}
          <div className="md:col-span-7 md:order-1 lg:col-span-5 lg:order-2 space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-semibold uppercase tracking-widest text-[#6B7280]">
                Daily Checklist &amp; Tasks
              </p>
              <button
                type="button"
                onClick={() => setHubTab("care")}
                className="text-xs font-semibold text-[#2563EB] hover:underline cursor-pointer"
              >
                Attendance &amp; Care
              </button>
            </div>

            {/* Card 1: Daily Non-Negotiables (Lavender tint + Purple bar) */}
            <section className="rounded-2xl bg-white border border-[#EAECEF] overflow-hidden">
              <div className="bg-[#F5F3FF] border-l-4 border-l-[#7C3AED] px-4 py-3 flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-[#111827]">Daily Non-Negotiables</h2>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[#6D28D9]">
                    {nnDone}/{nnTotal} Completed
                  </p>
                </div>
                {isAdmin && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setManageNnMode((v) => {
                          if (v) setEditingNnId(null);
                          return !v;
                        });
                      }}
                      className={`rounded-md px-2 py-1 text-[11px] font-semibold cursor-pointer ${
                        manageNnMode
                          ? "bg-[#6D28D9] text-white"
                          : "text-[#6D28D9] hover:bg-white/70"
                      }`}
                    >
                      {manageNnMode ? "Done" : "Edit"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowAddNn((v) => !v)}
                      className="text-xs font-medium text-[#6D28D9] hover:underline cursor-pointer"
                    >
                      {showAddNn ? "Close" : "+ Add"}
                    </button>
                  </div>
                )}
              </div>
              {isAdmin && showAddNn && (
                <form
                  onSubmit={(e) => void handleAddNonNegotiable(e)}
                  className="px-4 py-2.5 bg-[#FCFCFD] border-b border-[#EAECEF] flex flex-col sm:flex-row gap-2"
                >
                  <input
                    type="text"
                    required
                    value={newNnTitle}
                    onChange={(e) => setNewNnTitle(e.target.value)}
                    placeholder="New daily checklist item..."
                    className="flex-1 rounded-lg bg-white border border-[#EAECEF] px-2.5 py-1.5 text-xs"
                  />
                  <div className="flex gap-2">
                    <select
                      value={newNnCategory}
                      onChange={(e) => setNewNnCategory(e.target.value)}
                      className="rounded-lg bg-white border border-[#EAECEF] px-2 py-1.5 text-xs"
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
                      className="rounded-lg bg-[#6D28D9] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                    >
                      Add
                    </button>
                  </div>
                </form>
              )}
              <div className="divide-y divide-[#F1F3F5]">
                {(daily?.nonNegotiables ?? []).length === 0 ? (
                  <p className="px-4 py-4 text-xs text-[#6B7280]">No non-negotiables added yet.</p>
                ) : (
                  (daily?.nonNegotiables ?? []).map((item) =>
                    isAdmin && editingNnId === item.id ? (
                      <form
                        key={item.id}
                        onSubmit={(e) => void handleUpdateNonNegotiable(e, item.id)}
                        className="px-4 py-2.5 bg-[#FCFCFD] space-y-2"
                      >
                        <input
                          type="text"
                          required
                          autoFocus
                          value={editNnTitle}
                          onChange={(e) => setEditNnTitle(e.target.value)}
                          className="w-full rounded-lg bg-white border border-[#D1D5DB] px-2.5 py-1.5 text-xs text-[#111827]"
                        />
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <select
                            value={editNnCategory}
                            onChange={(e) => setEditNnCategory(e.target.value)}
                            className="rounded-lg bg-white border border-[#D1D5DB] px-2 py-1 text-xs"
                          >
                            <option>Safety</option>
                            <option>Compliance</option>
                            <option>Pedagogy</option>
                            <option>Daily Care</option>
                            <option>Families</option>
                            <option>Operations</option>
                          </select>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setEditingNnId(null)}
                              className="rounded-lg border border-[#EAECEF] bg-white px-2.5 py-1 text-[11px] font-medium text-[#6B7280] cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="submit"
                              className="rounded-lg bg-[#6D28D9] px-2.5 py-1 text-[11px] font-semibold text-white cursor-pointer"
                            >
                              Save
                            </button>
                          </div>
                        </div>
                      </form>
                    ) : (
                      <div
                        key={item.id}
                        className="px-4 py-3 flex items-start justify-between gap-2 hover:bg-[#FCFCFD]"
                      >
                        <label className="flex items-start gap-2.5 min-w-0 flex-1 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={item.completed}
                            onChange={() => void toggleNonNegotiable(item.id, !item.completed)}
                            className="sr-only"
                          />
                          <span
                            className={`mt-0.5 h-4 w-4 rounded flex items-center justify-center border shrink-0 transition-colors ${
                              item.completed
                                ? "bg-[#7C3AED] border-[#7C3AED] text-white"
                                : "bg-white border-[#D1D5DB]"
                            }`}
                          >
                            {item.completed && <Check className="h-3 w-3" />}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span
                              className={`block text-xs leading-snug break-words ${
                                item.completed ? "line-through text-[#9CA3AF]" : "text-[#111827] font-medium"
                              }`}
                            >
                              {item.title}
                            </span>
                            <span className="block text-[10px] text-[#9CA3AF] mt-0.5">
                              {item.category}
                              {item.completed && item.completedByName
                                ? ` · Done by ${item.completedByName.split(" ")[0]}`
                                : ""}
                            </span>
                          </span>
                        </label>
                        {isAdmin && (
                          <div className="flex items-center gap-1 shrink-0 pt-0.5">
                            <button
                              type="button"
                              aria-label={`Edit ${item.title}`}
                              onClick={() => {
                                setEditingNnId(item.id);
                                setEditNnTitle(item.title);
                                setEditNnCategory(item.category);
                              }}
                              className={`rounded p-1 text-[#6B7280] hover:text-[#6D28D9] hover:bg-[#F5F3FF] cursor-pointer transition-opacity ${
                                manageNnMode ? "opacity-100" : "opacity-60 hover:opacity-100"
                              }`}
                            >
                              <Pencil className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Remove ${item.title}`}
                              onClick={() => void deleteNonNegotiable(item.id)}
                              className={`rounded p-1 text-[#6B7280] hover:text-red-600 hover:bg-red-50 cursor-pointer transition-opacity ${
                                manageNnMode ? "opacity-100" : "opacity-60 hover:opacity-100"
                              }`}
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        )}
                      </div>
                    )
                  )
                )}
              </div>
            </section>

            {/* Card 2: Ready to Present Lessons (Ice Blue tint + Blue bar) */}
            <section className="rounded-2xl bg-white border border-[#EAECEF] overflow-hidden">
              <div className="bg-[#EFF6FF] border-l-4 border-l-[#2563EB] px-4 py-3 flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-[#111827]">Ready to Present</h2>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[#2563EB]">
                    Planned Montessori Lessons
                  </p>
                </div>
                <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-[#2563EB]">
                  {daily?.plannedLessons.length ?? 0}
                </span>
              </div>
              <div className="divide-y divide-[#F1F3F5]">
                {(daily?.plannedLessons ?? []).length === 0 ? (
                  <p className="px-4 py-4 text-xs text-[#6B7280]">
                    Assign a lesson as &ldquo;Planned&rdquo; on any student profile to queue it here.
                  </p>
                ) : (
                  (daily?.plannedLessons ?? []).slice(0, 6).map((pl) => (
                    <div
                      key={`${pl.studentId}-${pl.curriculumItemId}`}
                      className="px-4 py-3 flex items-center justify-between gap-2"
                    >
                      <button
                        type="button"
                        onClick={() => onOpenStudent(pl.studentId)}
                        className="text-left min-w-0 cursor-pointer"
                      >
                        <p className="text-xs font-medium text-[#111827] truncate">{pl.lessonTitle}</p>
                        <p className="text-[11px] text-[#6B7280] truncate">
                          {pl.studentName} · {pl.area}
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void markPlannedAsPresented(pl.studentId, pl.curriculumItemId, pl.lessonTitle)
                        }
                        className="rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] px-2.5 py-1 text-[10px] font-semibold text-[#1D4ED8] hover:bg-[#DBEAFE] shrink-0 cursor-pointer"
                      >
                        Presented
                      </button>
                    </div>
                  ))
                )}
              </div>
            </section>

            {/* Card 3: Guide To-Dos (Warm Gold tint + Gold bar) */}
            <section className="rounded-2xl bg-white border border-[#EAECEF] overflow-hidden">
              <div className="bg-[#FEF9E7] border-l-4 border-l-[#EDD015] px-4 py-3 flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-[#111827]">Guide To-Dos</h2>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[#B45309]">
                    Classroom Prep &amp; Reminders
                  </p>
                </div>
              </div>
              <div className="divide-y divide-[#F1F3F5]">
                {(daily?.todos ?? []).map((todo) => (
                  <div key={todo.id} className="px-4 py-2.5 flex items-center justify-between gap-2">
                    <label className="flex items-center gap-2.5 min-w-0 cursor-pointer flex-1">
                      <input
                        type="checkbox"
                        checked={todo.completed}
                        onChange={() => void toggleTodo(todo.id, !todo.completed)}
                        className="sr-only"
                      />
                      <span
                        className={`h-4 w-4 rounded flex items-center justify-center border shrink-0 transition-colors ${
                          todo.completed
                            ? "bg-[#2563EB] border-[#2563EB] text-white"
                            : "bg-white border-[#D1D5DB]"
                        }`}
                      >
                        {todo.completed && <Check className="h-3 w-3" />}
                      </span>
                      <span
                        className={`text-xs truncate ${
                          todo.completed ? "line-through text-[#9CA3AF]" : "text-[#111827]"
                        }`}
                      >
                        {todo.title}
                      </span>
                    </label>
                    <button
                      type="button"
                      onClick={() => void deleteTodo(todo.id)}
                      aria-label="Delete task"
                      className="text-[#9CA3AF] hover:text-red-600 p-0.5 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </section>

            {/* Bottom "+ Add a task..." input matching Dribbble shot */}
            <form onSubmit={(e) => void handleAddTodo(e)} className="flex gap-2">
              <div className="relative flex-1">
                <Plus className="h-3.5 w-3.5 text-[#9CA3AF] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={newTodoTitle}
                  onChange={(e) => setNewTodoTitle(e.target.value)}
                  placeholder="Add a task..."
                  className="w-full rounded-xl bg-white border border-dashed border-[#D1D5DB] pl-9 pr-3 py-2.5 text-xs text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#6D28D9]"
                />
              </div>
              {newTodoTitle.trim() && (
                <button
                  type="submit"
                  className="rounded-xl bg-[#6D28D9] px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  Add
                </button>
              )}
            </form>
          </div>

          {/* RIGHT COLUMN: Hero Purple Weekly Chart + Progress Breakdown + Quick Actions */}
          <div className="md:col-span-5 md:order-2 lg:col-span-4 lg:order-3 space-y-4">
            {/* Vibrant Purple Hero Card */}
            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#5D1694] via-[#6D28D9] to-[#7E34B3] text-white p-5 shadow-md">
              <div className="pointer-events-none absolute -top-10 -right-10 h-32 w-32 rounded-full bg-white/10" />
              <p className="text-[10px] font-semibold uppercase tracking-widest text-white/80">
                Observations This Week
              </p>
              <p className="font-editorial mt-1 text-4xl font-bold leading-none">
                {weeklyTotal} <span className="text-xl font-normal font-sans text-white/80">notes</span>
              </p>
              <p className="mt-1.5 text-xs text-white/80">
                {presentCount}/{students.length} checked in today · {students.length} active students
              </p>

              {/* 7-Day Vertical Bar Chart */}
              <div className="mt-5 grid grid-cols-7 gap-2 items-end h-20">
                {dayLabels.map((lbl, idx) => {
                  const cnt = weeklyCounts[idx];
                  const pct = Math.max(18, Math.round((cnt / maxWeeklyBar) * 100));
                  const isToday = idx === todayMonIdx;
                  return (
                    <div key={`${lbl}-${idx}`} className="flex flex-col items-center gap-1.5 h-full justify-end">
                      <div
                        title={`${cnt} observation${cnt === 1 ? "" : "s"}`}
                        className={`w-full rounded-t-md transition-all ${
                          isToday ? "bg-white shadow-xs" : "bg-white/30"
                        }`}
                        style={{ height: `${cnt === 0 ? 18 : pct}%` }}
                      />
                      <span className={`text-[10px] font-semibold ${isToday ? "text-white" : "text-white/65"}`}>
                        {lbl}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* By Progress Stage Horizontal Bars */}
            <section className="rounded-2xl bg-white border border-[#EAECEF] p-4 space-y-3">
              <p className="text-[11px] font-semibold uppercase tracking-widest text-[#6B7280]">
                Classroom Progress
              </p>
              <div className="space-y-3">
                {[
                  { label: "Mastered", value: progressTotals.mastered, color: "bg-[#2563EB]" },
                  { label: "Practiced", value: progressTotals.practiced, color: "bg-[#7C3AED]" },
                  { label: "Presented", value: progressTotals.presented, color: "bg-[#903DB3]" },
                  { label: "Planned", value: progressTotals.planned, color: "bg-[#EDD015]" },
                ].map((row) => (
                  <div key={row.label} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#111827]">{row.label}</span>
                      <span className="text-[11px] text-[#6B7280] font-medium">{row.value} lessons</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-[#F4F5F7] overflow-hidden">
                      <div
                        className={`h-full rounded-full ${row.color} transition-all`}
                        style={{ width: `${row.value === 0 ? 0 : Math.max(6, Math.round((row.value / maxProgressBar) * 100))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Quick Action Card */}
            <section className="rounded-2xl bg-white border border-[#EAECEF] p-4 space-y-2.5">
              <p className="text-[11px] font-semibold uppercase tracking-widest text-[#6B7280]">
                Quick Shortcuts
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setHubTab("care")}
                  className="rounded-xl bg-[#F5F3FF] px-3 py-2.5 text-xs font-semibold text-[#5D1694] hover:bg-[#EDE9FE] cursor-pointer text-left"
                >
                  Attendance &amp; Care →
                </button>
                <button
                  type="button"
                  onClick={onOpenObservations}
                  className="rounded-xl bg-[#EFF6FF] px-3 py-2.5 text-xs font-semibold text-[#1D4ED8] hover:bg-[#DBEAFE] cursor-pointer text-left"
                >
                  Observations →
                </button>
              </div>
              <button
                type="button"
                onClick={() => setHubTab("lessons")}
                className="w-full rounded-xl bg-[#F9FAFB] border border-[#EAECEF] px-3 py-2 text-xs font-medium text-[#374151] hover:bg-[#F3F4F6] cursor-pointer flex items-center justify-between"
              >
                <span>CSV Exports &amp; Follow-the-Child Nudges</span>
                <Download className="h-3.5 w-3.5 text-[#6B7280]" />
              </button>
            </section>
          </div>
        </div>
      )}

      {/* TAB 1: TODAY'S FOCUS (Classic Mode) */}
      {hubTab === "focus" && !isEditorial && (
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
            {isAdmin && (
              <button
                type="button"
                onClick={() => setShowAddNn((prev) => !prev)}
                className="rounded-lg bg-sage-100 px-2.5 py-1 text-[11px] font-semibold text-sage-800 hover:bg-sage-800 hover:text-white cursor-pointer"
              >
                {showAddNn ? "Close" : "+ Add"}
              </button>
            )}
          </div>

          <div className="h-2 rounded-full bg-stone-100 overflow-hidden">
            <div className="h-full bg-[#5D1694] transition-all" style={{ width: `${nnPct}%` }} />
          </div>

          {isAdmin && showAddNn && (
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
            {(daily?.nonNegotiables ?? []).map((item) =>
              isAdmin && editingNnId === item.id ? (
                <form
                  key={item.id}
                  onSubmit={(e) => void handleUpdateNonNegotiable(e, item.id)}
                  className="rounded-xl border border-sage-800/30 bg-stone-50 p-3 space-y-2"
                >
                  <input
                    type="text"
                    required
                    autoFocus
                    value={editNnTitle}
                    onChange={(e) => setEditNnTitle(e.target.value)}
                    className="w-full rounded-lg bg-white border border-stone-200 px-2.5 py-1.5 text-xs"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <select
                      value={editNnCategory}
                      onChange={(e) => setEditNnCategory(e.target.value)}
                      className="rounded-lg bg-white border border-stone-200 px-2 py-1 text-xs"
                    >
                      <option>Safety</option>
                      <option>Compliance</option>
                      <option>Pedagogy</option>
                      <option>Daily Care</option>
                      <option>Families</option>
                      <option>Operations</option>
                    </select>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setEditingNnId(null)}
                        className="rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-[11px] font-medium text-sage-700 cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="rounded-lg bg-sage-800 px-2.5 py-1 text-[11px] font-semibold text-white cursor-pointer"
                      >
                        Save
                      </button>
                    </div>
                  </div>
                </form>
              ) : (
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
                        className={`text-xs font-medium leading-snug break-words ${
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
                  {isAdmin && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingNnId(item.id);
                          setEditNnTitle(item.title);
                          setEditNnCategory(item.category);
                        }}
                        aria-label="Edit non-negotiable"
                        className="text-stone-400 hover:text-sage-800 p-0.5 cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteNonNegotiable(item.id)}
                        aria-label="Remove non-negotiable"
                        className="text-stone-400 hover:text-red-600 p-0.5 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              )
            )}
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
