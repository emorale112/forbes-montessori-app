import { useEffect, useMemo, useState } from "react";
import { Lock, PenSquare, Search, Send, X } from "lucide-react";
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
  }, [searchQuery, filterDomain, filterStudentId, filterVisibility]);

  const hasFilters = Boolean(
    searchQuery.trim() || filterDomain || filterStudentId || filterVisibility
  );

  function clearFilters() {
    setSearchQuery("");
    setFilterDomain("");
    setFilterStudentId("");
    setFilterVisibility("");
  }

  const filteredObservations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return observations.filter((obs) => {
      if (filterDomain && !obs.domains.includes(filterDomain)) return false;
      if (filterStudentId && !(obs.students ?? []).some((s) => s.id === filterStudentId)) {
        return false;
      }
      if (filterVisibility && obs.visibility !== filterVisibility) return false;
      if (q) {
        const studentNames = (obs.students ?? [])
          .map((s) => `${s.firstName} ${s.lastName} ${s.preferredName}`)
          .join(" ");
        const hay = `${obs.body} ${studentNames} ${obs.lesson?.title ?? ""} ${obs.domains.join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [observations, searchQuery, filterDomain, filterStudentId, filterVisibility]);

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

      {/* Search & Filter Bar */}
      <section className="rounded-2xl bg-white border border-stone-200 p-4 space-y-3">
        <div className="relative">
          <Search className="h-4 w-4 text-sage-700/60 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search notes, student names, lessons, or topics..."
            className="w-full rounded-xl bg-stone-50 border border-stone-200 pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#5D1694]/25"
          />
        </div>

        <div className="flex flex-wrap gap-2 items-center">
          <select
            value={filterStudentId}
            onChange={(e) => setFilterStudentId(e.target.value)}
            aria-label="Filter by student"
            className="rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-xs font-medium text-sage-900"
          >
            <option value="">All Children</option>
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.preferredName} {s.lastName}
              </option>
            ))}
          </select>

          <select
            value={filterDomain}
            onChange={(e) => setFilterDomain(e.target.value)}
            aria-label="Filter by developmental topic"
            className="rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-xs font-medium text-sage-900"
          >
            <option value="">All Topics</option>
            {domains.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          <select
            value={filterVisibility}
            onChange={(e) => setFilterVisibility(e.target.value)}
            aria-label="Filter by visibility"
            className="rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-xs font-medium text-sage-900"
          >
            <option value="">All Visibility</option>
            <option value="PUBLISHED">Published</option>
            <option value="DRAFT_PARENTS">Draft for Parents</option>
            <option value="INTERNAL">Internal Only</option>
          </select>

          {hasFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1 rounded-xl border border-stone-200 bg-white px-2.5 py-2 text-xs font-medium text-sage-700 hover:bg-stone-100 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
              Clear filters
            </button>
          )}

          <span className="ml-auto text-xs text-sage-700/80">
            Showing {visibleObservations.length} of {filteredObservations.length}
          </span>
        </div>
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
