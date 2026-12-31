import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  Baby,
  BookOpen,
  CalendarDays,
  CheckSquare,
  ClipboardCheck,
  Download,
  LogIn,
  Mail,
  PenSquare,
  Pill,
  Printer,
  RefreshCw,
  Users,
} from "lucide-react";
import type { LiveActivityEvent, StaffActivityResponse } from "../types.ts";

function centralToday(): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Chicago",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

function formatCtTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-US", {
    timeZone: "America/Chicago",
    hour: "numeric",
    minute: "2-digit",
  });
}

const EVENT_META: Record<
  LiveActivityEvent["type"],
  { label: string; badgeStyle: string; icon: typeof Activity }
> = {
  LOGIN: {
    label: "Sign-Ins",
    badgeStyle: "bg-emerald-100 text-emerald-800",
    icon: LogIn,
  },
  OBSERVATION: {
    label: "Observations",
    badgeStyle: "bg-[#5D1694]/10 text-[#481278]",
    icon: PenSquare,
  },
  CHECKLIST: {
    label: "Checklists",
    badgeStyle: "bg-sky-100 text-sky-800",
    icon: ClipboardCheck,
  },
  CARE_LOG: {
    label: "Care Logs",
    badgeStyle: "bg-amber-100 text-amber-900",
    icon: Baby,
  },
  MEDICATION: {
    label: "Medications",
    badgeStyle: "bg-red-100 text-red-800",
    icon: Pill,
  },
  MESSAGE: {
    label: "Messages",
    badgeStyle: "bg-indigo-100 text-indigo-800",
    icon: Mail,
  },
};

type FeedFilter = "ALL" | LiveActivityEvent["type"];

