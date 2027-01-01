import { useCallback, useEffect, useMemo, useState } from "react";
import { Activity, CheckSquare, Plus, Trash2 } from "lucide-react";
import {
  AMI_CHOICE_CODES,
  AMI_COMPLETION_CODES,
  AMI_PRESENTATION_CODES,
  AMI_RUBRIC_STATUSES,
  AMI_TYPE_CODES,
  AMI_WORK_CODES,
  WORK_CURVE_INTERVALS,
} from "../amiConstants.ts";
import { localIsoDate } from "./MedicationAlarmBanner.tsx";
import { NewBadge, useNewFeatureBadge } from "../newFeatures.ts";

interface RubricRow {
  id: string;
  domain: string;
  subdomain: string;
  description: string;
  sortOrder: number;
  status: "NOT_YET" | "DEVELOPING" | "ABLE" | null;
  notes: string | null;
  updatedAt: string | null;
}

interface WorkCurveRow {
  id: string;
  studentId: string;
  classroomId: string | null;
  date: string;
  interval15m: string;
  choice: string | null;
  activityType: string | null;
  workLevel: string;
  completion: string | null;
  presentation: string | null;
  activityLabel: string | null;
  notes: string | null;
}

interface StudentAmiPanelProps {
  studentId: string;
  studentName: string;
  classroomId: string | null;
}

