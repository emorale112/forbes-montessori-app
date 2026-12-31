import { useEffect, useState } from "react";
import { Heart, Lock, Sparkles } from "lucide-react";
import type { StudentDetailResponse, StudentSummary } from "../types.ts";

interface ParentPortalViewProps {
  students: StudentSummary[];
}

export function ParentPortalView({ students }: ParentPortalViewProps) {
  const [selectedId, setSelectedId] = useState<string>(students[0]?.id ?? "");
  const [detail, setDetail] = useState<StudentDetailResponse | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!selectedId && students[0]) {
      setSelectedId(students[0].id);
    }
  }, [students, selectedId]);

  useEffect(() => {
    if (!selectedId) return;
    let cancelled = false;
    setLoading(true);
    fetch(`/api/students/${encodeURIComponent(selectedId)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: StudentDetailResponse | null) => {
        if (!cancelled) setDetail(data);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedId]);

  // Strictly show PUBLISHED updates only in Parent View
  const publishedObservations = (detail?.observations ?? []).filter(
    (o) => o.visibility === "PUBLISHED"
  );

  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-[#5D1694] text-white p-5 sm:p-6 border-b-4 border-b-[#EDD015] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 shadow-xs">
        <div>
          <p className="inline-flex items-center gap-1.5 rounded-full bg-[#EDD015]/20 border border-[#EDD015]/50 px-2.5 py-0.5 text-[11px] font-semibold text-[#FDF7CC]">
            <Lock className="h-3 w-3 text-[#EDD015]" />
            Parent View Preview · Strictly Scoped to One Family
          </p>
          <h1 className="mt-2 text-2xl font-semibold">Individual Child Progress Portal</h1>
          <p className="mt-1 text-sm text-white/85">
            Internal guide notes and drafts are automatically hidden. Parents see only published moments and warm explanations of Montessori materials.
          </p>
        </div>
        <select
          value={selectedId}
          onChange={(e) => setSelectedId(e.target.value)}
          aria-label="Preview as parent of"
          className="rounded-xl bg-white text-sage-900 px-3 py-2 text-sm font-medium shrink-0"
        >
          {students.map((s) => (
            <option key={s.id} value={s.id}>
              {s.householdName} ({s.preferredName})
            </option>
          ))}
        </select>
      </div>

      {loading && !detail ? (
        <div className="rounded-2xl bg-white border border-stone-200 p-8 text-center text-sm text-sage-700">
          Loading family portal...
        </div>
      ) : detail ? (
        <div className="space-y-5">
          {/* Published Classroom Moments */}
          <section className="rounded-2xl bg-white border border-stone-200 p-5 space-y-3">
            <h2 className="text-base font-semibold text-sage-900 flex items-center gap-2">
              <Heart className="h-4 w-4 text-terracotta-500" />
              Moments Shared for {detail.student.preferredName}
            </h2>
            {publishedObservations.length === 0 ? (
              <p className="text-sm text-sage-700/75">
                No published updates yet. Internal notes stay private to guides.
              </p>
            ) : (
              <div className="space-y-3">
                {publishedObservations.map((obs) => (
                  <article
                    key={obs.id}
                    className="rounded-xl bg-stone-50 border border-stone-200 p-4 space-y-2"
                  >
                    <div className="flex items-center justify-between text-xs text-sage-700/80">
                      <span className="font-medium text-sage-800">
                        {obs.lesson ? `Work: ${obs.lesson.title}` : "Daily Classroom Moment"}
                      </span>
                      <span>
                        {new Date(obs.observedAt).toLocaleDateString("en-US", {
                          month: "long",
                          day: "numeric",
                        })}
                      </span>
                    </div>
                    <p className="text-sm text-sage-900 leading-relaxed">{obs.body}</p>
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
                              alt={m.caption ?? "Shared classroom photo"}
                              className="rounded-xl w-full h-40 object-cover border border-stone-200"
                            />
                          )
                        )}
                      </div>
                    )}
                    <div className="flex flex-wrap gap-1.5">
                      {obs.domains.map((domain) => (
                        <span
                          key={domain}
                          className="rounded-full bg-sage-100 text-sage-800 px-2.5 py-0.5 text-[11px] font-medium"
                        >
                          {domain}
                        </span>
                      ))}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          {/* Parent-Friendly Montessori Works */}
          <section className="rounded-2xl bg-white border border-stone-200 p-5 space-y-3">
            <h2 className="text-base font-semibold text-sage-900 flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-sage-800" />
              {detail.student.preferredName}&apos;s Montessori Journey
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {detail.progress.map((item) => (
                <div
                  key={item.curriculumItemId}
                  className="rounded-xl border border-stone-200 p-4 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-sage-900">{item.lesson.title}</p>
                      <p className="text-xs text-sage-700/80">{item.lesson.area}</p>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold shrink-0 ${
                        item.status === "MASTERED"
                          ? "bg-emerald-100 text-emerald-800"
                          : item.status === "PRACTICED"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-sky-50 text-sky-700"
                      }`}
                    >
                      {item.status === "MASTERED"
                        ? "Confident & Independent"
                        : item.status === "PRACTICED"
                        ? "Practicing"
                        : "Recently Introduced"}
                    </span>
                  </div>
                  {item.lesson.parentFriendlySummary && (
                    <p className="text-xs text-sage-900/80 leading-relaxed">
                      {item.lesson.parentFriendlySummary}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </section>
        </div>
      ) : null}
    </div>
  );
}
