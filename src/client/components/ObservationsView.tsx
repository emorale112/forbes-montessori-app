import { useEffect, useMemo, useState } from "react";
import { Lock, PenSquare, Search, Send, SlidersHorizontal } from "lucide-react";
import type { ObservationItem, ObservationVisibility, StudentSummary } from "../types.ts";

interface ObservationsViewProps {
  students: StudentSummary[];
  observations: ObservationItem[];
  domains: string[];
  onNewObservation: () => void;
  onOpenStudent: (id: string) => void;
  onObservationUpdated?: () => void;
}

const PAGE_SIZE = 20;

export function ObservationsView({
  students,
  observations,
  domains,
  onNewObservation,
  onOpenStudent,
  onObservationUpdated,
}: ObservationsViewProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [filterDomain, setFilterDomain] = useState<string>("");
  const [filterStudentId, setFilterStudentId] = useState<string>("");
  const [filterVisibility, setFilterVisibility] = useState<string>("");
  const [filterType, setFilterType] = useState<"ALL" | "GENERAL" | "LESSON">("ALL");
  const [filterAmiCode, setFilterAmiCode] = useState<string>("");
  const [mediaOnly, setMediaOnly] = useState(false);
  const [sortBy, setSortBy] = useState<"newest" | "oldest" | "media_first">("newest");
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [updatingObsId, setUpdatingObsId] = useState<string | null>(null);

  async function handleSetVisibility(obsId: string, nextVisibility: ObservationVisibility) {
    setUpdatingObsId(obsId);
    try {
      const res = await fetch(`/api/observations/${encodeURIComponent(obsId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ visibility: nextVisibility }),
      });
      if (res.ok) {
        onObservationUpdated?.();
      }
    } finally {
      setUpdatingObsId(null);
    }
  }

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [searchQuery, filterDomain, filterStudentId, filterVisibility, filterType, filterAmiCode, mediaOnly, sortBy]);

  const activeAdvancedCount = useMemo(() => {
    let n = 0;
    if (filterDomain) n += 1;
    if (filterStudentId) n += 1;
    if (filterType !== "ALL") n += 1;
    if (filterAmiCode) n += 1;
    if (mediaOnly) n += 1;
    if (sortBy !== "newest") n += 1;
    return n;
  }, [filterDomain, filterStudentId, filterType, filterAmiCode, mediaOnly, sortBy]);

  const hasFilters = Boolean(
    searchQuery.trim() ||
      filterDomain ||
      filterStudentId ||
      filterVisibility ||
      filterType !== "ALL" ||
      filterAmiCode ||
      mediaOnly ||
      sortBy !== "newest"
  );

  function clearFilters() {
    setSearchQuery("");
    setFilterDomain("");
    setFilterStudentId("");
    setFilterVisibility("");
    setFilterType("ALL");
    setFilterAmiCode("");
    setMediaOnly(false);
    setSortBy("newest");
  }

  const filteredObservations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = observations.filter((obs) => {
      if (filterDomain && !obs.domains.includes(filterDomain)) return false;
      if (filterStudentId && !(obs.students ?? []).some((s) => s.id === filterStudentId)) {
        return false;
      }
      if (filterVisibility === "PRIVATE") {
        if (obs.visibility === "PUBLISHED") return false;
      } else if (filterVisibility && obs.visibility !== filterVisibility) {
        return false;
      }
      if (filterType === "GENERAL" && obs.lesson) return false;
      if (filterType === "LESSON" && !obs.lesson) return false;
      if (filterAmiCode) {
        const c = obs.amiCodes;
        const vals = [c?.choice, c?.type, c?.work, c?.completion, c?.presentation].filter(Boolean);
        if (!vals.includes(filterAmiCode)) return false;
      }
      if (mediaOnly && (obs.media ?? []).length === 0) return false;
      if (q) {
        const studentNames = (obs.students ?? [])
          .map((s) => `${s.firstName} ${s.lastName} ${s.preferredName}`)
          .join(" ");
        const hay = `${obs.body} ${studentNames} ${obs.lesson?.title ?? ""} ${obs.domains.join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list];
    if (sortBy === "oldest") {
      sorted.sort((a, b) => a.observedAt.localeCompare(b.observedAt));
    } else if (sortBy === "media_first") {
      sorted.sort(
        (a, b) =>
          (b.media?.length ?? 0) - (a.media?.length ?? 0) ||
          b.observedAt.localeCompare(a.observedAt)
      );
    } else {
      sorted.sort((a, b) => b.observedAt.localeCompare(a.observedAt));
    }
    return sorted;
  }, [observations, searchQuery, filterDomain, filterStudentId, filterVisibility, filterType, filterAmiCode, mediaOnly, sortBy]);

  const visibleObservations = filteredObservations.slice(0, visibleCount);
  const remainingCount = Math.max(0, filteredObservations.length - visibleObservations.length);

  return (
    <div className="space-y-5">
      {/* Clean Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-sage-900">Observations</h1>
          <p className="text-sm text-sage-700/80">
            Search, filter, and review classroom notes and media across students and topics.
          </p>
        </div>
        <button
          type="button"
          onClick={onNewObservation}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#EDD015] px-4 py-2.5 text-sm font-semibold text-[#26133B] hover:bg-[#EBD859] shrink-0 cursor-pointer"
        >
          <PenSquare className="h-4 w-4" />
          New Observation
        </button>
      </div>

      {/* Calm Search + 3 Plain-English Tabs + Quiet "More" Toggle */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-sage-700/50 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search notes..."
              className="w-full rounded-xl bg-white border border-stone-200 pl-10 pr-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#5D1694]/20"
            />
          </div>
          <button
            type="button"
            onClick={() => setShowAdvancedFilters((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-medium transition-colors cursor-pointer shrink-0 ${
              showAdvancedFilters || activeAdvancedCount > 0
                ? "bg-[#F8F4FC] border-[#5D1694]/30 text-[#481278]"
                : "bg-white border-stone-200 text-sage-700 hover:bg-stone-50"
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            More
            {activeAdvancedCount > 0 && (
              <span className="rounded-full bg-[#5D1694] text-white px-1.5 text-[10px] font-bold">
                {activeAdvancedCount}
              </span>
            )}
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5 items-center">
          {[
            { value: "", label: "All" },
            { value: "PRIVATE", label: "Private" },
            { value: "PUBLISHED", label: "Shared with Parents" },
          ].map((pill) => {
            const isSelected =
              filterVisibility === pill.value ||
              (pill.value === "PRIVATE" &&
                (filterVisibility === "INTERNAL" || filterVisibility === "DRAFT_PARENTS"));
            return (
              <button
                key={pill.value || "all"}
                type="button"
                onClick={() => setFilterVisibility(pill.value)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  isSelected
                    ? "bg-sage-800 text-stone-50"
                    : "text-sage-700 hover:bg-stone-200/60"
                }`}
              >
                {pill.label}
              </button>
            );
          })}
          <span className="ml-auto text-xs text-sage-700/70">
            {filteredObservations.length} note{filteredObservations.length === 1 ? "" : "s"}
          </span>
        </div>

        {showAdvancedFilters && (
          <div className="rounded-2xl bg-white border border-stone-200 p-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-sage-700 mb-1">Sort</label>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                  className="w-full rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-xs text-sage-900"
                >
                  <option value="newest">Newest first</option>
                  <option value="oldest">Oldest first</option>
                  <option value="media_first">With photos first</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-sage-700 mb-1">Child</label>
                <select
                  value={filterStudentId}
                  onChange={(e) => setFilterStudentId(e.target.value)}
                  className="w-full rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-xs text-sage-900"
                >
                  <option value="">All children</option>
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.preferredName} {s.lastName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-sage-700 mb-1">Topic</label>
                <select
                  value={filterDomain}
                  onChange={(e) => setFilterDomain(e.target.value)}
                  className="w-full rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-xs text-sage-900"
                >
                  <option value="">All topics</option>
                  {domains.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-sage-700 mb-1">Type</label>
                <select
                  value={filterType}
                  onChange={(e) => setFilterType(e.target.value as typeof filterType)}
                  className="w-full rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-xs text-sage-900"
                >
                  <option value="ALL">All notes</option>
                  <option value="GENERAL">General notes</option>
                  <option value="LESSON">Lesson notes</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-stone-100">
              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex items-center gap-1.5 text-xs text-sage-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={mediaOnly}
                    onChange={(e) => setMediaOnly(e.target.checked)}
                    className="rounded border-stone-300 text-[#5D1694]"
                  />
                  Photos &amp; videos only
                </label>
                <select
                  value={filterAmiCode}
                  onChange={(e) => setFilterAmiCode(e.target.value)}
                  aria-label="Filter by AMI code"
                  className="rounded-lg bg-stone-50 border border-stone-200 px-2.5 py-1 text-xs text-sage-800"
                >
                  <option value="">AMI Code: Any</option>
                  <option value="DC">DC · Deep Conc.</option>
                  <option value="WC">WC · Working Conc.</option>
                  <option value="wd">wd · Distracted</option>
                  <option value="ic">ic · Indep. Choice</option>
                  <option value="gc">gc · Guided Choice</option>
                  <option value="1">1 · First Pres.</option>
                  <option value="rp">rp · Re-pres.</option>
                  <option value="poi">poi · Point of Interest</option>
                </select>
                <select
                  value={filterVisibility}
                  onChange={(e) => setFilterVisibility(e.target.value)}
                  aria-label="Filter by exact status"
                  className="rounded-lg bg-stone-50 border border-stone-200 px-2.5 py-1 text-xs text-sage-800"
                >
                  <option value="">Status: Any</option>
                  <option value="PRIVATE">All private</option>
                  <option value="INTERNAL">Internal only</option>
                  <option value="DRAFT_PARENTS">Drafts only</option>
                  <option value="PUBLISHED">Shared with parents</option>
                </select>
              </div>

              {hasFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="text-xs font-medium text-[#5D1694] hover:underline cursor-pointer"
                >
                  Reset
                </button>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Observations Feed */}
      {filteredObservations.length === 0 ? (
        <div className="rounded-2xl bg-white border border-stone-200 p-10 text-center space-y-3">
          <p className="text-base font-semibold text-sage-900">
            {hasFilters ? "No observations match your filters" : "No observations logged yet"}
          </p>
          <p className="text-sm text-sage-700/80">
            {hasFilters
              ? "Try clearing filters or searching a different keyword."
              : "Click New Observation above to log your first classroom note."}
          </p>
          {hasFilters ? (
            <button
              type="button"
              onClick={clearFilters}
              className="rounded-xl border border-stone-300 bg-white px-4 py-2 text-xs font-semibold text-sage-800 hover:bg-stone-50 cursor-pointer"
            >
              Clear Filters
            </button>
          ) : (
            <button
              type="button"
              onClick={onNewObservation}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#5D1694] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#481278] cursor-pointer"
            >
              <PenSquare className="h-4 w-4" />
              New Observation
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {visibleObservations.map((obs) => (
            <article
              key={obs.id}
              className={`rounded-2xl bg-white border border-stone-200 p-4 space-y-2.5 ${
                obs.visibility === "PUBLISHED"
                  ? "editorial-obs-published"
                  : obs.visibility === "DRAFT_PARENTS"
                  ? "editorial-obs-draft"
                  : "editorial-obs-internal"
              }`}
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
                <div className="flex flex-wrap items-center gap-2">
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
                  {obs.visibility !== "PUBLISHED" ? (
                    <button
                      type="button"
                      disabled={updatingObsId === obs.id}
                      onClick={() => void handleSetVisibility(obs.id, "PUBLISHED")}
                      className="inline-flex items-center gap-1 rounded-full bg-[#5D1694] px-2.5 py-0.5 text-[10px] font-semibold text-white hover:bg-[#481278] disabled:opacity-50 cursor-pointer"
                    >
                      <Send className="h-2.5 w-2.5" />
                      {updatingObsId === obs.id ? "Saving..." : "Publish to Parents"}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={updatingObsId === obs.id}
                      onClick={() => void handleSetVisibility(obs.id, "INTERNAL")}
                      className="inline-flex items-center gap-1 rounded-full border border-stone-200 bg-white px-2.5 py-0.5 text-[10px] font-medium text-sage-700 hover:bg-stone-100 disabled:opacity-50 cursor-pointer"
                    >
                      <Lock className="h-2.5 w-2.5" />
                      Make Internal
                    </button>
                  )}
                  <span className="text-sage-700/70">
                    {new Date(obs.observedAt).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                    })}
                  </span>
                </div>
              </div>
              <p className="text-sm text-sage-900/85 leading-relaxed">{obs.body}</p>
              {obs.amiCodes &&
                (obs.amiCodes.choice ||
                  obs.amiCodes.type ||
                  obs.amiCodes.work ||
                  obs.amiCodes.completion ||
                  obs.amiCodes.presentation ||
                  obs.amiCodes.startTime ||
                  obs.amiCodes.followUp ||
                  obs.amiCodes.reflections) && (
                  <div className="rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 space-y-1 text-[11px] text-sage-800">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {[
                        obs.amiCodes.choice,
                        obs.amiCodes.type,
                        obs.amiCodes.work,
                        obs.amiCodes.completion,
                        obs.amiCodes.presentation,
                      ]
                        .filter(Boolean)
                        .map((code) => (
                          <button
                            key={code}
                            type="button"
                            onClick={() => setFilterAmiCode(code === filterAmiCode ? "" : String(code))}
                            className="rounded bg-white border border-stone-200 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#5D1694] cursor-pointer"
                          >
                            {code}
                          </button>
                        ))}
                      {(obs.amiCodes.startTime || obs.amiCodes.endTime) && (
                        <span className="text-sage-700 font-mono">
                          {obs.amiCodes.startTime ?? ""}
                          {obs.amiCodes.endTime ? `–${obs.amiCodes.endTime}` : ""}
                        </span>
                      )}
                    </div>
                    {obs.amiCodes.followUp && (
                      <p><strong>Follow-up:</strong> {obs.amiCodes.followUp}</p>
                    )}
                    {obs.amiCodes.reflections && (
                      <p><strong>Reflection:</strong> {obs.amiCodes.reflections}</p>
                    )}
                  </div>
                )}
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
              {obs.domains.length > 0 && (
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
              )}
            </article>
          ))}

          {remainingCount > 0 && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                className="rounded-xl bg-white border border-stone-300 px-5 py-2.5 text-xs font-semibold text-sage-800 hover:bg-[#F8F4FC] hover:border-[#5D1694]/30 cursor-pointer"
              >
                Show More Observations ({remainingCount} remaining)
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