export function StudentAmiPanel({
  studentId,
  studentName,
  classroomId,
}: StudentAmiPanelProps) {
  const [panelTab, setPanelTab] = useState<"rubric" | "curve">("rubric");
  const [isAmiPanelNew, markAmiPanelSeen] = useNewFeatureBadge("student_ami_panel");

  // Rubric state (OC 4)
  const [rubricItems, setRubricItems] = useState<RubricRow[]>([]);
  const [domainFilter, setDomainFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [savingItemId, setSavingItemId] = useState<string | null>(null);
  const [loadingRubric, setLoadingRubric] = useState(false);

  // Work curve state (OC 3)
  const [curveDate, setCurveDate] = useState(localIsoDate());
  const [curveEntries, setCurveEntries] = useState<WorkCurveRow[]>([]);
  const [loadingCurve, setLoadingCurve] = useState(false);
  const [wcInterval, setWcInterval] = useState<string>("09:00");
  const [wcChoice, setWcChoice] = useState("ic");
  const [wcType, setWcType] = useState("iw");
  const [wcWork, setWcWork] = useState("WC");
  const [wcCompletion, setWcCompletion] = useState("i");
  const [wcPresentation, setWcPresentation] = useState("");
  const [wcActivity, setWcActivity] = useState("");
  const [wcSaving, setWcSaving] = useState(false);

  const loadRubric = useCallback(async () => {
    setLoadingRubric(true);
    try {
      const res = await fetch(`/api/ami/rubric/${encodeURIComponent(studentId)}`);
      if (res.ok) {
        const data = (await res.json()) as { items: RubricRow[] };
        setRubricItems(data.items);
      }
    } finally {
      setLoadingRubric(false);
    }
  }, [studentId]);

  const loadCurve = useCallback(async () => {
    setLoadingCurve(true);
    try {
      const res = await fetch(
        `/api/ami/work-curve?studentId=${encodeURIComponent(studentId)}&date=${encodeURIComponent(curveDate)}`
      );
      if (res.ok) {
        const data = (await res.json()) as { entries: WorkCurveRow[] };
        setCurveEntries(data.entries);
      }
    } finally {
      setLoadingCurve(false);
    }
  }, [studentId, curveDate]);

  useEffect(() => {
    void loadRubric();
  }, [loadRubric]);

  useEffect(() => {
    if (panelTab === "curve") {
      void loadCurve();
    }
  }, [panelTab, loadCurve]);

  async function setRubricScore(itemId: string, status: "NOT_YET" | "DEVELOPING" | "ABLE") {
    setSavingItemId(itemId);
    markAmiPanelSeen();
    setRubricItems((prev) =>
      prev.map((item) => (item.id === itemId ? { ...item, status } : item))
    );
    try {
      await fetch(`/api/ami/rubric/${encodeURIComponent(studentId)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemId, status }),
      });
    } finally {
      setSavingItemId(null);
    }
  }

  async function handleAddCurveEntry(e: React.FormEvent) {
    e.preventDefault();
    setWcSaving(true);
    try {
      const res = await fetch("/api/ami/work-curve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId,
          classroomId,
          date: curveDate,
          interval15m: wcInterval,
          choice: wcChoice || null,
          activityType: wcType || null,
          workLevel: wcWork,
          completion: wcCompletion || null,
          presentation: wcPresentation || null,
          activityLabel: wcActivity.trim() || null,
        }),
      });
      if (res.ok) {
        setWcActivity("");
        const idx = WORK_CURVE_INTERVALS.indexOf(wcInterval as (typeof WORK_CURVE_INTERVALS)[number]);
        if (idx >= 0 && idx < WORK_CURVE_INTERVALS.length - 1) {
          setWcInterval(WORK_CURVE_INTERVALS[idx + 1]);
        }
        await loadCurve();
      }
    } finally {
      setWcSaving(false);
    }
  }

  async function deleteCurveEntry(id: string) {
    await fetch(`/api/ami/work-curve/${encodeURIComponent(id)}`, { method: "DELETE" });
    await loadCurve();
  }

  const domains = useMemo(
    () => Array.from(new Set(rubricItems.map((i) => i.domain))),
    [rubricItems]
  );

  const filteredRubric = useMemo(
    () =>
      rubricItems.filter((item) => {
        if (domainFilter !== "ALL" && item.domain !== domainFilter) return false;
        if (statusFilter === "UNRATED" && item.status !== null) return false;
        if (statusFilter !== "ALL" && statusFilter !== "UNRATED" && item.status !== statusFilter) {
          return false;
        }
        return true;
      }),
    [rubricItems, domainFilter, statusFilter]
  );

  const ableCount = rubricItems.filter((i) => i.status === "ABLE").length;
  const devCount = rubricItems.filter((i) => i.status === "DEVELOPING").length;

  // SVG Work Curve coordinate helpers
  const workMetaByCode = new Map<string, (typeof AMI_WORK_CODES)[number]>(
    AMI_WORK_CODES.map((w) => [w.code, w])
  );
  const sortedCurve = useMemo(
    () => [...curveEntries].sort((a, b) => a.interval15m.localeCompare(b.interval15m)),
    [curveEntries]
  );
  const svgWidth = 640;
  const svgHeight = 190;
  const padX = 48;
  const padY = 24;
  const usableW = svgWidth - padX - 20;
  const usableH = svgHeight - padY - 30;
  const getX = (interval: string, idx: number, total: number) => {
    const slotIdx = WORK_CURVE_INTERVALS.indexOf(interval as (typeof WORK_CURVE_INTERVALS)[number]);
    if (slotIdx >= 0) {
      return padX + (slotIdx / Math.max(1, WORK_CURVE_INTERVALS.length - 1)) * usableW;
    }
    return padX + (idx / Math.max(1, total - 1)) * usableW;
  };
  const getY = (workLevel: string) => {
    const rank = workMetaByCode.get(workLevel)?.rank ?? 3;
    return padY + ((6 - rank) / 5) * usableH;
  };

  return (
    <section className="rounded-2xl bg-white border border-stone-200 overflow-hidden no-print">
      <div className="editorial-band-purple px-5 py-3.5 border-b border-stone-100 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-sage-900 flex items-center">
            AMI Observations: Rubric &amp; Work Curve
            {isAmiPanelNew && <NewBadge />}
          </h2>
          <p className="text-[11px] text-sage-700/85">
            {studentName} · OC 4 ({ableCount} Able · {devCount} Developing of {rubricItems.length}) · OC 3 Work Curve
          </p>
        </div>
        <div className="inline-flex rounded-lg bg-white border border-stone-200 p-0.5 text-xs">
          <button
            type="button"
            onClick={() => {
              setPanelTab("rubric");
              markAmiPanelSeen();
            }}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-semibold cursor-pointer ${
              panelTab === "rubric" ? "bg-[#5D1694] text-white" : "text-sage-700 hover:bg-stone-50"
            }`}
          >
            <CheckSquare className="h-3.5 w-3.5" />
            Rubric (39)
          </button>
          <button
            type="button"
            onClick={() => {
              setPanelTab("curve");
              markAmiPanelSeen();
            }}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-semibold cursor-pointer ${
              panelTab === "curve" ? "bg-[#5D1694] text-white" : "text-sage-700 hover:bg-stone-50"
            }`}
          >
            <Activity className="h-3.5 w-3.5" />
            Work Curve
          </button>
        </div>
      </div>

      {panelTab === "rubric" ? (
        <div className="p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setDomainFilter("ALL")}
                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold border cursor-pointer ${
                  domainFilter === "ALL"
                    ? "bg-[#5D1694] text-white border-[#5D1694]"
                    : "bg-stone-50 text-sage-800 border-stone-200"
                }`}
              >
                All Domains
              </button>
              {domains.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDomainFilter(d)}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-semibold border cursor-pointer ${
                    domainFilter === d
                      ? "bg-[#5D1694] text-white border-[#5D1694]"
                      : "bg-stone-50 text-sage-800 border-stone-200"
                  }`}
                >
                  {d.replace(" Development", "")}
                </button>
              ))}
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg bg-stone-50 border border-stone-200 px-2.5 py-1 text-xs font-medium text-sage-900"
            >
              <option value="ALL">All statuses</option>
              <option value="ABLE">Able</option>
              <option value="DEVELOPING">Developing</option>
              <option value="NOT_YET">Not Yet</option>
              <option value="UNRATED">Unrated</option>
            </select>
          </div>

          {loadingRubric ? (
            <p className="text-xs text-sage-700 py-4 text-center">Loading 39-item rubric...</p>
          ) : (
            <div className="divide-y divide-stone-100 max-h-[420px] overflow-y-auto border border-stone-200 rounded-xl">
              {filteredRubric.map((item) => (
                <div
                  key={item.id}
                  className="px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 hover:bg-stone-50/50"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded bg-stone-100 px-1.5 py-0.5 text-[10px] font-mono font-semibold text-sage-800">
                        {item.id}
                      </span>
                      <span className="text-[10px] font-medium text-sage-700">
                        {item.domain} · {item.subdomain}
                      </span>
                    </div>
                    <p className="text-xs font-medium text-sage-900 mt-0.5 leading-snug">
                      {item.description}
                    </p>
                  </div>
                  <div className="inline-flex items-center gap-1 shrink-0">
                    {AMI_RUBRIC_STATUSES.map((opt) => {
                      const active = item.status === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          disabled={savingItemId === item.id}
                          onClick={() => void setRubricScore(item.id, opt.value)}
                          className={`rounded-lg border px-2 py-1 text-[10px] font-semibold transition-colors cursor-pointer ${
                            active
                              ? `${opt.cls} ring-1 ring-current`
                              : "bg-white border-stone-200 text-stone-500 hover:bg-stone-50"
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-sage-800">
              Cycle Date
              <input
                type="date"
                value={curveDate}
                onChange={(e) => setCurveDate(e.target.value || localIsoDate())}
                className="rounded-lg bg-stone-50 border border-stone-200 px-2.5 py-1 text-xs"
              />
            </label>
            <span className="text-[11px] text-sage-700">
              DC (Deep Conc.) → WC → wd → sd → d → u (Uncontrollable)
            </span>
          </div>

          {/* SVG Montessori Work Curve Chart */}
          <div className="rounded-xl bg-stone-50/70 border border-stone-200 p-3 overflow-x-auto">
            <svg viewBox={`0 0 ${svgWidth} ${svgHeight}`} className="w-full min-w-[460px] h-44">
              {AMI_WORK_CODES.map((w) => {
                const y = getY(w.code);
                return (
                  <g key={w.code}>
                    <line x1={padX} y1={y} x2={svgWidth - 20} y2={y} stroke="#E5E7EB" strokeDasharray="3 3" />
                    <text x={padX - 8} y={y + 4} textAnchor="end" fontSize="10" fontWeight="600" fill="#4B5563">
                      {w.code}
                    </text>
                  </g>
                );
              })}
              {sortedCurve.length > 1 && (
                <polyline
                  fill="none"
                  stroke="#5D1694"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={sortedCurve
                    .map((en, i) => `${getX(en.interval15m, i, sortedCurve.length)},${getY(en.workLevel)}`)
                    .join(" ")}
                />
              )}
              {sortedCurve.map((en, i) => {
                const cx = getX(en.interval15m, i, sortedCurve.length);
                const cy = getY(en.workLevel);
                const color = workMetaByCode.get(en.workLevel)?.dot ?? "#5D1694";
                return (
                  <g key={en.id}>
                    <circle cx={cx} cy={cy} r="5.5" fill={color} stroke="#FFFFFF" strokeWidth="2" />
                    <text x={cx} y={svgHeight - 8} textAnchor="middle" fontSize="9" fill="#6B7280">
                      {en.interval15m}
                    </text>
                  </g>
                );
              })}
              {sortedCurve.length === 0 && (
                <text x={svgWidth / 2} y={svgHeight / 2} textAnchor="middle" fontSize="12" fill="#9CA3AF">
                  Log a 15-minute interval below to plot the work curve
                </text>
              )}
            </svg>
          </div>

          {/* Quick 15-Min Logger */}
          <form onSubmit={(e) => void handleAddCurveEntry(e)} className="rounded-xl bg-stone-50 border border-stone-200 p-3 space-y-2.5">
            <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
              <select value={wcInterval} onChange={(e) => setWcInterval(e.target.value)} className="rounded-lg bg-white border border-stone-200 px-2 py-1.5 text-xs">
                {WORK_CURVE_INTERVALS.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
              <select value={wcWork} onChange={(e) => setWcWork(e.target.value)} className="rounded-lg bg-white border border-stone-200 px-2 py-1.5 text-xs font-semibold">
                {AMI_WORK_CODES.map((w) => (
                  <option key={w.code} value={w.code}>{w.code} · {w.label}</option>
                ))}
              </select>
              <select value={wcChoice} onChange={(e) => setWcChoice(e.target.value)} className="rounded-lg bg-white border border-stone-200 px-2 py-1.5 text-xs">
                <option value="">Choice…</option>
                {AMI_CHOICE_CODES.map((c) => (
                  <option key={c.code} value={c.code}>{c.code} · {c.short}</option>
                ))}
              </select>
              <select value={wcType} onChange={(e) => setWcType(e.target.value)} className="rounded-lg bg-white border border-stone-200 px-2 py-1.5 text-xs">
                <option value="">Type…</option>
                {AMI_TYPE_CODES.map((t) => (
                  <option key={t.code} value={t.code}>{t.code} · {t.short}</option>
                ))}
              </select>
              <select value={wcCompletion} onChange={(e) => setWcCompletion(e.target.value)} className="rounded-lg bg-white border border-stone-200 px-2 py-1.5 text-xs">
                <option value="">Completion…</option>
                {AMI_COMPLETION_CODES.map((c) => (
                  <option key={c.code} value={c.code}>{c.code} · {c.short}</option>
                ))}
              </select>
              <select value={wcPresentation} onChange={(e) => setWcPresentation(e.target.value)} className="rounded-lg bg-white border border-stone-200 px-2 py-1.5 text-xs">
                <option value="">Pres. (opt.)</option>
                {AMI_PRESENTATION_CODES.map((p) => (
                  <option key={p.code} value={p.code}>{p.code} · {p.short}</option>
                ))}
              </select>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={wcActivity}
                onChange={(e) => setWcActivity(e.target.value)}
                placeholder="Material / activity (optional, e.g., Pink Tower)"
                className="flex-1 rounded-lg bg-white border border-stone-200 px-3 py-1.5 text-xs"
              />
              <button
                type="submit"
                disabled={wcSaving}
                className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#5D1694] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#481278] disabled:opacity-50 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Log Slot
              </button>
            </div>
          </form>

          {loadingCurve ? (
            <p className="text-xs text-sage-700 text-center py-2">Loading work curve...</p>
          ) : (
            sortedCurve.length > 0 && (
              <div className="divide-y divide-stone-100 border border-stone-200 rounded-xl">
                {sortedCurve.map((en) => {
                  const badge = workMetaByCode.get(en.workLevel)?.badge ?? "bg-stone-100 text-stone-700 border-stone-200";
                  return (
                    <div key={en.id} className="px-3.5 py-2 flex items-center justify-between gap-2 text-xs">
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <span className="font-mono font-semibold text-sage-900">{en.interval15m}</span>
                        <span className={`rounded-md border px-2 py-0.5 text-[10px] font-bold ${badge}`}>
                          {en.workLevel}
                        </span>
                        {[en.choice, en.activityType, en.completion, en.presentation]
                          .filter(Boolean)
                          .map((code) => (
                            <span key={code} className="rounded bg-stone-100 px-1.5 py-0.5 text-[10px] font-mono text-sage-800">
                              {code}
                            </span>
                          ))}
                        {en.activityLabel && <span className="text-sage-900 font-medium truncate">{en.activityLabel}</span>}
                      </div>
                      <button
                        type="button"
                        onClick={() => void deleteCurveEntry(en.id)}
                        aria-label="Delete slot"
                        className="text-stone-400 hover:text-red-600 p-1 cursor-pointer shrink-0"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )
          )}
        </div>
      )}
    </section>
  );
}
