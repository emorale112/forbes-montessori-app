# Forbes Academy Montessori — Product Roadmap

> **Strategic Positioning:** Combine **Montessori-first pedagogy & speed** (*Transparent Classroom* / *Montessori Workspace*), **real classroom ops & compliance** (*illumine* / *brightwheel* / *Procare*), and **Storypark-style family storytelling** under one roof — with **zero per-child subscription fees** and **strict role separation** so Lead Guides stay in a calm, fast classroom workspace while Admins handle school operations.

---

## 1. Already Live (Core Platform & Pilot)

- **Role-Based Platform & Privacy:** PBKDF2 auth, strict `ADMIN` / `GUIDE` / `PARENT` RBAC, daily morning sign-in tracking for Guides, Admin-only *School Administration* sidebar, and single-use email invites via Resend (`portal@mail.forbes.academy`).
- **Student Profiles & Full-Cycle Archiving:** Active / Archived & Alumni lifecycle, longitudinal school-year enrollments, **two-parent / guardian & blended last-name households**, sibling links, allergy/medical alerts, private R2 portrait photos, soft accent themes, and Montessori **"Walk Around the Sun"** birthday banners.
- **Montessori Records & Texas TEKS:** AMI / NAMC / Forbes Shared curriculum libraries, Admin-only master governance + 2-step **Organize** flow, Guide supplemental **My Lessons**, student-first Quick-Assign, auto-mapped TEA Pre-K & K–6 TEKS crosswalk, and printable Conference Reports.
- **Daily Classroom Hub & Safety:** Toggleable **Editorial Studio** vs. **Forbes Classic** modes, Admin-managed **Daily Non-Negotiables** (auto-resetting daily with audit stamp), Guide To-Dos, Attendance & Infant/Toddler Care Logs, and **Medication Schedules with Full-Screen Lockout Alarms**.
- **PII-Safe Capture:** **Quick Camera Companion** phone mode uploading straight to private Cloudflare R2 (never saving student photos to personal camera rolls), multi-child observations (defaulting to `INTERNAL`), Apple Pencil handwriting pad with palm rejection, and iPad-friendly voice dictation.
- **Family & Comms:** Quiet-hours 1:1 Direct Messaging, 6-template **Newsletter Studio**, **Parent Signups** (auto-emails, conference slot generator, `.ics` calendar export, reminders, printable sign-in sheet), **Lead Activity Report** + CSV export, **In-App Feedback Inbox**, and **Living Lead Guide & Changelog**.

---

## 2. Phase 2B — Pilot Quick Wins *(Active)*

Inspired by *Transparent Classroom*, *MRX*, *Montessori Workspace*, and *Storypark*:

- [x] **Classroom Progress Grid (`Progress Grid` view in Curriculum):** Transparent Classroom-style **Students × Lessons** matrix with sticky lesson column, color-coded status cells, and 1-tap cycling (`Planned → Presented → Practiced → Mastered`) for fast small-group planning.
- [x] **Storypark-Style "Why This Montessori Work Matters" Learning Stories:** Automatically pairs every lesson-linked observation in the Parent Portal with the lesson's warm, parent-friendly explanation — zero extra guide typing.
- [x] **Live Room Ratio Indicator:** Shows present children vs. the classroom's `ratio_target` right in the Classroom Hub header (green when covered by 1 adult, amber showing adults needed when above).
- [ ] **1-Tap "Queue Next Lesson in Album" Prompt** *(stealing MRX's best habit without the clutter)*: After marking a lesson `Mastered`, offer a gentle 1-tap prompt to queue the next lesson by `sort_order`.
- [x] **Finalize AMI Primary Scope & Sequence (Ellie's Toolkit Waves 1–3):** Implemented all 11 AMI modules (`OC 1–4`, `OM 1–2`, `PP 1`, `PP 4.2`, `OE 2–3`, `PR`), 39-item Developmental Rubric, Ellie's Lesson & Activity Catalog, and **Color Box 1 & 3** (ready for Tim's scope & sequence merge).

---

## 3. Phase 2C — Parent Experience, Compliance & Backups

Inspired by *illumine*, *Montessori Compass*, *Transparent Classroom*, and *Procare*:

- [ ] **Optional 1-Tap Bilingual Parent Translation (Spanish + more):** Powered by Cloudflare **Workers AI** strictly as an *opt-in button* for parents reading published observations, newsletters, and direct messages — keeping Guide observation writing **100% manual and unassisted** (beating *Montessori Compass*'s English-only gap without *illumine*'s forced-AI trade-off).
- [ ] **Visual Photo Timeline per Child:** Chronological gallery view across the school year in both the Student Profile and Parent Portal.
- [ ] **Reusable Weekly Lesson Plan + Printable Morning Clipboard Sheet:** Plan small groups digitally and print a clean 1-page clipboard sheet for guides who still carry paper during the morning work cycle.
- [ ] **Parent Drop-Off / Pick-Up PIN Kiosk:** 4-digit family PIN pad with authorized pickup verification and timestamped sign-in/out audit log for Texas childcare licensing.
- [ ] **Photo-Rich Semester Conference Reports:** Upgrade printable reports with visual Montessori area-mastery bars and curated published photos per child.
- [ ] **1-Click Excel-Friendly ZIP School Backup + R2 Media Sync:** Single download bundling lossless master JSON + per-table spreadsheet CSVs, plus documented periodic R2 media archive sync for `forbes-montessori-media`.
- [ ] **Next-Morning Admin Digest Email:** Automated morning summary via Resend + Cloudflare Workers Cron trigger recapping the previous school day.

---

## 4. Phase 3 — Admissions CRM *(Replacing Cordelia Admissions · Admin-Only)*

- [ ] Public inquiry and application forms embedded cleanly from `forbes.academy`.
- [ ] Relationship-centered discernment pipeline (*Inquiry → Tour Scheduled → Applied → Waitlist → Accepted → Enrolled*).
- [ ] Tour scheduling with automated Resend confirmations/reminders.
- [ ] E-signed enrollment contracts and sibling linking.
- [ ] 1-click promotion directly into classrooms, households, and active SIS rosters.

---

## 5. Phase 4 — Tuition & Extended Day Billing *(Replacing Cordelia Billing · Admin-Only)*

Lessons learned from *Brightwheel* (avoid hidden fee friction) and *Procare* (win the bookkeeper):

- [ ] **Direct Stripe ACH / Card Auto-Pay:** Transparent pass-through fees with zero hidden platform markups.
- [ ] Program tuition plans, sibling discounts, and annual/semester/monthly schedules.
- [ ] Automated Extended Day drop-in invoicing connected to daily attendance tags.
- [ ] Transparent family ledger with receipts and payment history inside the Parent Portal.
- [ ] Year-end **Tax / Dependent Care FSA Statements** (1-click PDF per family).
- [ ] **QuickBooks Online-Ready CSV Exports** for clean accounting & bookkeeper handoff.

---

## Design North Star (*Montessori Workspace* Rule)

- **≤ 2 taps on an iPad** for every daily guide action (observe, check in, mark presented, log care/meds).
- **Zero per-child SaaS fees** on Cloudflare Workers + D1 + R2.
- **Calm separation of concerns:** Guides see classrooms and children; Admins see admissions, billing, ratios, and school-wide reporting.
