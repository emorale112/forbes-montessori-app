import { Hono } from "hono";

const app = new Hono<{ Bindings: Env }>();

app.get("/api/health", (c) => {
  return c.json({
    status: "ok",
    app: "forbes-montessori-app",
    runtime: "cloudflare-workers",
    bindings: {
      db: Boolean(c.env.DB),
      media: Boolean(c.env.MEDIA),
    },
    timestamp: new Date().toISOString(),
  });
});

app.get("/api/roadmap", (c) => {
  return c.json({
    school: "Forbes Academy Montessori",
    programs: [
      "Infant / Toddler (0–3)",
      "Primary / Children's House (3–6)",
      "Lower Elementary (6–9)",
      "Upper Elementary (9–12)",
      "Extended Day / After Care / Camps",
    ],
    phases: [
      {
        id: "phase-1",
        phase: "Phase 1",
        title: "Core SIS, Classroom & Parent MVP",
        status: "ready",
        highlights: [
          "Household & student SIS with allergies, medical alerts, and unlimited custom fields",
          "3-layer curriculum (AMI, NAMC, Forbes Shared Library) with Student-First & Group lesson assignment",
          "Decoupled, multi-space observations + ClassDojo-smooth photo/video tagging",
          "1:1 parent messaging with quiet hours, attendance kiosk & Infant/Toddler daily care logs",
          "Cordelia/MRX CSV importers and one-click Excel/CSV exports",
        ],
      },
      {
        id: "phase-2",
        phase: "Phase 2",
        title: "Forbes Custom Superpowers",
        status: "planned",
        highlights: [
          "Montessori-to-TEKS crosswalk & individualized Texas standards reports",
          "AI-assisted conference & progress report narrative drafts (guide-reviewed)",
          "Monthly Newsletter Studio (community-scoped or school-wide)",
          "Integrated parent signups for conferences, volunteering & events",
          "Direct Google Sheets export & Extended Day/Camp drop-in rosters",
        ],
      },
      {
        id: "phase-3",
        phase: "Phase 3",
        title: "Admissions CRM & Re-Enrollment",
        status: "planned",
        highlights: [
          "Public inquiry/application forms & customizable discernment pipeline",
          "Prospective parent checklist portal & e-signed enrollment contracts",
          "One-click promotion to SIS & annual multi-year re-enrollment wizard",
        ],
      },
      {
        id: "phase-4",
        phase: "Phase 4",
        title: "Tuition, Billing & Leadership Analytics",
        status: "planned",
        highlights: [
          "Tuition plans, sibling discounts, scholarships & Stripe ACH/card auto-pay",
          "Automated Extended Day/camp drop-in billing & year-end Tax/FSA statements",
          "Head of School dashboards for enrollment, retention, ratios & billing health",
        ],
      },
    ],
  });
});

export default app;
