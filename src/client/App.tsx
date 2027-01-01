import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  BookOpen,
  Camera,
  CheckCircle2,
  CreditCard,
  HelpCircle,
  Home,
  LogOut,
  Mail,
  MessageSquareHeart,
  MessageSquarePlus,
  PenSquare,
  Settings,
  ShieldCheck,
  UserPlus,
  Users,
} from "lucide-react";
import { AdminActivityView } from "./components/AdminActivityView.tsx";
import { AuthGate } from "./components/AuthGate.tsx";
import { ClassroomHub } from "./components/ClassroomHub.tsx";
import { StudentsView } from "./components/StudentsView.tsx";
import { ObservationsView } from "./components/ObservationsView.tsx";
import { CurriculumView } from "./components/CurriculumView.tsx";
import { CommsView } from "./components/CommsView.tsx";
import { FeedbackModal } from "./components/FeedbackModal.tsx";
import { GuideDocsView } from "./components/GuideDocsView.tsx";
import { MedicationAlarmBanner } from "./components/MedicationAlarmBanner.tsx";
import { NewObservationModal } from "./components/NewObservationModal.tsx";
import { ParentPortalView } from "./components/ParentPortalView.tsx";
import { SettingsView } from "./components/SettingsView.tsx";
import { PhoneCaptureView } from "./components/PhoneCaptureView.tsx";
import type {
  AuthMeResponse,
  AuthUser,
  BootstrapResponse,
  CurriculumResponse,
  ObservationItem,
  StudentSummary,
} from "./types.ts";

type NavKey =
  | "hub"
  | "students"
  | "observations"
  | "curriculum"
  | "comms"
  | "parents"
  | "help"
  | "admissions"
  | "billing"
  | "activity"
  | "settings";

const NAV_ITEMS: Array<{
  key: NavKey;
  label: string;
  shortLabel: string;
  icon: typeof Home;
  mobile: boolean;
  adminOnly?: boolean;
}> = [
  { key: "hub", label: "Classroom Hub", shortLabel: "Hub", icon: Home, mobile: true },
  { key: "students", label: "Students", shortLabel: "Students", icon: Users, mobile: true },
  {
    key: "observations",
    label: "Observations",
    shortLabel: "Observe",
    icon: PenSquare,
    mobile: true,
  },
  {
    key: "curriculum",
    label: "Curriculum & TEKS",
    shortLabel: "Curriculum",
    icon: BookOpen,
    mobile: true,
  },
  {
    key: "comms",
    label: "Community & Comms",
    shortLabel: "Comms",
    icon: Mail,
    mobile: true,
  },
  {
    key: "parents",
    label: "Parent Portal",
    shortLabel: "Parents",
    icon: MessageSquareHeart,
    mobile: false,
  },
  {
    key: "help",
    label: "Lead Guide & Help",
    shortLabel: "Guide",
    icon: HelpCircle,
    mobile: false,
  },
  { key: "admissions", label: "Admissions (Phase 3)", shortLabel: "Admissions", icon: UserPlus, mobile: false, adminOnly: true },
  { key: "billing", label: "Billing (Phase 4)", shortLabel: "Billing", icon: CreditCard, mobile: false, adminOnly: true },
  { key: "activity", label: "Lead Activity", shortLabel: "Activity", icon: Activity, mobile: false, adminOnly: true },
  { key: "settings", label: "Settings & Classrooms", shortLabel: "Settings", icon: Settings, mobile: false, adminOnly: true },
];

