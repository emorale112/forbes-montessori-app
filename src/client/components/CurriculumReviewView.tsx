import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowRightLeft, Check, Flag, RotateCcw, Search } from "lucide-react";
import type { CurriculumItem, Program } from "../types.ts";

interface ReviewFlag {
  curriculumItemId: string;
  status: "CONFIRMED" | "MOVE_SUGGESTED" | "FLAG_EDIT";
  suggestedProgramId: string | null;
  note: string | null;
  reviewedByName: string | null;
  updatedAt: string;
}

interface CurriculumReviewViewProps {
  items: CurriculumItem[];
  programs: Program[];
  isAdmin: boolean;
  onApplied: () => void;
}

export function CurriculumReviewView({
  items,
  programs,
  isAdmin,
  onApplied,
}: CurriculumReviewViewProps) {
  const [flags, setFlags] = useState<Map<string, ReviewFlag>>(new Map());
  const [levelFilter, setLevelFilter] = useState<string>("ALL");
  const [areaFilter, setAreaFilter] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [sortBy, setSortBy] = useState<"level" | "album" | "title" | "area" | "status">("level");
  const [query, setQuery] = useState("");
  const [activeActionId, setActiveActionId] = useState<string | null>(null);
  const [actionMode, setActionMode] = useState<"MOVE_SUGGESTED" | "FLAG_EDIT" | null>(null);
  const [draftProgramId, setDraftProgramId] = useState<string>("");
  const [draftNote, setDraftNote] = useState<string>("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  function flash(msg: string) {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2500);
  }

  const loadFlags = useCallback(async () => {
    const res = await fetch("/api/ami/curriculum-review");
    if (res.ok) {
      const data = (await res.json()) as { flags: ReviewFlag[] };
      const map = new Map<string, ReviewFlag>();
      for (const f of data.flags) map.set(f.curriculumItemId, f);
      setFlags(map);
    }
  }, []);

  useEffect(() => {
    void loadFlags();
  }, [loadFlags]);

  const programMap = useMemo(
    () => new Map(programs.map((p) => [p.id, p.name])),
    [programs]
  );

  const levelCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of items) {
      const key = item.programId ?? "UNASSIGNED";
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return counts;
  }, [items]);

  const areas = useMemo(
    () => Array.from(new Set(items.map((i) => i.area))).sort(),
    [items]
  );

  const statusCounts = useMemo(() => {
    let confirmed = 0;
    let move = 0;
    let flagged = 0;
    for (const item of items) {
      const st = flags.get(item.id)?.status;
      if (st === "CONFIRMED") confirmed += 1;
      else if (st === "MOVE_SUGGESTED") move += 1;
      else if (st === "FLAG_EDIT") flagged += 1;
    }
    return { confirmed, move, flagged };
  }, [items, flags]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = items.filter((item) => {
      if (levelFilter === "UNASSIGNED" && item.programId !== null) return false;
      if (levelFilter !== "ALL" && levelFilter !== "UNASSIGNED" && item.programId !== levelFilter) {
        return false;
      }
      if (areaFilter && item.area !== areaFilter) return false;
      const st = flags.get(item.id)?.status ?? "UNREVIEWED";
      if (statusFilter !== "ALL" && st !== statusFilter) return false;
      if (q) {
        const hay = `${item.title} ${item.album ?? ""} ${item.area} ${flags.get(item.id)?.note ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list];
    const progName = (pId: string | null) =>
      pId ? programMap.get(pId) ?? pId : "Unassigned";

    sorted.sort((a, b) => {
      if (sortBy === "album") {
        return (a.album ?? "").localeCompare(b.album ?? "") || a.title.localeCompare(b.title);
      }
      if (sortBy === "title") return a.title.localeCompare(b.title);
      if (sortBy === "area") {
        return a.area.localeCompare(b.area) || (a.album ?? "").localeCompare(b.album ?? "");
      }
      if (sortBy === "status") {
        const rank = (id: string) => {
          const s = flags.get(id)?.status;
          if (s === "MOVE_SUGGESTED") return 0;
          if (s === "FLAG_EDIT") return 1;
          if (!s) return 2;
          return 3;
        };
        return rank(a.id) - rank(b.id) || a.title.localeCompare(b.title);
      }
      return (
        progName(a.programId).localeCompare(progName(b.programId)) ||
        a.area.localeCompare(b.area) ||
        (a.album ?? "").localeCompare(b.album ?? "") ||
        a.title.localeCompare(b.title)
      );
    });
    return sorted;
  }, [items, flags, levelFilter, areaFilter, statusFilter, sortBy, query, programMap]);

  async function saveFlag(
    curriculumItemId: string,
    status: "CONFIRMED" | "MOVE_SUGGESTED" | "FLAG_EDIT",
    suggestedProgramId?: string | null,
    note?: string | null
  ) {
    setBusyId(curriculumItemId);
    try {
      const res = await fetch("/api/ami/curriculum-review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          curriculumItemId,
          status,
          suggestedProgramId: suggestedProgramId ?? null,
          note: note ?? null,
        }),
      });
      if (res.ok) {
        setActiveActionId(null);
        setActionMode(null);
        setDraftNote("");
        await loadFlags();
        flash(
          status === "CONFIRMED"
            ? "Marked confirmed."
            : status === "MOVE_SUGGESTED"
            ? "Suggested move saved & added to To-Do list for Admin approval!"
            : "Flagged for edit & added to To-Do list for Admin review!"
        );
      }
    } finally {
      setBusyId(null);
    }
  }

  async function clearFlag(itemId: string) {
    setBusyId(itemId);
    try {
      const res = await fetch(`/api/ami/curriculum-review/${encodeURIComponent(itemId)}`, {
        method: "DELETE",
      });
      if (res.ok) {
        await loadFlags();
        flash("Review flag cleared.");
      }
    } finally {
      setBusyId(null);
    }
  }

  async function applyMove(itemId: string, programId?: string | null) {
    setBusyId(itemId);
    try {
      const res = await fetch(`/api/ami/curriculum-review/${encodeURIComponent(itemId)}/apply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(programId !== undefined ? { programId } : {}),
      });
      if (res.ok) {
        await loadFlags();
        onApplied();
        flash("Lesson moved to new level!");
      }
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="space-y-4">
      <div className="rounded-2xl bg-[#FEF9E7] border border-[#FDE68A] px-4 py-3 text-xs text-[#92400E] flex flex-wrap items-center justify-between gap-2">
        <div>
          <strong>Temporary Lead Curriculum Audit (Open to All Guides):</strong> Confirm lessons, suggest moves, or flag edits — nothing moves until an Admin approves.{" "}
          {isAdmin
            ? "Suggested moves & flags automatically appear on your To-Do list and can be applied in 1 click here."
            : "Any move suggestion or flag is automatically placed on the To-Do list for Admin approval."}
        </div>
        <div className="flex flex-wrap items-center gap-2 font-semibold">
          <span className="text-emerald-800">{statusCounts.confirmed} confirmed</span>
          <span>·</span>
          <span className="text-[#5D1694]">{statusCounts.move} move suggested</span>
          <span>·</span>
          <span className="text-amber-800">{statusCounts.flagged} flagged</span>
        </div>
      </div>

      {toast && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2 text-xs font-semibold text-emerald-800">
          {toast}
        </div>
      )}

      {/* Level Summary Pills */}
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => setLevelFilter("ALL")}
          className={`rounded-full px-3 py-1.5 text-xs font-semibold border cursor-pointer ${
            levelFilter === "ALL"
              ? "bg-[#5D1694] text-white border-[#5D1694]"
              : "bg-white text-sage-800 border-stone-200 hover:bg-stone-50"
          }`}
        >
          All Levels ({items.length})
        </button>
        {programs.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setLevelFilter(p.id)}
            className={`rounded-full px-3 py-1.5 text-xs font-semibold border cursor-pointer ${
              levelFilter === p.id
                ? "bg-[#5D1694] text-white border-[#5D1694]"
                : "bg-white text-sage-800 border-stone-200 hover:bg-stone-50"
            }`}
          >
            {p.name} ({levelCounts.get(p.id) ?? 0})
          </button>
        ))}
        {(levelCounts.get("UNASSIGNED") ?? 0) > 0 && (
          <button
            type="button"
            onClick={() => setLevelFilter("UNASSIGNED")}
            className={`rounded-full px-3 py-1.5 text-xs font-semibold border cursor-pointer ${
              levelFilter === "UNASSIGNED"
                ? "bg-[#5D1694] text-white border-[#5D1694]"
                : "bg-white text-sage-800 border-stone-200"
            }`}
          >
            Unassigned ({levelCounts.get("UNASSIGNED")})
          </button>
        )}
      </div>

      {/* Filters & Sort */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
        <div className="relative">
          <Search className="h-3.5 w-3.5 text-sage-700/60 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search lesson, album, or note..."
            className="w-full rounded-xl bg-white border border-stone-200 pl-8 pr-3 py-2 text-xs"
          />
        </div>
        <select
          value={areaFilter}
          onChange={(e) => setAreaFilter(e.target.value)}
          className="rounded-xl bg-white border border-stone-200 px-3 py-2 text-xs"
        >
          <option value="">All Subject Areas</option>
          {areas.map((a) => (
            <option key={a} value={a}>{a}</option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl bg-white border border-stone-200 px-3 py-2 text-xs"
        >
          <option value="ALL">Status: All</option>
          <option value="UNREVIEWED">Unreviewed</option>
          <option value="MOVE_SUGGESTED">Needs Move</option>
          <option value="FLAG_EDIT">Flagged for Edit</option>
          <option value="CONFIRMED">Confirmed</option>
        </select>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
          className="rounded-xl bg-white border border-stone-200 px-3 py-2 text-xs"
        >
          <option value="level">Sort: Level → Area → Album</option>
          <option value="album">Sort: Album A–Z</option>
          <option value="area">Sort: Subject Area A–Z</option>
          <option value="title">Sort: Title A–Z</option>
          <option value="status">Sort: Review Status</option>
        </select>
      </div>

      {/* Audit Table */}
      <div className="rounded-2xl bg-white border border-stone-200 overflow-x-auto">
        <table className="min-w-[780px] w-full text-xs border-collapse">
          <thead>
            <tr className="bg-stone-50 border-b border-stone-200 text-left text-sage-800">
              <th className="px-4 py-2.5 font-semibold">Lesson &amp; Album ({filtered.length})</th>
              <th className="px-3 py-2.5 font-semibold">Current Level</th>
              <th className="px-3 py-2.5 font-semibold">Subject Area</th>
              <th className="px-4 py-2.5 font-semibold text-right">Review &amp; Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {filtered.map((item) => {
              const flag = flags.get(item.id);
              const isActionOpen = activeActionId === item.id;
              return (
                <tr key={item.id} className="align-top hover:bg-stone-50/40">
                  <td className="px-4 py-2.5">
                    <p className="font-semibold text-sage-900">{item.title}</p>
                    <p className="text-[11px] text-sage-700">{item.album || "No album"}</p>
                    {flag && (
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            flag.status === "CONFIRMED"
                              ? "bg-emerald-100 text-emerald-800"
                              : flag.status === "MOVE_SUGGESTED"
                              ? "bg-purple-100 text-[#5D1694]"
                              : "bg-amber-100 text-amber-900"
                          }`}
                        >
                          {flag.status === "CONFIRMED"
                            ? "Confirmed"
                            : flag.status === "MOVE_SUGGESTED"
                            ? `Move → ${flag.suggestedProgramId ? programMap.get(flag.suggestedProgramId) ?? flag.suggestedProgramId : "TBD"}`
                            : "Flagged for Edit"}
                        </span>
                        {flag.note && <span className="text-[11px] text-sage-800">&ldquo;{flag.note}&rdquo;</span>}
                        {flag.reviewedByName && (
                          <span className="text-[10px] text-stone-400">by {flag.reviewedByName}</span>
                        )}
                      </div>
                    )}
                    {isActionOpen && (
                      <div className="mt-2 rounded-xl bg-stone-50 border border-stone-200 p-2.5 flex flex-wrap items-center gap-2">
                        {actionMode === "MOVE_SUGGESTED" && (
                          <select
                            value={draftProgramId}
                            onChange={(e) => setDraftProgramId(e.target.value)}
                            className="rounded-lg bg-white border border-stone-200 px-2 py-1 text-xs"
                          >
                            {programs.map((p) => (
                              <option key={p.id} value={p.id}>{p.name}</option>
                            ))}
                          </select>
                        )}
                        <input
                          type="text"
                          value={draftNote}
                          onChange={(e) => setDraftNote(e.target.value)}
                          placeholder={actionMode === "MOVE_SUGGESTED" ? "Why move? (optional)" : "What needs editing? (optional)"}
                          className="flex-1 min-w-[160px] rounded-lg bg-white border border-stone-200 px-2.5 py-1 text-xs"
                        />
                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() =>
                            void saveFlag(
                              item.id,
                              actionMode!,
                              actionMode === "MOVE_SUGGESTED" ? draftProgramId : null,
                              draftNote
                            )
                          }
                          className="rounded-lg bg-[#5D1694] px-2.5 py-1 text-[11px] font-semibold text-white cursor-pointer"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveActionId(null);
                            setActionMode(null);
                          }}
                          className="text-[11px] text-sage-700 cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    {isAdmin ? (
                      <select
                        value={item.programId ?? ""}
                        disabled={busyId === item.id}
                        onChange={(e) => void applyMove(item.id, e.target.value || null)}
                        aria-label={`Change level for ${item.title}`}
                        className="rounded-lg bg-stone-50 border border-stone-200 px-2 py-1 text-xs font-medium text-sage-900"
                      >
                        <option value="">Unassigned</option>
                        {programs.map((p) => (
                          <option key={p.id} value={p.id}>{p.name}</option>
                        ))}
                      </select>
                    ) : (
                      <span className="rounded-full bg-stone-100 text-sage-800 px-2.5 py-0.5 text-[11px] font-medium">
                        {item.programId ? programMap.get(item.programId) ?? item.programId : "Unassigned"}
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-sage-700 max-w-[200px]">{item.area}</td>
                  <td className="px-4 py-2.5 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      {isAdmin && flag?.status === "MOVE_SUGGESTED" && flag.suggestedProgramId && (
                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() => void applyMove(item.id, flag.suggestedProgramId)}
                          className="rounded-lg bg-[#5D1694] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#481278] cursor-pointer"
                        >
                          Apply Move Now
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => void saveFlag(item.id, "CONFIRMED")}
                        title="Confirm correct"
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                      >
                        <Check className="h-3 w-3" /> Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveActionId(item.id);
                          setActionMode("MOVE_SUGGESTED");
                          setDraftProgramId(
                            programs.find((p) => p.id !== item.programId)?.id ?? programs[0]?.id ?? ""
                          );
                          setDraftNote(flag?.note ?? "");
                        }}
                        title="Suggest moving to another level"
                        className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-2 py-1 text-[11px] font-medium text-sage-800 hover:bg-stone-50 cursor-pointer"
                      >
                        <ArrowRightLeft className="h-3 w-3" /> Move?
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveActionId(item.id);
                          setActionMode("FLAG_EDIT");
                          setDraftNote(flag?.note ?? "");
                        }}
                        title="Flag for edit or duplicate"
                        className="rounded-lg border border-stone-200 bg-white p-1 text-amber-700 hover:bg-amber-50 cursor-pointer"
                      >
                        <Flag className="h-3 w-3" />
                      </button>
                      {flag && (
                        <button
                          type="button"
                          onClick={() => void clearFlag(item.id)}
                          title="Clear review flag"
                          className="rounded-lg border border-stone-200 bg-white p-1 text-stone-400 hover:text-sage-800 cursor-pointer"
                        >
                          <RotateCcw className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
