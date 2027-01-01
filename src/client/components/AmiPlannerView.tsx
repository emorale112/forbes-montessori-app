import { useCallback, useEffect, useState } from "react";
import { CalendarDays, CheckSquare, Flame, Plus, Printer, Save, Trash2 } from "lucide-react";
import { AMI_AREA_CODES, ROUTINE_PHASES, WORK_CURVE_INTERVALS } from "../amiConstants.ts";
import { localIsoDate } from "./MedicationAlarmBanner.tsx";

interface WeeklyStudentRow {
  id: string;
  firstName: string;
  lastName: string;
  preferredName: string;
  dateOfBirth: string | null;
  classroomId: string | null;
}

interface WeeklyPlanRow {
  id: string;
  studentId: string;
  weekStart: string;
  epl: string | null;
  sensorial: string | null;
  language: string | null;
  math: string | null;
  artCulture: string | null;
  prepNotes: string | null;
}

interface MonthlyPlanRow {
  id: string;
  monthKey: string;
  areaCode: string;
  topic: string;
  prepNotes: string | null;
  communityNotes: string | null;
  familyEngagement: string | null;
}

interface WholeClassLog {
  id: string;
  date: string;
  period: string;
  timeSlot15m: string;
  areaCode: string;
  studentCount: number;
  reflection: string | null;
}

interface MaterialTally {
  id: string;
  date: string;
  areaCode: string;
  activity: string;
  tally: number;
}

interface RoutineRow {
  id: string;
  classroomId: string | null;
  phase: string;
  protocolQuestion: string;
  currentStandard: string | null;
  sortOrder: number;
}

function getMondayIso(dateStr?: string): string {
  const d = dateStr ? new Date(`${dateStr}T12:00:00`) : new Date();
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d.toISOString().slice(0, 10);
}

interface AmiPlannerViewProps {
  selectedClassroomId: string;
  isAdmin: boolean;
}

