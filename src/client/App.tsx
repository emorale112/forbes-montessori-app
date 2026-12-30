import { useEffect, useState } from "react";
import {
  BookOpen,
  Camera,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  FileSpreadsheet,
  Home,
  MessageSquareHeart,
  ShieldCheck,
  Sparkles,
  UserPlus,
  Users,
} from "lucide-react";

interface HealthResponse {
  status: string;
  app: string;
  runtime: string;
  bindings: {
    db: boolean;
    media: boolean;
  };
  timestamp: string;
}

interface RoadmapPhase {
  id: string;
  phase: string;
  title: string;
  status: "ready" | "planned";
  highlights: string[];
}

interface RoadmapResponse {
  school: string;
  programs: string[];
  phases: RoadmapPhase[];
}

type NavKey =
  | "hub"
  | "students"
  | "observations"
  | "curriculum"
  | "parents"
  | "admissions"
  | "billing";

const NAV_ITEMS: Array<{
  key: NavKey;
  label: string;
  shortLabel: string;
  icon: typeof Home;
  mobile: boolean;
  description: string;
}> = [
  {
    key: "hub",
    label: "Classroom Hub",
    shortLabel: "Hub",
    icon: Home,
    mobile: true,
    description: "Daily attendance, ratios, Infant/Toddler care logs, and quick actions.",
  },
  {
    key: "students",
    label: "Students",
    shortLabel: "Students",
    icon: Users,
    mobile: true,
    description: "Household-first SIS, medical/allergy banners, custom fields, and Student Breakdown pages.",
  },
  {
    key: "observations",
    label: "Observations & Media",
    shortLabel: "Capture",
    icon: Camera,
    mobile: true,
    description: "Multi-child photo/video tagging and decoupled, multi-space observations.",
  },
  {
    key: "curriculum",
    label: "Curriculum & TEKS",
    shortLabel: "Curriculum",
    icon: BookOpen,
    mobile: true,
    description: "3-layer AMI + NAMC + Forbes Shared Library with background Texas TEKS alignment.",
  },
  {
    key: "parents",
    label: "Parent Portal",
    shortLabel: "Parents",
    icon: MessageSquareHeart,
    mobile: true,
    description: "Direct messaging with quiet hours, portfolios, newsletters, and conference signups.",
  },
  {
    key: "admissions",
    label: "Admissions",
    shortLabel: "Admissions",
    icon: UserPlus,
    mobile: false,
    description: "Relationship-centered inquiry pipeline, tours, waitlist, and re-enrollment wizard.",
  },
  {
    key: "billing",
    label: "Billing",
    shortLabel: "Billing",
    icon: CreditCard,
    mobile: false,
    description: "Tuition schedules, auto-pay, Extended Day drop-ins, and tax statements.",
  },
];