export default function App() {
  const [authChecking, setAuthChecking] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [initialAdminEmail, setInitialAdminEmail] = useState("erik@forbes.academy");
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [inviteToken, setInviteToken] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    return new URLSearchParams(window.location.search).get("invite");
  });
  const [captureMode, setCaptureMode] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return new URLSearchParams(window.location.search).get("mode") === "capture";
  });

  const [activeNav, setActiveNav] = useState<NavKey>("hub");
  const [selectedClassroomId, setSelectedClassroomId] = useState<string>("");
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [obsModalOpen, setObsModalOpen] = useState(false);
  const [obsModalStudentId, setObsModalStudentId] = useState<string | null>(null);
  const [obsRefreshTrigger, setObsRefreshTrigger] = useState(0);
  const [globalToast, setGlobalToast] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"guide" | "parent">("guide");
  const [medRefreshTrigger, setMedRefreshTrigger] = useState(0);
  const [unreadMessagesCount, setUnreadMessagesCount] = useState(0);
  const [commsRefreshTrigger, setCommsRefreshTrigger] = useState(0);
  const [feedbackModalOpen, setFeedbackModalOpen] = useState(false);
  const [uiTheme, setUiTheme] = useState<"editorial" | "classic">(() => {
    if (typeof window === "undefined") return "editorial";
    return window.localStorage.getItem("forbes_ui_theme") === "classic" ? "classic" : "editorial";
  });

  useEffect(() => {
    document.documentElement.dataset.uiTheme = uiTheme;
    window.localStorage.setItem("forbes_ui_theme", uiTheme);
  }, [uiTheme]);

  const [bootstrap, setBootstrap] = useState<BootstrapResponse | null>(null);
  const [students, setStudents] = useState<StudentSummary[]>([]);
  const [observations, setObservations] = useState<ObservationItem[]>([]);
  const [curriculum, setCurriculum] = useState<CurriculumResponse>({
    items: [],
    areas: [],
    teksStandards: [],
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/auth/me")
      .then((res) => res.json() as Promise<AuthMeResponse>)
      .then((data) => {
        if (cancelled) return;
        setNeedsSetup(data.needsSetup);
        setInitialAdminEmail(data.initialAdminEmail);
        setAuthUser(data.user);
        if (data.user?.role === "PARENT") {
          setViewMode("parent");
          setActiveNav("parents");
        } else if (data.user?.defaultClassroomId) {
          setSelectedClassroomId(data.user.defaultClassroomId);
        }
      })
      .catch(() => {
        if (!cancelled) setAuthUser(null);
      })
      .finally(() => {
        if (!cancelled) setAuthChecking(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const loadAll = useCallback(async (classroomId: string, options?: { silent?: boolean }) => {
    if (!options?.silent) setLoading(true);
    setError(null);
    const qs = classroomId ? `?classroomId=${encodeURIComponent(classroomId)}` : "";
    try {
      const [bootRes, stuRes, obsRes, curRes] = await Promise.all([
        fetch("/api/bootstrap"),
        fetch(`/api/students${qs}`),
        fetch(`/api/observations${qs}`),
        fetch("/api/curriculum"),
      ]);

      if (
        bootRes.status === 401 ||
        stuRes.status === 401 ||
        obsRes.status === 401 ||
        curRes.status === 401
      ) {
        setAuthUser(null);
        return;
      }

      if (!bootRes.ok || !stuRes.ok || !obsRes.ok || !curRes.ok) {
        throw new Error("One or more API endpoints failed to respond.");
      }

      const [bootData, stuData, obsData, curData] = await Promise.all([
        bootRes.json() as Promise<BootstrapResponse>,
        stuRes.json() as Promise<{ students: StudentSummary[] }>,
        obsRes.json() as Promise<{ observations: ObservationItem[] }>,
        curRes.json() as Promise<CurriculumResponse>,
      ]);

      setBootstrap(bootData);
      setStudents(stuData.students);
      setObservations(obsData.observations);
      setCurriculum(curData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load Forbes Academy data");
    } finally {
      if (!options?.silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authUser) return;
    void loadAll(selectedClassroomId);
  }, [authUser, loadAll, selectedClassroomId]);

  useEffect(() => {
    if (!authUser || authUser.role === "PARENT") return;
    let cancelled = false;
    const pollUnread = async () => {
      try {
        const res = await fetch("/api/messages/unread");
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as { totalUnread?: number };
        if (!cancelled) setUnreadMessagesCount(data.totalUnread ?? 0);
      } catch {
        // ignore transient network errors
      }
    };
    void pollUnread();
    const id = window.setInterval(() => void pollUnread(), 30_000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [authUser, commsRefreshTrigger]);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setAuthUser(null);
    setNeedsSetup(false);
    setStudents([]);
    setObservations([]);
    setSelectedClassroomId("");
    setSelectedStudentId(null);
    setActiveNav("hub");
    setViewMode("guide");
  }

  if (authChecking) {
    return (
      <div className="min-h-screen bg-stone-50 flex items-center justify-center text-sm text-sage-700">
        Verifying session...
      </div>
    );
  }

  if (!authUser || inviteToken) {
    return (
      <AuthGate
        needsSetup={needsSetup}
        initialAdminEmail={initialAdminEmail}
        inviteToken={inviteToken}
        onClearInvite={() => {
          setInviteToken(null);
          window.history.replaceState({}, "", "/");
        }}
        onAuthenticated={(user) => {
          setNeedsSetup(false);
          setInviteToken(null);
          if (window.location.search.includes("invite=")) {
            window.history.replaceState({}, "", "/");
          }
          setAuthUser(user);
          if (user.role === "PARENT") {
            setViewMode("parent");
            setActiveNav("parents");
          } else {
            setViewMode("guide");
            setActiveNav("hub");
            setSelectedClassroomId(user.defaultClassroomId ?? "");
          }
        }}
      />
    );
  }

  // Strictly scoped Parent-only shell
  if (authUser.role === "PARENT") {
    return (
      <div className="min-h-screen bg-stone-50 text-sage-900">
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-stone-200 px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <img src="/icon.svg" alt="Forbes Academy" className="h-8 w-8 rounded-lg" />
            <div>
              <p className="text-sm font-semibold text-sage-800 leading-none">Forbes Academy</p>
              <p className="text-[11px] text-sage-700/80 mt-0.5">{authUser.fullName} · Family Portal</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-medium text-sage-800 hover:bg-stone-100 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </header>
        <main className="max-w-4xl mx-auto px-4 sm:px-6 py-6">
          {loading ? (
            <div className="rounded-2xl bg-white border border-stone-200 p-10 text-center text-sm text-sage-700">
              Loading your family portal...
            </div>
          ) : (
            <ParentPortalView students={students} />
          )}
        </main>
      </div>
    );
  }

  // PII-Safe Companion Phone Camera Mode (Staff only: ADMIN or GUIDE)
  if (captureMode) {
    return (
      <PhoneCaptureView
        students={students}
        selectedClassroomId={selectedClassroomId}
        onBackToPortal={() => {
          setCaptureMode(false);
          if (window.location.search.includes("mode=capture")) {
            window.history.replaceState({}, "", "/");
          }
        }}
        onSignOut={() => void handleLogout()}
        onUploaded={() => void loadAll(selectedClassroomId, { silent: true })}
      />
    );
  }

  const selectedClassroomName =
    bootstrap?.classrooms.find((c) => c.id === selectedClassroomId)?.name ?? "All Classrooms";

  const visibleNavItems =
    authUser.role === "ADMIN"
      ? NAV_ITEMS
      : NAV_ITEMS.filter((item) => !item.adminOnly);

  const classroomNavItems = visibleNavItems.filter((item) => !item.adminOnly);
  const adminNavItems = visibleNavItems.filter((item) => item.adminOnly);

  function openStudent(id: string) {
    setSelectedStudentId(id);
    setViewMode("guide");
    setActiveNav("students");
  }

  function openNewObservationModal(studentId?: string | null) {
    setObsModalStudentId(studentId ?? null);
    setObsModalOpen(true);
  }

  function handleObservationSaved(summaryText: string) {
    void loadAll(selectedClassroomId, { silent: true });
    setObsRefreshTrigger((n) => n + 1);
    setGlobalToast(summaryText);
    window.setTimeout(() => setGlobalToast(null), 3500);
  }

  function handleViewModeToggle(mode: "guide" | "parent") {
    setViewMode(mode);
    if (mode === "parent") {
      setActiveNav("parents");
    } else if (activeNav === "parents") {
      setActiveNav("hub");
    }
  }

  return (
    <div className="min-h-screen bg-stone-50 text-sage-900 flex flex-col lg:flex-row">
      {/* Landscape iPad & Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 xl:w-72 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-stone-200 px-4 py-6">
        <div className="flex items-center gap-3 px-2 mb-6">
          <img
            src="/icon.svg"
            alt="Forbes Academy Montessori emblem"
            className="h-10 w-10 rounded-xl shrink-0"
          />
          <div className="min-w-0">
            <p className={`font-semibold leading-tight truncate ${uiTheme === "editorial" ? "font-editorial text-lg text-[#111827]" : "text-sage-800"}`}>
              Forbes Academy
            </p>
            <p className="text-xs text-sage-700/80 truncate">Montessori Platform</p>
          </div>
        </div>

        {/* Classroom Selector */}
        <div className="px-2 mb-5">
          <label
            htmlFor="classroom-select-desktop"
            className="block text-[10px] font-semibold uppercase tracking-wider text-sage-700/75 mb-1.5"
          >
            Active Classroom
          </label>
          <select
            id="classroom-select-desktop"
            value={selectedClassroomId}
            onChange={(e) => {
              setSelectedClassroomId(e.target.value);
              setSelectedStudentId(null);
            }}
            className="w-full rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-xs font-medium text-sage-900"
          >
            <option value="">All Classrooms</option>
            {(bootstrap?.classrooms ?? []).map((cls) => (
              <option key={cls.id} value={cls.id}>
                {cls.name} ({cls.curriculumFramework})
              </option>
            ))}
          </select>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto" aria-label="Primary navigation">
          {classroomNavItems.map((item) => {
            const Icon = item.icon;
            const isActive = item.key === activeNav;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  setActiveNav(item.key);
                  setViewMode(item.key === "parents" ? "parent" : "guide");
                  if (item.key !== "students") setSelectedStudentId(null);
                }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                  isActive
                    ? uiTheme === "editorial"
                      ? "bg-[#F5F3FF] text-[#5D1694] font-semibold"
                      : "bg-sage-800 text-stone-50 shadow-xs"
                    : "text-sage-900/80 hover:bg-stone-100 hover:text-sage-900"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
                {item.key === "comms" && unreadMessagesCount > 0 && (
                  <span className="ml-auto rounded-full bg-[#EDD015] text-[#26133B] px-2 py-0.5 text-[10px] font-bold">
                    {unreadMessagesCount}
                  </span>
                )}
              </button>
            );
          })}

          {authUser.role === "ADMIN" && adminNavItems.length > 0 && (
            <div className="pt-4 mt-4 border-t border-stone-200 space-y-1">
              <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-sage-700/70">
                School Administration
              </p>
              {adminNavItems.map((item) => {
                const Icon = item.icon;
                const isActive = item.key === activeNav;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => {
                      setActiveNav(item.key);
                      setViewMode("guide");
                      setSelectedStudentId(null);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                      isActive
                        ? uiTheme === "editorial"
                          ? "bg-[#F5F3FF] text-[#5D1694] font-semibold"
                          : "bg-sage-800 text-stone-50 shadow-xs"
                        : "text-sage-900/80 hover:bg-stone-100 hover:text-sage-900"
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </nav>

        <div
          className={`mt-6 rounded-xl p-3 text-xs border space-y-2 ${
            uiTheme === "editorial"
              ? "bg-[#FCFCFD] text-[#111827] border-[#EAECEF]"
              : "bg-sage-100/70 text-sage-800 border-sage-800/10"
          }`}
        >
          <button
            type="button"
            onClick={() => setCaptureMode(true)}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#EDD015] px-2.5 py-2 text-[11px] font-semibold text-[#26133B] hover:bg-[#EBD859] cursor-pointer"
          >
            <Camera className="h-3.5 w-3.5" />
            Quick Camera Mode
          </button>
          <button
            type="button"
            onClick={() => setFeedbackModalOpen(true)}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-white border border-stone-200 px-2.5 py-1.5 text-[11px] font-semibold text-[#481278] hover:bg-[#F8F4FC] cursor-pointer"
          >
            <MessageSquarePlus className="h-3.5 w-3.5" />
            Leave Feedback
          </button>
          <div className="flex items-center gap-2 font-medium pt-1">
            {uiTheme === "editorial" ? (
              <span className="h-7 w-7 rounded-full bg-[#6D28D9] text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                {authUser.fullName
                  .trim()
                  .split(/\s+/)
                  .slice(0, 2)
                  .map((p) => p[0]?.toUpperCase() ?? "")
                  .join("") || "FA"}
              </span>
            ) : (
              <ShieldCheck className="h-4 w-4 text-sage-800 shrink-0" />
            )}
            <span className="truncate">{authUser.fullName}</span>
          </div>
          <p className="text-[11px] text-sage-700/90 truncate">
            {authUser.role} · {authUser.email}
          </p>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-white border border-sage-800/15 px-2.5 py-1.5 text-[11px] font-semibold text-sage-900 hover:bg-stone-50 cursor-pointer"
          >
            <LogOut className="h-3 w-3" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 lg:pl-64 xl:pl-72 pb-24 lg:pb-12">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-stone-200 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 lg:hidden">
            <img src="/icon.svg" alt="Forbes Academy" className="h-8 w-8 rounded-lg" />
            <select
              value={selectedClassroomId}
              onChange={(e) => {
                setSelectedClassroomId(e.target.value);
                setSelectedStudentId(null);
              }}
              aria-label="Select classroom"
              className="rounded-lg bg-stone-50 border border-stone-200 px-2 py-1 text-xs font-medium text-sage-900"
            >
              <option value="">All Classrooms</option>
              {(bootstrap?.classrooms ?? []).map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {cls.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => {
                setActiveNav("help");
                setViewMode("guide");
                setSelectedStudentId(null);
              }}
              aria-label="Open Lead Guide & Help"
              className={`rounded-lg p-1.5 min-h-[36px] min-w-[36px] inline-flex items-center justify-center border transition-colors cursor-pointer ${
                activeNav === "help"
                  ? uiTheme === "editorial"
                    ? "bg-[#F5F3FF] text-[#5D1694] border-[#DDD6FE]"
                    : "bg-sage-800 text-stone-50 border-sage-800"
                  : uiTheme === "editorial"
                  ? "bg-white text-[#4B5563] border-[#EAECEF] hover:bg-[#F4F5F7]"
                  : "bg-stone-50 text-sage-800 border-stone-200"
              }`}
            >
              <HelpCircle className="h-4 w-4" />
            </button>
            {authUser.role === "ADMIN" && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setActiveNav("activity");
                    setViewMode("guide");
                    setSelectedStudentId(null);
                  }}
                  aria-label="Open Lead Activity Dashboard"
                  className={`rounded-lg p-1.5 min-h-[36px] min-w-[36px] inline-flex items-center justify-center border transition-colors cursor-pointer ${
                    activeNav === "activity"
                      ? uiTheme === "editorial"
                        ? "bg-[#F5F3FF] text-[#5D1694] border-[#DDD6FE]"
                        : "bg-sage-800 text-stone-50 border-sage-800"
                      : uiTheme === "editorial"
                      ? "bg-white text-[#4B5563] border-[#EAECEF] hover:bg-[#F4F5F7]"
                      : "bg-stone-50 text-sage-800 border-stone-200"
                  }`}
                >
                  <Activity className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveNav("settings");
                    setViewMode("guide");
                    setSelectedStudentId(null);
                  }}
                  aria-label="Open Settings & Classrooms"
                  className={`rounded-lg p-1.5 min-h-[36px] min-w-[36px] inline-flex items-center justify-center border transition-colors cursor-pointer ${
                    activeNav === "settings"
                      ? uiTheme === "editorial"
                        ? "bg-[#F5F3FF] text-[#5D1694] border-[#DDD6FE]"
                        : "bg-sage-800 text-stone-50 border-sage-800"
                      : uiTheme === "editorial"
                      ? "bg-white text-[#4B5563] border-[#EAECEF] hover:bg-[#F4F5F7]"
                      : "bg-stone-50 text-sage-800 border-stone-200"
                  }`}
                >
                  <Settings className="h-4 w-4" />
                </button>
              </>
            )}
          </div>

          <div className="hidden lg:flex items-center gap-2 text-xs text-sage-700">
            <span className="h-2 w-2 rounded-full bg-emerald-600" />
            <span>
              Secured D1 · {bootstrap?.stats.students ?? 0} students ·{" "}
              {bootstrap?.stats.curriculumItems ?? 0} lessons ·{" "}
              {bootstrap?.stats.teksStandards ?? 0} TEKS
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setFeedbackModalOpen(true)}
              aria-label="Leave Feedback"
              className={`lg:hidden rounded-lg p-1.5 min-h-[36px] min-w-[36px] inline-flex items-center justify-center border cursor-pointer ${
                uiTheme === "editorial"
                  ? "border-[#EAECEF] bg-white text-[#4B5563] hover:bg-[#F4F5F7]"
                  : "border-[#5D1694]/25 bg-[#F8F4FC] text-[#481278]"
              }`}
            >
              <MessageSquarePlus className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setCaptureMode(true)}
              aria-label="Open Quick Camera Mode"
              className="lg:hidden inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 min-h-[36px] bg-[#EDD015] text-[#26133B] text-xs font-semibold cursor-pointer"
            >
              <Camera className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Camera</span>
            </button>
            {/* Guide View / Parent View Toggle */}
            <div className={`inline-flex rounded-xl p-1 border ${uiTheme === "editorial" ? "bg-[#F4F5F7] border-[#EAECEF]" : "bg-stone-100 border-stone-200"}`}>
              <button
                type="button"
                onClick={() => handleViewModeToggle("guide")}
                className={`rounded-lg px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                  viewMode === "guide"
                    ? "bg-white text-sage-900 shadow-xs"
                    : "text-sage-700/80 hover:text-sage-900"
                }`}
              >
                Guide View
              </button>
              <button
                type="button"
                onClick={() => handleViewModeToggle("parent")}
                className={`rounded-lg px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                  viewMode === "parent"
                    ? "bg-white text-sage-900 shadow-xs"
                    : "text-sage-700/80 hover:text-sage-900"
                }`}
              >
                Parent View
              </button>
            </div>
            <button
              type="button"
              onClick={() => void handleLogout()}
              aria-label="Sign out"
              className={`lg:hidden rounded-lg p-1.5 min-h-[36px] min-w-[36px] inline-flex items-center justify-center border cursor-pointer ${
                uiTheme === "editorial"
                  ? "border-[#EAECEF] bg-white text-[#4B5563] hover:bg-[#F4F5F7]"
                  : "border-stone-200 bg-stone-50 text-sage-800"
              }`}
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>

        <main className={`${uiTheme === "editorial" ? "max-w-7xl" : "max-w-5xl"} mx-auto px-4 sm:px-6 lg:px-8 py-6`}>
          <MedicationAlarmBanner
            selectedClassroomId={selectedClassroomId}
            refreshTrigger={medRefreshTrigger}
            onLogged={() => setMedRefreshTrigger((n) => n + 1)}
          />
          <NewObservationModal
            isOpen={obsModalOpen}
            students={students}
            curriculum={curriculum.items}
            domains={bootstrap?.domains ?? []}
            selectedClassroomId={selectedClassroomId}
            initialStudentId={obsModalStudentId}
            onClose={() => setObsModalOpen(false)}
            onSaved={handleObservationSaved}
          />
          <FeedbackModal
            isOpen={feedbackModalOpen}
            userRole={authUser.role}
            pageContext={NAV_ITEMS.find((n) => n.key === activeNav)?.label ?? "Portal"}
            selectedClassroomId={selectedClassroomId}
            onClose={() => setFeedbackModalOpen(false)}
          />
          {globalToast && (
            <div className="mb-4 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs font-medium text-emerald-800 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              {globalToast}
            </div>
          )}
          {error && (
            <div className="mb-5 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}

          {loading ? (
            <div className="rounded-2xl bg-white border border-stone-200 p-10 text-center text-sm text-sage-700">
              Loading Forbes Academy workspace...
            </div>
          ) : activeNav === "hub" ? (
            <ClassroomHub
              bootstrap={bootstrap}
              students={students}
              observations={observations}
              selectedClassroomId={selectedClassroomId}
              selectedClassroomName={selectedClassroomName}
              medRefreshTrigger={medRefreshTrigger}
              uiTheme={uiTheme}
              userFullName={authUser.fullName}
              isAdmin={authUser.role === "ADMIN"}
              onNewObservation={() => openNewObservationModal(null)}
              onOpenObservations={() => setActiveNav("observations")}
              onOpenStudent={openStudent}
              onDataChanged={() => void loadAll(selectedClassroomId, { silent: true })}
              onMedicationChanged={() => setMedRefreshTrigger((n) => n + 1)}
            />
          ) : activeNav === "students" ? (
            <StudentsView
              students={students}
              classrooms={bootstrap?.classrooms ?? []}
              isAdmin={authUser.role === "ADMIN"}
              selectedStudentId={selectedStudentId}
              obsRefreshTrigger={obsRefreshTrigger}
              onSelectStudent={setSelectedStudentId}
              onDataChanged={() => void loadAll(selectedClassroomId, { silent: true })}
              onMedicationChanged={() => setMedRefreshTrigger((n) => n + 1)}
              onAddObservation={(id) => openNewObservationModal(id)}
            />
          ) : activeNav === "observations" ? (
            <ObservationsView
              students={students}
              observations={observations}
              domains={bootstrap?.domains ?? []}
              onNewObservation={() => openNewObservationModal(null)}
              onOpenStudent={openStudent}
              onObservationUpdated={() => void loadAll(selectedClassroomId, { silent: true })}
            />
          ) : activeNav === "curriculum" ? (
            <CurriculumView
              items={curriculum.items}
              areas={curriculum.areas}
              programs={bootstrap?.programs ?? []}
              classrooms={bootstrap?.classrooms ?? []}
              selectedClassroomId={selectedClassroomId}
              isAdmin={authUser.role === "ADMIN"}
              currentUserId={authUser.id}
              onOpenStudent={openStudent}
              onCreated={() => void loadAll(selectedClassroomId, { silent: true })}
            />
          ) : activeNav === "comms" ? (
            <CommsView
              classrooms={bootstrap?.classrooms ?? []}
              uiTheme={uiTheme}
              onUnreadChanged={() => setCommsRefreshTrigger((n) => n + 1)}
            />
          ) : activeNav === "parents" ? (
            <ParentPortalView students={students} uiTheme={uiTheme} />
          ) : activeNav === "help" ? (
            <GuideDocsView
              uiTheme={uiTheme}
              onLaunchCamera={() => setCaptureMode(true)}
              onNavigate={(nav) => {
                setActiveNav(nav);
                setViewMode("guide");
                if (nav !== "students") setSelectedStudentId(null);
              }}
            />
          ) : activeNav === "activity" && authUser.role === "ADMIN" ? (
            <AdminActivityView uiTheme={uiTheme} />
          ) : activeNav === "settings" && authUser.role === "ADMIN" ? (
            <SettingsView
              currentUser={authUser}
              classrooms={bootstrap?.classrooms ?? []}
              programs={bootstrap?.programs ?? []}
              uiTheme={uiTheme}
              onToggleUiTheme={(next) => setUiTheme(next)}
              onUpdated={() => void loadAll(selectedClassroomId, { silent: true })}
              onOpenActivity={() => {
                setActiveNav("activity");
                setViewMode("guide");
              }}
            />
          ) : activeNav === "admissions" && authUser.role === "ADMIN" ? (
            <section className="rounded-2xl bg-white border border-stone-200 p-6 sm:p-8 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-sage-700">
                Phase 3 · Replacing Cordelia Admissions
              </p>
              <h1 className="text-2xl font-semibold text-sage-900">
                Admissions CRM &amp; Re-Enrollment
              </h1>
              <p className="text-sm text-sage-900/75 max-w-2xl leading-relaxed">
                Public inquiry and application forms, relationship-centered discernment stages, tour scheduling, waitlist tracking, e-signed enrollment contracts, and one-click promotion straight into classrooms and SIS.
              </p>
            </section>
          ) : activeNav === "billing" && authUser.role === "ADMIN" ? (
            <section className="rounded-2xl bg-white border border-stone-200 p-6 sm:p-8 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-sage-700">
                Phase 4 · Replacing Cordelia Billing
              </p>
              <h1 className="text-2xl font-semibold text-sage-900">
                Tuition, Auto-Pay &amp; Extended Day Billing
              </h1>
              <p className="text-sm text-sage-900/75 max-w-2xl leading-relaxed">
                Program tuition plans, sibling discounts, Stripe ACH/card auto-pay, automated Extended Day drop-in invoicing, transparent family ledger, and year-end Tax/Dependent Care FSA statements.
              </p>
            </section>
          ) : (
            <ClassroomHub
              bootstrap={bootstrap}
              students={students}
              observations={observations}
              selectedClassroomId={selectedClassroomId}
              selectedClassroomName={selectedClassroomName}
              medRefreshTrigger={medRefreshTrigger}
              uiTheme={uiTheme}
              userFullName={authUser.fullName}
              isAdmin={authUser.role === "ADMIN"}
              onNewObservation={() => openNewObservationModal(null)}
              onOpenObservations={() => setActiveNav("observations")}
              onOpenStudent={openStudent}
              onDataChanged={() => void loadAll(selectedClassroomId, { silent: true })}
              onMedicationChanged={() => setMedRefreshTrigger((n) => n + 1)}
            />
          )}
        </main>
      </div>

      {/* Portrait iPad & Phone Bottom Navigation */}
      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 z-20 bg-white/95 backdrop-blur border-t border-stone-200 safe-bottom"
        aria-label="Mobile and tablet navigation"
      >
        <div className="grid grid-cols-5">
          {visibleNavItems
            .filter((item) => item.mobile)
            .map((item) => {
              const Icon = item.icon;
              const isActive = item.key === activeNav;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    setActiveNav(item.key);
                    setViewMode(item.key === "parents" ? "parent" : "guide");
                    if (item.key !== "students") setSelectedStudentId(null);
                  }}
                  className={`flex flex-col items-center justify-center py-2.5 gap-1 text-[11px] font-medium transition-colors cursor-pointer ${
                    isActive
                      ? uiTheme === "editorial"
                        ? "text-[#6D28D9] font-semibold"
                        : "text-sage-800"
                      : uiTheme === "editorial"
                      ? "text-[#6B7280]"
                      : "text-sage-700/60"
                  }`}
                >
                  <span
                    className={`relative rounded-full px-3 py-0.5 transition-colors ${
                      isActive && uiTheme === "editorial" ? "bg-[#F5F3FF]" : ""
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                    {item.key === "comms" && unreadMessagesCount > 0 && (
                      <span className="absolute -top-1 -right-0.5 rounded-full bg-[#EDD015] text-[#26133B] px-1 text-[9px] font-bold leading-tight min-w-[16px] text-center">
                        {unreadMessagesCount}
                      </span>
                    )}
                  </span>
                  <span className="truncate max-w-full px-1">{item.shortLabel}</span>
                </button>
              );
            })}
        </div>
      </nav>
    </div>
  );
}