export function AmiPlannerView({ selectedClassroomId, isAdmin }: AmiPlannerViewProps) {
  const [subTab, setSubTab] = useState<"weekly" | "monthly" | "pulse" | "routines">("weekly");
  const [toast, setToast] = useState<string | null>(null);

  function flash(msg: string) {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2500);
  }

  // Weekly state (PP 4.2)
  const [weekStart, setWeekStart] = useState(getMondayIso());
  const [wkStudents, setWkStudents] = useState<WeeklyStudentRow[]>([]);
  const [wkDrafts, setWkDrafts] = useState<Record<string, Partial<WeeklyPlanRow>>>({});
  const [savingWkId, setSavingWkId] = useState<string | null>(null);

  // Monthly state (PP 1)
  const [monthKey, setMonthKey] = useState(new Date().toISOString().slice(0, 7));
  const [monthlyPlans, setMonthlyPlans] = useState<MonthlyPlanRow[]>([]);
  const [mpArea, setMpArea] = useState("EPL");
  const [mpTopic, setMpTopic] = useState("");
  const [mpPrep, setMpPrep] = useState("");
  const [mpComm, setMpComm] = useState("");
  const [mpFamily, setMpFamily] = useState("");

  // Pulse state (OM 1 & OM 2)
  const [pulseDate, setPulseDate] = useState(localIsoDate());
  const [classLogs, setClassLogs] = useState<WholeClassLog[]>([]);
  const [tallies, setTallies] = useState<MaterialTally[]>([]);
  const [wcSlot, setWcSlot] = useState<string>("09:00");
  const [wcArea, setWcArea] = useState("EPL");
  const [wcCount, setWcCount] = useState(1);
  const [wcRefl, setWcRefl] = useState("");
  const [mtArea, setMtArea] = useState("EPL");
  const [mtActivity, setMtActivity] = useState("");

  // Routines state (OE 3)
  const [routines, setRoutines] = useState<RoutineRow[]>([]);
  const [rtnDrafts, setRtnDrafts] = useState<Record<string, string>>({});
  const [newRtnPhase, setNewRtnPhase] = useState<string>("Work Cycle");
  const [newRtnQ, setNewRtnQ] = useState("");
  const [newRtnStd, setNewRtnStd] = useState("");

  const loadWeekly = useCallback(async () => {
    const qs = new URLSearchParams({ weekStart });
    if (selectedClassroomId) qs.set("classroomId", selectedClassroomId);
    const res = await fetch(`/api/ami/weekly-plan?${qs.toString()}`);
    if (res.ok) {
      const data = (await res.json()) as { students: WeeklyStudentRow[]; plans: WeeklyPlanRow[] };
      setWkStudents(data.students);
      const drafts: Record<string, Partial<WeeklyPlanRow>> = {};
      for (const p of data.plans) drafts[p.studentId] = p;
      setWkDrafts(drafts);
    }
  }, [weekStart, selectedClassroomId]);

  const loadMonthly = useCallback(async () => {
    const qs = new URLSearchParams({ month: monthKey });
    if (selectedClassroomId) qs.set("classroomId", selectedClassroomId);
    const res = await fetch(`/api/ami/monthly-plan?${qs.toString()}`);
    if (res.ok) {
      const data = (await res.json()) as { plans: MonthlyPlanRow[] };
      setMonthlyPlans(data.plans);
    }
  }, [monthKey, selectedClassroomId]);

  const loadPulse = useCallback(async () => {
    const qs = new URLSearchParams({ date: pulseDate });
    if (selectedClassroomId) qs.set("classroomId", selectedClassroomId);
    const [aRes, mRes] = await Promise.all([
      fetch(`/api/ami/whole-class?${qs.toString()}`),
      fetch(`/api/ami/material-tallies?${qs.toString()}`),
    ]);
    if (aRes.ok) {
      const d = (await aRes.json()) as { logs: WholeClassLog[] };
      setClassLogs(d.logs);
    }
    if (mRes.ok) {
      const d = (await mRes.json()) as { tallies: MaterialTally[] };
      setTallies(d.tallies);
    }
  }, [pulseDate, selectedClassroomId]);

  const loadRoutines = useCallback(async () => {
    const qs = selectedClassroomId ? `?classroomId=${encodeURIComponent(selectedClassroomId)}` : "";
    const res = await fetch(`/api/ami/routines${qs}`);
    if (res.ok) {
      const data = (await res.json()) as { routines: RoutineRow[] };
      setRoutines(data.routines);
      const drafts: Record<string, string> = {};
      for (const r of data.routines) drafts[r.id] = r.currentStandard ?? "";
      setRtnDrafts(drafts);
    }
  }, [selectedClassroomId]);

  useEffect(() => {
    if (subTab === "weekly") void loadWeekly();
    else if (subTab === "monthly") void loadMonthly();
    else if (subTab === "pulse") void loadPulse();
    else void loadRoutines();
  }, [subTab, loadWeekly, loadMonthly, loadPulse, loadRoutines]);

  async function saveWeeklyRow(studentId: string) {
    setSavingWkId(studentId);
    const d = wkDrafts[studentId] ?? {};
    try {
      const res = await fetch("/api/ami/weekly-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          classroomId: selectedClassroomId || null,
          weekStart,
          studentId,
          epl: d.epl ?? null,
          sensorial: d.sensorial ?? null,
          language: d.language ?? null,
          math: d.math ?? null,
          artCulture: d.artCulture ?? null,
          prepNotes: d.prepNotes ?? null,
        }),
      });
      if (res.ok) flash("Saved weekly plan.");
    } finally {
      setSavingWkId(null);
    }
  }

  async function addMonthlyTopic(e: React.FormEvent) {
    e.preventDefault();
    if (!mpTopic.trim()) return;
    const res = await fetch("/api/ami/monthly-plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        classroomId: selectedClassroomId || null,
        monthKey,
        areaCode: mpArea,
        topic: mpTopic.trim(),
        prepNotes: mpPrep.trim() || null,
        communityNotes: mpComm.trim() || null,
        familyEngagement: mpFamily.trim() || null,
      }),
    });
    if (res.ok) {
      setMpTopic("");
      setMpPrep("");
      setMpComm("");
      setMpFamily("");
      await loadMonthly();
      flash("Added monthly topic.");
    }
  }

  async function deleteMonthlyTopic(id: string) {
    await fetch(`/api/ami/monthly-plan/${encodeURIComponent(id)}`, { method: "DELETE" });
    await loadMonthly();
  }

  async function addWholeClassEntry(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/ami/whole-class", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        classroomId: selectedClassroomId || null,
        date: pulseDate,
        period: "Morning Work Cycle",
        timeSlot15m: wcSlot,
        areaCode: wcArea,
        studentCount: wcCount,
        reflection: wcRefl.trim() || null,
      }),
    });
    if (res.ok) {
      setWcRefl("");
      await loadPulse();
      flash("Logged area count.");
    }
  }

  async function addMaterialTally(e: React.FormEvent) {
    e.preventDefault();
    if (!mtActivity.trim()) return;
    const res = await fetch("/api/ami/material-tallies", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        classroomId: selectedClassroomId || null,
        date: pulseDate,
        areaCode: mtArea,
        activity: mtActivity.trim(),
        delta: 1,
      }),
    });
    if (res.ok) {
      setMtActivity("");
      await loadPulse();
    }
  }

  async function bumpTally(id: string, delta: number) {
    const res = await fetch("/api/ami/material-tallies", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, delta }),
    });
    if (res.ok) await loadPulse();
  }

  async function deleteTally(id: string) {
    await fetch(`/api/ami/material-tallies/${encodeURIComponent(id)}`, { method: "DELETE" });
    await loadPulse();
  }

  async function saveRoutine(id: string) {
    const res = await fetch(`/api/ami/routines/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentStandard: rtnDrafts[id] ?? "" }),
    });
    if (res.ok) flash("Saved protocol standard.");
  }

  async function addRoutine(e: React.FormEvent) {
    e.preventDefault();
    if (!newRtnQ.trim()) return;
    const res = await fetch("/api/ami/routines", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        classroomId: selectedClassroomId || null,
        phase: newRtnPhase,
        protocolQuestion: newRtnQ.trim(),
        currentStandard: newRtnStd.trim() || null,
      }),
    });
    if (res.ok) {
      setNewRtnQ("");
      setNewRtnStd("");
      await loadRoutines();
      flash("Added classroom routine.");
    }
  }

  async function deleteRoutine(id: string) {
    await fetch(`/api/ami/routines/${encodeURIComponent(id)}`, { method: "DELETE" });
    await loadRoutines();
  }

  // Heatmap lookup: slot|area -> summed count
  const heatMap = new Map<string, number>();
  let maxHeat = 1;
  for (const log of classLogs) {
    const k = `${log.timeSlot15m}|${log.areaCode}`;
    const v = (heatMap.get(k) ?? 0) + log.studentCount;
    heatMap.set(k, v);
    if (v > maxHeat) maxHeat = v;
  }

  return (
    <section className="rounded-2xl bg-white border border-stone-200 overflow-hidden space-y-0">
      <div className="editorial-band-blue px-4 sm:px-5 py-3.5 border-b border-stone-200 flex flex-wrap items-center justify-between gap-2 no-print">
        <div className="flex flex-wrap gap-1.5">
          {[
            { key: "weekly", label: "Weekly Plan (PP 4.2)", icon: CalendarDays },
            { key: "monthly", label: "Monthly Plan (PP 1)", icon: CalendarDays },
            { key: "pulse", label: "Heatmap & Tallies (OM 1/2)", icon: Flame },
            { key: "routines", label: "Routines (OE 3)", icon: CheckSquare },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setSubTab(t.key as typeof subTab)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold border cursor-pointer ${
                  subTab === t.key
                    ? "bg-[#5D1694] text-white border-[#5D1694]"
                    : "bg-white text-sage-800 border-stone-200 hover:bg-stone-50"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
        {toast && <span className="text-xs font-semibold text-emerald-700">{toast}</span>}
      </div>

      {/* TAB 1: WEEKLY PRESENTATIONS (PP 4.2) */}
      {subTab === "weekly" && (
        <div className="p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 no-print">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-sage-800">
              Week Starting (Mon)
              <input
                type="date"
                value={weekStart}
                onChange={(e) => setWeekStart(getMondayIso(e.target.value))}
                className="rounded-lg bg-stone-50 border border-stone-200 px-2.5 py-1 text-xs"
              />
            </label>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-semibold text-sage-800 hover:bg-stone-50 cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" />
              Print Clipboard Sheet
            </button>
          </div>

          <div className="overflow-x-auto border border-stone-200 rounded-xl">
            <table className="min-w-[820px] w-full text-xs border-collapse">
              <thead>
                <tr className="bg-stone-50 border-b border-stone-200 text-left text-sage-800">
                  <th className="px-3 py-2 font-semibold sticky left-0 bg-stone-50 min-w-[140px]">Child (DOB)</th>
                  <th className="px-2 py-2 font-semibold">EPL</th>
                  <th className="px-2 py-2 font-semibold">Sensorial</th>
                  <th className="px-2 py-2 font-semibold">Language</th>
                  <th className="px-2 py-2 font-semibold">Math</th>
                  <th className="px-2 py-2 font-semibold">Art / Culture</th>
                  <th className="px-2 py-2 font-semibold">Prep Notes</th>
                  <th className="px-2 py-2 no-print" />
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {wkStudents.map((stu) => {
                  const d = wkDrafts[stu.id] ?? {};
                  const setField = (k: keyof WeeklyPlanRow, v: string) =>
                    setWkDrafts((prev) => ({ ...prev, [stu.id]: { ...prev[stu.id], [k]: v } }));
                  return (
                    <tr key={stu.id} className="align-top">
                      <td className="px-3 py-2 sticky left-0 bg-white font-medium text-sage-900">
                        <p>{stu.preferredName} {stu.lastName}</p>
                        {stu.dateOfBirth && <p className="text-[10px] text-sage-700">{stu.dateOfBirth}</p>}
                      </td>
                      {(["epl", "sensorial", "language", "math", "artCulture", "prepNotes"] as const).map((field) => (
                        <td key={field} className="px-1.5 py-1.5">
                          <input
                            type="text"
                            value={(d[field] as string) ?? ""}
                            onChange={(e) => setField(field, e.target.value)}
                            placeholder="—"
                            className="w-full rounded-md bg-stone-50 border border-stone-200 px-2 py-1 text-xs"
                          />
                        </td>
                      ))}
                      <td className="px-2 py-1.5 no-print">
                        <button
                          type="button"
                          disabled={savingWkId === stu.id}
                          onClick={() => void saveWeeklyRow(stu.id)}
                          className="rounded-md bg-[#5D1694] p-1.5 text-white hover:bg-[#481278] disabled:opacity-40 cursor-pointer"
                          title="Save row"
                        >
                          <Save className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: MONTHLY CURRICULUM PLANNER (PP 1) */}
      {subTab === "monthly" && (
        <div className="p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-sage-800">
              Month
              <input
                type="month"
                value={monthKey}
                onChange={(e) => setMonthKey(e.target.value)}
                className="rounded-lg bg-stone-50 border border-stone-200 px-2.5 py-1 text-xs"
              />
            </label>
          </div>

          <form onSubmit={(e) => void addMonthlyTopic(e)} className="rounded-xl bg-stone-50 border border-stone-200 p-3.5 space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <select value={mpArea} onChange={(e) => setMpArea(e.target.value)} className="rounded-lg bg-white border border-stone-200 px-2.5 py-1.5 text-xs">
                {AMI_AREA_CODES.map((a) => (
                  <option key={a.code} value={a.code}>{a.code} · {a.short}</option>
                ))}
              </select>
              <input
                type="text"
                required
                value={mpTopic}
                onChange={(e) => setMpTopic(e.target.value)}
                placeholder="Monthly topic (e.g., South America & Rainforest Biomes)"
                className="sm:col-span-3 rounded-lg bg-white border border-stone-200 px-3 py-1.5 text-xs"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input type="text" value={mpPrep} onChange={(e) => setMpPrep(e.target.value)} placeholder="Prep notes" className="rounded-lg bg-white border border-stone-200 px-2.5 py-1.5 text-xs" />
              <input type="text" value={mpComm} onChange={(e) => setMpComm(e.target.value)} placeholder="Community notes" className="rounded-lg bg-white border border-stone-200 px-2.5 py-1.5 text-xs" />
              <input type="text" value={mpFamily} onChange={(e) => setMpFamily(e.target.value)} placeholder="Family engagement / newsletter idea" className="rounded-lg bg-white border border-stone-200 px-2.5 py-1.5 text-xs" />
            </div>
            <button type="submit" className="inline-flex items-center gap-1 rounded-lg bg-[#5D1694] px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer">
              <Plus className="h-3.5 w-3.5" /> Add Monthly Topic
            </button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {monthlyPlans.length === 0 ? (
              <p className="text-xs text-sage-700 col-span-2 py-4 text-center">No topics planned for {monthKey} yet.</p>
            ) : (
              monthlyPlans.map((mp) => (
                <article key={mp.id} className="rounded-xl border border-stone-200 p-3.5 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="rounded bg-sage-100 text-sage-800 px-1.5 py-0.5 text-[10px] font-bold">{mp.areaCode}</span>
                      <h3 className="text-sm font-semibold text-sage-900 mt-1">{mp.topic}</h3>
                    </div>
                    <button type="button" onClick={() => void deleteMonthlyTopic(mp.id)} className="text-stone-400 hover:text-red-600 p-1 cursor-pointer">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  {mp.prepNotes && <p className="text-xs text-sage-700"><strong>Prep:</strong> {mp.prepNotes}</p>}
                  {mp.communityNotes && <p className="text-xs text-sage-700"><strong>Community:</strong> {mp.communityNotes}</p>}
                  {mp.familyEngagement && <p className="text-xs text-[#5D1694]"><strong>Families:</strong> {mp.familyEngagement}</p>}
                </article>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 3: WHOLE-CLASS HEATMAP (OM 1) & MATERIAL TALLIES (OM 2) */}
      {subTab === "pulse" && (
        <div className="p-4 sm:p-5 space-y-5">
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-sage-800">
            Observation Date
            <input
              type="date"
              value={pulseDate}
              onChange={(e) => setPulseDate(e.target.value || localIsoDate())}
              className="rounded-lg bg-stone-50 border border-stone-200 px-2.5 py-1 text-xs"
            />
          </label>

          {/* OM 1 Heatmap */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-sage-900">Whole-Class Activity Heatmap (OM 1)</h3>
            <form onSubmit={(e) => void addWholeClassEntry(e)} className="grid grid-cols-2 sm:grid-cols-6 gap-2 bg-stone-50 border border-stone-200 rounded-xl p-3">
              <select value={wcSlot} onChange={(e) => setWcSlot(e.target.value)} className="rounded-lg bg-white border border-stone-200 px-2 py-1.5 text-xs">
                {WORK_CURVE_INTERVALS.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
              <select value={wcArea} onChange={(e) => setWcArea(e.target.value)} className="rounded-lg bg-white border border-stone-200 px-2 py-1.5 text-xs">
                {AMI_AREA_CODES.map((a) => <option key={a.code} value={a.code}>{a.code}</option>)}
              </select>
              <input type="number" min={0} max={40} value={wcCount} onChange={(e) => setWcCount(Number(e.target.value))} className="rounded-lg bg-white border border-stone-200 px-2 py-1.5 text-xs" placeholder="# children" />
              <input type="text" value={wcRefl} onChange={(e) => setWcRefl(e.target.value)} className="col-span-2 rounded-lg bg-white border border-stone-200 px-2 py-1.5 text-xs" placeholder="Reflection (optional)" />
              <button type="submit" className="rounded-lg bg-[#5D1694] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer">Log</button>
            </form>

            <div className="overflow-x-auto border border-stone-200 rounded-xl">
              <table className="min-w-[520px] w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-stone-50 border-b border-stone-200">
                    <th className="px-2.5 py-2 text-left font-semibold text-sage-800">Time</th>
                    {AMI_AREA_CODES.map((a) => (
                      <th key={a.code} className="px-2 py-2 text-center font-semibold text-sage-800">{a.code}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {WORK_CURVE_INTERVALS.map((slot) => (
                    <tr key={slot}>
                      <td className="px-2.5 py-1.5 font-mono text-[11px] text-sage-700">{slot}</td>
                      {AMI_AREA_CODES.map((a) => {
                        const val = heatMap.get(`${slot}|${a.code}`) ?? 0;
                        const alpha = val === 0 ? 0 : Math.min(0.85, 0.18 + (val / maxHeat) * 0.67);
                        return (
                          <td
                            key={a.code}
                            className="px-2 py-1.5 text-center font-semibold"
                            style={{
                              backgroundColor: val > 0 ? `rgba(109, 40, 217, ${alpha.toFixed(2)})` : undefined,
                              color: alpha > 0.5 ? "#FFFFFF" : "#374151",
                            }}
                          >
                            {val > 0 ? val : "·"}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* OM 2 Material Tallies */}
          <div className="space-y-3 border-t border-stone-200 pt-4">
            <h3 className="text-sm font-semibold text-sage-900">Material Usage Tallies (OM 2)</h3>
            <form onSubmit={(e) => void addMaterialTally(e)} className="flex flex-wrap gap-2">
              <select value={mtArea} onChange={(e) => setMtArea(e.target.value)} className="rounded-lg bg-stone-50 border border-stone-200 px-2.5 py-1.5 text-xs">
                {AMI_AREA_CODES.map((a) => <option key={a.code} value={a.code}>{a.code}</option>)}
              </select>
              <input
                type="text"
                required
                value={mtActivity}
                onChange={(e) => setMtActivity(e.target.value)}
                placeholder="Material / activity (e.g., Golden Beads, Sound Cylinders)"
                className="flex-1 min-w-[200px] rounded-lg bg-stone-50 border border-stone-200 px-3 py-1.5 text-xs"
              />
              <button type="submit" className="inline-flex items-center gap-1 rounded-lg bg-[#5D1694] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer">
                <Plus className="h-3.5 w-3.5" /> Add
              </button>
            </form>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {tallies.map((t) => (
                <div key={t.id} className="rounded-xl border border-stone-200 px-3 py-2 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <span className="text-[10px] font-bold text-[#5D1694]">{t.areaCode}</span>
                    <p className="font-medium text-sage-900 truncate">{t.activity}</p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button type="button" onClick={() => void bumpTally(t.id, -1)} className="rounded bg-stone-100 px-2 py-0.5 font-bold cursor-pointer">-</button>
                    <span className="w-6 text-center font-bold">{t.tally}</span>
                    <button type="button" onClick={() => void bumpTally(t.id, 1)} className="rounded bg-[#5D1694] text-white px-2 py-0.5 font-bold cursor-pointer">+</button>
                    <button type="button" onClick={() => void deleteTally(t.id)} className="text-stone-400 hover:text-red-600 p-0.5 cursor-pointer">
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: ROUTINES & PROTOCOLS (OE 3) */}
      {subTab === "routines" && (
        <div className="p-4 sm:p-5 space-y-4">
          <div className="space-y-2.5">
            {routines.map((r) => (
              <div key={r.id} className="rounded-xl border border-stone-200 p-3.5 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="rounded bg-sage-100 text-sage-800 px-2 py-0.5 text-[10px] font-bold">{r.phase}</span>
                    <p className="text-xs font-semibold text-sage-900 mt-1">{r.protocolQuestion}</p>
                  </div>
                  {isAdmin && (
                    <button type="button" onClick={() => void deleteRoutine(r.id)} className="text-stone-400 hover:text-red-600 p-1 cursor-pointer">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={rtnDrafts[r.id] ?? ""}
                    onChange={(e) => setRtnDrafts((prev) => ({ ...prev, [r.id]: e.target.value }))}
                    placeholder="Current classroom standard..."
                    className="flex-1 rounded-lg bg-stone-50 border border-stone-200 px-3 py-1.5 text-xs"
                  />
                  <button type="button" onClick={() => void saveRoutine(r.id)} className="rounded-lg bg-[#5D1694] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer">
                    Save
                  </button>
                </div>
              </div>
            ))}
          </div>

          <form onSubmit={(e) => void addRoutine(e)} className="rounded-xl bg-stone-50 border border-stone-200 p-3.5 space-y-2">
            <p className="text-xs font-semibold text-sage-900">Add Routine / Protocol Prompt</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <select value={newRtnPhase} onChange={(e) => setNewRtnPhase(e.target.value)} className="rounded-lg bg-white border border-stone-200 px-2.5 py-1.5 text-xs">
                {ROUTINE_PHASES.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
              <input type="text" required value={newRtnQ} onChange={(e) => setNewRtnQ(e.target.value)} placeholder="Protocol question" className="sm:col-span-2 rounded-lg bg-white border border-stone-200 px-2.5 py-1.5 text-xs" />
            </div>
            <div className="flex gap-2">
              <input type="text" value={newRtnStd} onChange={(e) => setNewRtnStd(e.target.value)} placeholder="Current standard (optional)" className="flex-1 rounded-lg bg-white border border-stone-200 px-2.5 py-1.5 text-xs" />
              <button type="submit" className="rounded-lg bg-[#5D1694] px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer">Add</button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