export function AdminActivityView({ uiTheme = "editorial" }: { uiTheme?: "editorial" | "classic" } = {}) {
  const isEditorial = uiTheme === "editorial";
  const [date, setDate] = useState<string>(() => centralToday());
  const [data, setData] = useState<StaffActivityResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const [filterType, setFilterType] = useState<FeedFilter>("ALL");
  const [filterStaffId, setFilterStaffId] = useState<string>("");

  const loadActivity = useCallback(
    async (silent = false) => {
      if (silent) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const res = await fetch(
          `/api/admin/staff-activity?date=${encodeURIComponent(date)}`
        );
        if (!res.ok) {
          throw new Error(
            res.status === 403
              ? "Admin access is required to view live staff activity."
              : "Could not load live lead activity."
          );
        }
        const json = (await res.json()) as StaffActivityResponse;
        setData(json);
        setLastUpdated(new Date());
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load activity.");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [date]
  );

  useEffect(() => {
    void loadActivity(false);
  }, [loadActivity]);

  const filteredFeed = useMemo(() => {
    const events = data?.liveFeed ?? [];
    return events.filter((ev) => {
      if (filterType !== "ALL" && ev.type !== filterType) return false;
      if (filterStaffId && ev.actorId !== filterStaffId) return false;
      return true;
    });
  }, [data, filterType, filterStaffId]);

  const totals = data?.schoolTotals;
  const isToday = date === centralToday();

  return (
    <div className="space-y-6">
      {/* Header */}
      {isEditorial ? (
        <div className="space-y-4">
          <section className="rounded-2xl bg-white border border-[#EAECEF] p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 shadow-xs">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-[11px] font-semibold uppercase tracking-widest text-[#6D28D9]">
                  Admin Report · Manual Refresh
                </p>
                {lastUpdated && (
                  <span className="text-[11px] text-[#6B7280]">
                    · Updated {formatCtTime(lastUpdated.toISOString())} CT
                  </span>
                )}
              </div>
              <h1 className="mt-1 font-editorial text-3xl font-bold text-[#111827]">
                Lead Activity Report
              </h1>
              <p className="mt-1 text-sm text-[#6B7280]">
                Admin-only view of daily classroom use, child documentation, safety logs, and parent outreach.
              </p>
            </div>

            <div className="no-print flex flex-wrap items-center gap-2 shrink-0">
              <label className="inline-flex items-center gap-1.5 rounded-xl bg-[#F4F5F7] border border-[#EAECEF] px-3 py-2 text-xs font-medium text-[#111827]">
                <CalendarDays className="h-3.5 w-3.5 text-[#6D28D9]" />
                <input
                  type="date"
                  value={date}
                  max={centralToday()}
                  onChange={(e) => setDate(e.target.value || centralToday())}
                  className="bg-transparent text-[#111827] text-xs font-semibold focus:outline-none"
                />
              </label>
              <button
                type="button"
                disabled={refreshing}
                onClick={() => void loadActivity(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#6D28D9] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#5D1694] disabled:opacity-60 cursor-pointer"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
                Refresh
              </button>
              <a
                href={`/api/admin/staff-activity.csv?date=${encodeURIComponent(date)}`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-[#EAECEF] text-[#111827] px-3.5 py-2 text-xs font-semibold hover:bg-[#F4F5F7]"
              >
                <Download className="h-3.5 w-3.5" />
                Download CSV
              </a>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-[#EAECEF] px-3 py-2 text-xs font-semibold text-[#111827] hover:bg-[#F4F5F7] cursor-pointer"
              >
                <Printer className="h-3.5 w-3.5" />
                Print / PDF
              </button>
            </div>
          </section>

          {/* Editorial 6-Card KPI Strip (1 hero purple + 5 crisp white) */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className="rounded-2xl bg-gradient-to-br from-[#5D1694] via-[#6D28D9] to-[#7E34B3] text-white p-4 shadow-sm">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-white/80">Leads Signed In</p>
              <p className="mt-1 font-editorial text-2xl font-bold">
                {totals?.guidesSignedInToday ?? 0}/{totals?.activeGuides ?? 0}
              </p>
              <p className="text-[10px] text-white/75 mt-0.5">Active today</p>
            </div>
            <div className="rounded-2xl bg-white border border-[#EAECEF] p-4 shadow-xs">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#6B7280]">Observations</p>
              <p className="mt-1 font-editorial text-2xl font-bold text-[#111827]">{totals?.observationsToday ?? 0}</p>
              <p className="text-[10px] text-[#6B7280] mt-0.5">
                {totals?.publishedObservationsToday ?? 0} pub · {totals?.mediaUploadedToday ?? 0} media
              </p>
            </div>
            <div className="rounded-2xl bg-white border border-[#EAECEF] p-4 shadow-xs">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#6B7280]">Drafts Waiting</p>
              <p className="mt-1 font-editorial text-2xl font-bold text-[#111827]">{totals?.draftObservationsWaiting ?? 0}</p>
              <p className="text-[10px] text-[#6B7280] mt-0.5">Pending review</p>
            </div>
            <div className="rounded-2xl bg-white border border-[#EAECEF] p-4 shadow-xs">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#6B7280]">Lessons Updated</p>
              <p className="mt-1 font-editorial text-2xl font-bold text-[#111827]">{totals?.lessonUpdatesToday ?? 0}</p>
              <p className="text-[10px] text-[#6B7280] mt-0.5">Progress changes</p>
            </div>
            <div className="rounded-2xl bg-white border border-[#EAECEF] p-4 shadow-xs">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#6B7280]">Attendance &amp; Care</p>
              <p className="mt-1 font-editorial text-2xl font-bold text-[#111827]">
                {totals?.attendanceCheckedToday ?? 0}/{totals?.totalStudents ?? 0}
              </p>
              <p className="text-[10px] text-[#6B7280] mt-0.5">
                {totals?.careLogsToday ?? 0} care · {totals?.medicationsLoggedToday ?? 0}/{totals?.medicationsScheduledToday ?? 0} meds
              </p>
            </div>
            <div className="rounded-2xl bg-white border border-[#EAECEF] p-4 shadow-xs">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#6B7280]">Parent Messages</p>
              <p className="mt-1 font-editorial text-2xl font-bold text-[#111827]">{totals?.parentMessagesToday ?? 0}</p>
              <p className="text-[10px] text-[#6B7280] mt-0.5">Sent by staff</p>
            </div>
          </div>
        </div>
      ) : (
        <section className="rounded-2xl bg-[#5D1694] text-white p-5 sm:p-6 border-b-4 border-b-[#EDD015] shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 border border-white/25 px-2.5 py-0.5 text-[11px] font-semibold text-[#FDF7CC]">
                  Admin Report · Manual Refresh
                </span>
                {lastUpdated && (
                  <span className="text-[11px] text-white/75">
                    Updated {formatCtTime(lastUpdated.toISOString())} CT
                  </span>
                )}
              </div>
              <h1 className="mt-2 text-2xl sm:text-3xl font-semibold tracking-tight flex items-center gap-2">
                <Activity className="h-6 w-6 text-[#EDD015]" />
                Lead Activity Report
              </h1>
              <p className="mt-1 text-sm text-white/85">
                Admin-only view of daily classroom use, child documentation, safety logs, and parent outreach.
              </p>
            </div>

            <div className="no-print flex flex-wrap items-center gap-2 shrink-0">
              <label className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 border border-white/25 px-3 py-2 text-xs font-medium">
                <CalendarDays className="h-3.5 w-3.5 text-[#EDD015]" />
                <input
                  type="date"
                  value={date}
                  max={centralToday()}
                  onChange={(e) => setDate(e.target.value || centralToday())}
                  className="bg-transparent text-white text-xs font-semibold focus:outline-none [color-scheme:dark]"
                />
              </label>
              <button
                type="button"
                disabled={refreshing}
                onClick={() => void loadActivity(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#EDD015] px-3.5 py-2 text-xs font-semibold text-[#26133B] hover:bg-[#EBD859] disabled:opacity-60 cursor-pointer"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
                Refresh
              </button>
              <a
                href={`/api/admin/staff-activity.csv?date=${encodeURIComponent(date)}`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white text-[#26133B] px-3.5 py-2 text-xs font-semibold hover:bg-stone-100"
              >
                <Download className="h-3.5 w-3.5" />
                Download CSV
              </a>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 border border-white/25 px-3 py-2 text-xs font-semibold text-white hover:bg-white/25 cursor-pointer"
              >
                <Printer className="h-3.5 w-3.5" />
                Print / PDF
              </button>
            </div>
          </div>

          {/* School-Wide Pulse KPI Strip */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2.5">
            <div className="rounded-xl bg-white/12 border border-white/15 p-3">
              <p className="text-[10px] font-medium text-[#FDF7CC]">Leads Signed In</p>
              <p className="mt-1 text-xl font-bold">
                {totals?.guidesSignedInToday ?? 0}/{totals?.activeGuides ?? 0}
              </p>
            </div>
            <div className="rounded-xl bg-white/12 border border-white/15 p-3">
              <p className="text-[10px] font-medium text-[#FDF7CC]">Observations</p>
              <p className="mt-1 text-xl font-bold">{totals?.observationsToday ?? 0}</p>
              <p className="text-[10px] text-white/75">
                {totals?.publishedObservationsToday ?? 0} published · {totals?.mediaUploadedToday ?? 0} media
              </p>
            </div>
            <div className="rounded-xl bg-white/12 border border-white/15 p-3">
              <p className="text-[10px] font-medium text-[#FDF7CC]">Drafts Waiting</p>
              <p className="mt-1 text-xl font-bold">{totals?.draftObservationsWaiting ?? 0}</p>
              <p className="text-[10px] text-white/75">Pending Lead review</p>
            </div>
            <div className="rounded-xl bg-white/12 border border-white/15 p-3">
              <p className="text-[10px] font-medium text-[#FDF7CC]">Lessons Updated</p>
              <p className="mt-1 text-xl font-bold">{totals?.lessonUpdatesToday ?? 0}</p>
              <p className="text-[10px] text-white/75">Progress changes</p>
            </div>
            <div className="rounded-xl bg-white/12 border border-white/15 p-3">
              <p className="text-[10px] font-medium text-[#FDF7CC]">Attendance &amp; Care</p>
              <p className="mt-1 text-xl font-bold">
                {totals?.attendanceCheckedToday ?? 0}/{totals?.totalStudents ?? 0}
              </p>
              <p className="text-[10px] text-white/75">
                {totals?.careLogsToday ?? 0} care · {totals?.medicationsLoggedToday ?? 0}/{totals?.medicationsScheduledToday ?? 0} meds
              </p>
            </div>
            <div className="rounded-xl bg-white/12 border border-white/15 p-3">
              <p className="text-[10px] font-medium text-[#FDF7CC]">Parent Messages</p>
              <p className="mt-1 text-xl font-bold">{totals?.parentMessagesToday ?? 0}</p>
              <p className="text-[10px] text-white/75">Sent by staff</p>
            </div>
          </div>
        </section>
      )}

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading && !data ? (
        <div className="rounded-2xl bg-white border border-stone-200 p-10 text-center text-sm text-sage-700">
          Loading live lead activity...
        </div>
      ) : (
        <>
          {/* Per-Lead Daily Utilization Cards */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-semibold text-sage-900 flex items-center gap-2">
                <Users className="h-5 w-5 text-[#5D1694]" />
                Lead &amp; Staff Daily Utilization ({isToday ? "Today" : date})
              </h2>
              <span className="text-xs text-sage-700/80">
                GUIDE accounts sign in fresh each morning (resets midnight CT)
              </span>
            </div>

            {(data?.staff ?? []).length === 0 ? (
              <div className="rounded-2xl bg-white border border-stone-200 p-6 text-sm text-sage-700/80">
                No active guide or admin accounts yet.
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                {(data?.staff ?? []).map((member) => (
                  <article
                    key={member.id}
                    className="rounded-2xl bg-white border border-stone-200 p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-semibold text-sage-900">{member.fullName}</h3>
                          <span className="rounded-full bg-sage-100 text-sage-800 px-2 py-0.5 text-[10px] font-semibold">
                            {member.role}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              member.loggedInToday
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-amber-100 text-amber-900"
                            }`}
                          >
                            {member.loggedInToday && member.firstLoginToday
                              ? `In at ${formatCtTime(member.firstLoginToday)} CT`
                              : "Not signed in yet"}
                          </span>
                        </div>
                        <p className="text-xs text-sage-700/80 mt-0.5">
                          Home Classroom: <strong>{member.defaultClassroomName}</strong>
                        </p>
                      </div>
                      <span className="rounded-lg bg-[#F8F4FC] border border-[#5D1694]/15 px-2.5 py-1 text-[11px] font-semibold text-[#481278]">
                        {member.daysLoggedInLast7}/7 days
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                      <div className="rounded-xl bg-stone-50 border border-stone-200 px-2.5 py-2">
                        <p className="text-[10px] text-sage-700 flex items-center gap-1">
                          <PenSquare className="h-3 w-3" /> Observations
                        </p>
                        <p className="font-bold text-sage-900 mt-0.5">
                          {member.observationsToday}
                          <span className="text-[10px] font-normal text-sage-700 ml-1">
                            ({member.publishedToday} pub)
                          </span>
                        </p>
                      </div>
                      <div className="rounded-xl bg-stone-50 border border-stone-200 px-2.5 py-2">
                        <p className="text-[10px] text-sage-700 flex items-center gap-1">
                          <CheckSquare className="h-3 w-3" /> Non-Neg.
                        </p>
                        <p className="font-bold text-sage-900 mt-0.5">{member.nonNegotiablesToday}</p>
                      </div>
                      <div className="rounded-xl bg-stone-50 border border-stone-200 px-2.5 py-2">
                        <p className="text-[10px] text-sage-700 flex items-center gap-1">
                          <Baby className="h-3 w-3" /> Care &amp; Meds
                        </p>
                        <p className="font-bold text-sage-900 mt-0.5">
                          {member.careLogsToday} / {member.medicationsLoggedToday}
                        </p>
                      </div>
                      <div className="rounded-xl bg-stone-50 border border-stone-200 px-2.5 py-2">
                        <p className="text-[10px] text-sage-700 flex items-center gap-1">
                          <Mail className="h-3 w-3" /> Messages
                        </p>
                        <p className="font-bold text-sage-900 mt-0.5">{member.messagesToday}</p>
                      </div>
                    </div>

                    {member.defaultClassroomId && (
                      <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-sage-700">
                        <span className="inline-flex items-center gap-1">
                          <Users className="h-3 w-3" />
                          Attendance:{" "}
                          <strong>
                            {member.classroomAttendanceCount}/{member.classroomStudentCount}
                          </strong>
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <BookOpen className="h-3 w-3" />
                          Lesson updates: <strong>{member.classroomLessonUpdatesToday}</strong>
                        </span>
                        <span>
                          Media uploaded: <strong>{member.mediaToday}</strong>
                        </span>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>

          {/* Live Activity Stream */}
          <section className="rounded-2xl bg-white border border-stone-200 p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-sage-900">
                  Live Activity Stream ({filteredFeed.length})
                </h2>
                <p className="text-xs text-sage-700/80">
                  Chronological log of sign-ins, observations, checklists, care logs, medications, and parent messages.
                </p>
              </div>
              <select
                value={filterStaffId}
                onChange={(e) => setFilterStaffId(e.target.value)}
                aria-label="Filter stream by staff member"
                className="rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-xs font-medium text-sage-900"
              >
                <option value="">All Staff Members</option>
                {(data?.staff ?? []).map((member) => (
                  <option key={member.id} value={member.id}>
                    {member.fullName}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(["ALL", "LOGIN", "OBSERVATION", "CHECKLIST", "CARE_LOG", "MEDICATION", "MESSAGE"] as const).map(
                (type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setFilterType(type)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold border transition-colors cursor-pointer ${
                      filterType === type
                        ? "bg-[#5D1694] text-white border-[#5D1694]"
                        : "bg-stone-50 text-sage-800 border-stone-200 hover:bg-stone-100"
                    }`}
                  >
                    {type === "ALL" ? "All Activity" : EVENT_META[type].label}
                  </button>
                )
              )}
            </div>

            {filteredFeed.length === 0 ? (
              <p className="text-xs text-sage-700/75 py-6 text-center">
                No recorded activity matches this filter for {date}.
              </p>
            ) : (
              <div className="divide-y divide-stone-100 max-h-[28rem] overflow-y-auto pr-1">
                {filteredFeed.map((ev) => {
                  const meta = EVENT_META[ev.type];
                  const Icon = meta.icon;
                  return (
                    <div key={ev.id} className="py-3 flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <span
                          className={`h-8 w-8 rounded-xl flex items-center justify-center shrink-0 ${meta.badgeStyle}`}
                        >
                          <Icon className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-xs font-semibold text-sage-900">
                              {ev.actorName}
                            </span>
                            <span className="text-[11px] text-sage-700/80">
                              · {ev.classroomName}
                            </span>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${meta.badgeStyle}`}
                            >
                              {ev.badge}
                            </span>
                          </div>
                          <p className="text-xs text-sage-900/85 mt-0.5 leading-relaxed">
                            {ev.summary}
                          </p>
                        </div>
                      </div>
                      <span className="text-[11px] text-sage-700 shrink-0 tabular-nums">
                        {formatCtTime(ev.timestamp)} CT
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <p className="no-print text-center text-xs text-sage-700/75 pb-2">
            Roadmap note: Once email delivery (Resend) is enabled, we&apos;ll also add an automated next-morning Admin Digest email summarizing the previous school day.
          </p>
        </>
      )}
    </div>
  );
}
