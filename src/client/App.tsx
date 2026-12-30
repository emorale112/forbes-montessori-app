import { useCallback, useEffect, useState } from "react";
import {
  BookOpen,
  Camera,
  CreditCard,
  Home,
  MessageSquareHeart,
  Settings,
  ShieldCheck,
  UserPlus,
  Users,
} from "lucide-react";
import { ClassroomHub } from "./components/ClassroomHub.tsx";
import { StudentsView } from "./components/StudentsView.tsx";
import { ObservationsView } from "./components/ObservationsView.tsx";
import { CurriculumView } from "./components/CurriculumView.tsx";
import { ParentPortalView } from "./components/ParentPortalView.tsx";
import { SettingsView } from "./components/SettingsView.tsx";
import type {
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
  | "parents"
  | "admissions"
  | "billing"
  | "settings";

const NAV_ITEMS: Array<{
  key: NavKey;
  label: string;
  shortLabel: string;
  icon: typeof Home;
  mobile: boolean;
}> = [
  { key: "hub", label: "Classroom Hub", shortLabel: "Hub", icon: Home, mobile: true },
  { key: "students", label: "Students", shortLabel: "Students", icon: Users, mobile: true },
  {
    key: "observations",
    label: "Observations & Capture",
    shortLabel: "Capture",
    icon: Camera,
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
    key: "parents",
    label: "Parent Portal",
    shortLabel: "Parents",
    icon: MessageSquareHeart,
    mobile: true,
  },
  { key: "admissions", label: "Admissions (Phase 3)", shortLabel: "Admissions", icon: UserPlus, mobile: false },
  { key: "billing", label: "Billing (Phase 4)", shortLabel: "Billing", icon: CreditCard, mobile: false },
  { key: "settings", label: "Settings & Classrooms", shortLabel: "Settings", icon: Settings, mobile: false },
];

export default function App() {
  const [activeNav, setActiveNav] = useState<NavKey>("hub");
  const [selectedClassroomId, setSelectedClassroomId] = useState<string>("");
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"guide" | "parent">("guide");

  const [bootstrap, setBootstrap] = useState<BootstrapResponse | null>(null);
  const [students, setStudents] = useState<StudentSummary[]>([]);
  const [observations, setObservations] = useState<ObservationItem[]>([]);
  const [curriculum, setCurriculum] = useState<CurriculumResponse>({
    items: [],
    areas: [],
    teksStandards: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAll = useCallback(async (classroomId: string) => {
    setError(null);
    const qs = classroomId ? `?classroomId=${encodeURIComponent(classroomId)}` : "";
    try {
      const [bootRes, stuRes, obsRes, curRes] = await Promise.all([
        fetch("/api/bootstrap"),
        fetch(`/api/students${qs}`),
        fetch(`/api/observations${qs}`),
        fetch("/api/curriculum"),
      ]);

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
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll(selectedClassroomId);
  }, [loadAll, selectedClassroomId]);

  const selectedClassroomName =
    bootstrap?.classrooms.find((c) => c.id === selectedClassroomId)?.name ?? "All Classrooms";

  function openStudent(id: string) {
    setSelectedStudentId(id);
    setViewMode("guide");
    setActiveNav("students");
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
    <div className="min-h-screen bg-stone-50 text-sage-900 flex flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 lg:w-72 md:flex-col md:fixed md:inset-y-0 bg-white border-r border-stone-200 px-4 py-6">
        <div className="flex items-center gap-3 px-2 mb-6">
          <img
            src="/icon.svg"
            alt="Forbes Academy Montessori emblem"
            className="h-10 w-10 rounded-xl shrink-0"
          />
          <div className="min-w-0">
            <p className="font-semibold text-sage-800 leading-tight truncate">Forbes Academy</p>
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

        <nav className="flex-1 space-y-1" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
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
                    ? "bg-sage-800 text-stone-50 shadow-xs"
                    : "text-sage-900/80 hover:bg-stone-100 hover:text-sage-900"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="mt-6 rounded-xl bg-sage-100/70 p-3 text-xs text-sage-800 border border-sage-800/10">
          <div className="flex items-center gap-2 font-medium">
            <ShieldCheck className="h-4 w-4 text-sage-800 shrink-0" />
            <span>Phase 1 Classroom MVP</span>
          </div>
          <p className="mt-1 text-sage-700/90 leading-relaxed">
            Running on local Cloudflare D1 with synthetic demo data. Zero real student PII is stored in Git.
          </p>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 md:pl-64 lg:pl-72 pb-24 md:pb-12">
        {/* Top Bar (Guide/Parent Switch + Mobile Classroom Picker) */}
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-stone-200 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 md:hidden">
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
                setActiveNav("settings");
                setViewMode("guide");
                setSelectedStudentId(null);
              }}
              aria-label="Open Settings & Classrooms"
              className={`rounded-lg p-1.5 border transition-colors cursor-pointer ${
                activeNav === "settings"
                  ? "bg-sage-800 text-stone-50 border-sage-800"
                  : "bg-stone-50 text-sage-800 border-stone-200"
              }`}
            >
              <Settings className="h-4 w-4" />
            </button>
          </div>

          <div className="hidden md:flex items-center gap-2 text-xs text-sage-700">
            <span className="h-2 w-2 rounded-full bg-emerald-600" />
            <span>
              D1 Connected · {bootstrap?.stats.students ?? 0} students ·{" "}
              {bootstrap?.stats.curriculumItems ?? 0} lessons ·{" "}
              {bootstrap?.stats.teksStandards ?? 0} TEKS
            </span>
          </div>

          {/* Guide View / Parent View Toggle */}
          <div className="inline-flex rounded-xl bg-stone-100 p-1 border border-stone-200">
            <button
              type="button"
              onClick={() => handleViewModeToggle("guide")}
              className={`rounded-lg px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                viewMode === "guide"
                  ? "bg-white text-sage-900 shadow-xs"
                  : "text-sage-700/70 hover:text-sage-900"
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
                  : "text-sage-700/70 hover:text-sage-900"
              }`}
            >
              Parent View
            </button>
          </div>
        </header>

        <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {error && (
            <div className="mb-5 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}

          {loading ? (
            <div className="rounded-2xl bg-white border border-stone-200 p-10 text-center text-sm text-sage-700">
              Bootstrapping Forbes Academy D1 database...
            </div>
          ) : activeNav === "hub" ? (
            <ClassroomHub
              bootstrap={bootstrap}
              students={students}
              observations={observations}
              selectedClassroomName={selectedClassroomName}
              onQuickCapture={() => setActiveNav("observations")}
              onOpenStudent={openStudent}
            />
          ) : activeNav === "students" ? (
            <StudentsView
              students={students}
              selectedStudentId={selectedStudentId}
              onSelectStudent={setSelectedStudentId}
              onDataChanged={() => void loadAll(selectedClassroomId)}
            />
          ) : activeNav === "observations" ? (
            <ObservationsView
              students={students}
              observations={observations}
              curriculum={curriculum.items}
              domains={bootstrap?.domains ?? []}
              selectedClassroomId={selectedClassroomId}
              onCreated={() => void loadAll(selectedClassroomId)}
              onOpenStudent={openStudent}
            />
          ) : activeNav === "curriculum" ? (
            <CurriculumView
              items={curriculum.items}
              areas={curriculum.areas}
              programs={bootstrap?.programs ?? []}
              onCreated={() => void loadAll(selectedClassroomId)}
            />
          ) : activeNav === "parents" ? (
            <ParentPortalView students={students} />
          ) : activeNav === "settings" ? (
            <SettingsView
              classrooms={bootstrap?.classrooms ?? []}
              programs={bootstrap?.programs ?? []}
              onUpdated={() => void loadAll(selectedClassroomId)}
            />
          ) : activeNav === "admissions" ? (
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
          ) : (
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
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        className="md:hidden fixed bottom-0 inset-x-0 z-20 bg-white/95 backdrop-blur border-t border-stone-200 safe-bottom"
        aria-label="Mobile navigation"
      >
        <div className="grid grid-cols-5">
          {NAV_ITEMS.filter((item) => item.mobile).map((item) => {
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
                  isActive ? "text-sage-800" : "text-sage-700/60"
                }`}
              >
                <Icon className="h-5 w-5" />
                <span className="truncate max-w-full px-1">{item.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