export default function App() {
  const [activeNav, setActiveNav] = useState<NavKey>("hub");
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthError, setHealthError] = useState<string | null>(null);
  const [roadmap, setRoadmap] = useState<RoadmapResponse | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadInitialStatus() {
      try {
        const [healthRes, roadmapRes] = await Promise.all([
          fetch("/api/health"),
          fetch("/api/roadmap"),
        ]);

        if (!healthRes.ok) {
          throw new Error(`Health check returned ${healthRes.status}`);
        }

        const healthData = (await healthRes.json()) as HealthResponse;
        const roadmapData = roadmapRes.ok
          ? ((await roadmapRes.json()) as RoadmapResponse)
          : null;

        if (!cancelled) {
          setHealth(healthData);
          setRoadmap(roadmapData);
        }
      } catch (err) {
        if (!cancelled) {
          setHealthError(err instanceof Error ? err.message : "Unable to reach Worker API");
        }
      }
    }

    void loadInitialStatus();
    return () => {
      cancelled = true;
    };
  }, []);

  const currentSection = NAV_ITEMS.find((item) => item.key === activeNav) ?? NAV_ITEMS[0];

  return (
    <div className="min-h-screen bg-stone-50 text-sage-900 flex flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 lg:w-72 md:flex-col md:fixed md:inset-y-0 bg-white border-r border-stone-200 px-4 py-6">
        <div className="flex items-center gap-3 px-2 mb-8">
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

        <nav className="flex-1 space-y-1" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = item.key === activeNav;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveNav(item.key)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-sage-800 text-stone-50 shadow-sm"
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
            <span>Private Dev Skeleton</span>
          </div>
          <p className="mt-1 text-sage-700/90 leading-relaxed">
            Installable PWA with 100% browser, iPad, and phone parity on Cloudflare Workers.
          </p>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 md:pl-64 lg:pl-72 pb-24 md:pb-10">
        {/* Mobile Header */}
        <header className="md:hidden sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-stone-200 px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <img src="/icon.svg" alt="Forbes Academy" className="h-8 w-8 rounded-lg" />
            <div>
              <p className="text-sm font-semibold text-sage-800 leading-none">Forbes Academy</p>
              <p className="text-[11px] text-sage-700/80 mt-0.5">{currentSection.label}</p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-sage-100 px-2.5 py-1 text-[11px] font-medium text-sage-800">
            <span
              className={`h-2 w-2 rounded-full ${
                health?.status === "ok" ? "bg-emerald-600" : healthError ? "bg-red-500" : "bg-amber-500"
              }`}
            />
            {health?.status === "ok" ? "API Online" : healthError ? "API Error" : "Checking"}
          </span>
        </header>

        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
          {/* Import Ready Banner */}
          <section className="rounded-2xl bg-terracotta-100 border border-terracotta-500/25 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="h-11 w-11 rounded-xl bg-terracotta-500/15 text-terracotta-500 flex items-center justify-center shrink-0">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div className="flex-1 min-w-0">
              <h2 className="text-sm sm:text-base font-semibold text-sage-900">
                Ready for Cordelia &amp; MRX CSV Imports
              </h2>
              <p className="mt-1 text-sm text-sage-900/75 leading-relaxed">
                Drop your student rosters, AMI albums, and NAMC albums into the local{" "}
                <code className="px-1.5 py-0.5 rounded bg-white/80 text-xs font-mono text-sage-800">
                  imports/
                </code>{" "}
                folder. It is git-ignored so real student data never leaves your computer or enters GitHub.
              </p>
            </div>
          </section>

          {/* Hero / Active Pillar */}
          <section className="rounded-2xl bg-white border border-stone-200 p-6 sm:p-7 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-sage-700">
                  Unified Platform Skeleton · Phase 0 Complete
                </p>
                <h1 className="mt-1.5 text-2xl sm:text-3xl font-semibold text-sage-900 tracking-tight">
                  {currentSection.label}
                </h1>
                <p className="mt-2 text-sm sm:text-base text-sage-900/75 max-w-2xl">
                  {currentSection.description}
                </p>
              </div>
              <div className="hidden md:inline-flex items-center gap-2 rounded-full bg-sage-100 px-3 py-1.5 text-xs font-medium text-sage-800 shrink-0">
                <span
                  className={`h-2 w-2 rounded-full ${
                    health?.status === "ok"
                      ? "bg-emerald-600"
                      : healthError
                      ? "bg-red-500"
                      : "bg-amber-500"
                  }`}
                />
                {health?.status === "ok"
                  ? "Cloudflare Worker API Online"
                  : healthError
                  ? "API Offline"
                  : "Connecting..."}
              </div>
            </div>

            {/* Live Binding Status Grid */}
            <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-xl bg-stone-50 border border-stone-200 p-4">
                <p className="text-xs text-sage-700/80 font-medium">Runtime</p>
                <p className="mt-1 text-sm font-semibold text-sage-900">
                  {health ? health.runtime : healthError ? "Unreachable" : "Loading..."}
                </p>
              </div>
              <div className="rounded-xl bg-stone-50 border border-stone-200 p-4">
                <p className="text-xs text-sage-700/80 font-medium">Database Binding (D1)</p>
                <p className="mt-1 text-sm font-semibold text-sage-900 flex items-center gap-1.5">
                  <CheckCircle2
                    className={`h-4 w-4 ${health?.bindings.db ? "text-emerald-600" : "text-stone-400"}`}
                  />
                  {health?.bindings.db ? "Bound (DB)" : "Pending"}
                </p>
              </div>
              <div className="rounded-xl bg-stone-50 border border-stone-200 p-4">
                <p className="text-xs text-sage-700/80 font-medium">Media Storage (R2)</p>
                <p className="mt-1 text-sm font-semibold text-sage-900 flex items-center gap-1.5">
                  <CheckCircle2
                    className={`h-4 w-4 ${health?.bindings.media ? "text-emerald-600" : "text-stone-400"}`}
                  />
                  {health?.bindings.media ? "Bound (MEDIA)" : "Pending"}
                </p>
              </div>
            </div>
            {healthError && (
              <p className="mt-3 text-xs text-red-600">API check note: {healthError}</p>
            )}
          </section>

          {/* Programs Served */}
          <section className="rounded-2xl bg-white border border-stone-200 p-6">
            <div className="flex items-center gap-2 mb-4">
              <ClipboardList className="h-4 w-4 text-sage-800" />
              <h2 className="text-base font-semibold text-sage-900">
                Programs Configured for Forbes Academy
              </h2>
            </div>
            <div className="flex flex-wrap gap-2">
              {(roadmap?.programs ?? [
                "Infant / Toddler (0–3)",
                "Primary / Children's House (3–6)",
                "Lower Elementary (6–9)",
                "Upper Elementary (9–12)",
                "Extended Day / After Care / Camps",
              ]).map((program) => (
                <span
                  key={program}
                  className="inline-flex items-center rounded-full bg-sage-100 text-sage-800 px-3 py-1.5 text-xs font-medium"
                >
                  {program}
                </span>
              ))}
            </div>
          </section>

          {/* Phased Rollout Cards */}
          <section className="space-y-3">
            <div className="flex items-center gap-2 px-1">
              <Sparkles className="h-4 w-4 text-terracotta-500" />
              <h2 className="text-base font-semibold text-sage-900">Build Roadmap</h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {(roadmap?.phases ?? []).map((phase) => (
                <article
                  key={phase.id}
                  className="rounded-2xl bg-white border border-stone-200 p-5 flex flex-col gap-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-sage-700">
                        {phase.phase}
                      </p>
                      <h3 className="mt-0.5 text-base font-semibold text-sage-900">
                        {phase.title}
                      </h3>
                    </div>
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium shrink-0 ${
                        phase.status === "ready"
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          : "bg-stone-100 text-sage-700"
                      }`}
                    >
                      {phase.status === "ready" ? "Next Up" : "Planned"}
                    </span>
                  </div>
                  <ul className="space-y-1.5 text-sm text-sage-900/80">
                    {phase.highlights.map((highlight) => (
                      <li key={highlight} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-sage-700/60 shrink-0" />
                        <span>{highlight}</span>
                      </li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
          </section>
        </div>
      </main>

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
                onClick={() => setActiveNav(item.key)}
                className={`flex flex-col items-center justify-center py-2.5 gap-1 text-[11px] font-medium transition-colors ${
                  isActive ? "text-sage-800" : "text-sage-700/60"
                }`}
              >
                <Icon className={`h-5 w-5 ${isActive ? "text-sage-800" : ""}`} />
                <span className="truncate max-w-full px-1">{item.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
