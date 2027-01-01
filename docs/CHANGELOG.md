# Forbes Academy Montessori — Changelog

> **Living Documentation Rule:** Every push to `main` keeps this changelog (`docs/CHANGELOG.md`), the Lead Guide handbook (`docs/LEAD_GUIDE.md`), and the in-app **Lead Guide & Help** center (`src/client/components/GuideDocsView.tsx`) updated together so staff and leadership always see the latest changes inside the portal.

---

## 2027-01-01 — Cleaner Curriculum Top Bar (Underline Tabs & Compact Subject Dropdown) *(latest)*
- **Changed (`CurriculumView.tsx`):** Converted the 4 main view buttons into calm editorial underline tabs, replaced the wrapping wall of Subject Area pills with a single inline **Subject** dropdown (with live lesson counts) beside Search, removed duplicate view buttons from `More`, and hid irrelevant lesson search/filters when inside **AMI Planner** or **Curriculum Review (Temp)**.

---

## 2027-01-01 — Re-Bucketed Misplaced Lessons & Temporary Curriculum Review Audit (`f2eec73`)
- **Fixed (Production D1 Re-Bucketing):** Moved **47** `Assistants to Infancy` lessons from Primary → **Infant / Toddler** (`prog-toddler`: now 62 lessons) and **65** `Elementary -` lessons from Primary → **Lower Elementary** (`prog-lower-el`: now 78 lessons). **Primary** now holds 69 lessons and **Upper Elementary** holds 6.
- **Added (`Curriculum Review (Temp)` tab):** Temporary Lead & Admin audit view inside **Curriculum & Albums** (backed by `curriculum_review_flags` and `/api/ami/curriculum-review`) with level count pills, search/area/status filters, multi-option sorting, 1-tap **Confirm**, **Suggest Move** (with optional note), **Flag for Edit**, and **Admin-only 1-click `Apply Move Now`** / direct level dropdown. Guide move suggestions & flags now **automatically create a school-wide To-Do item** (`todo-rev-...`) for Admin approval and auto-complete it once confirmed, cleared, or applied.

---

## 2026-12-31 — Easier Feature Discovery & Auto-Clearing `NEW` Badges (`9f214ae`)
- **Added (`src/client/newFeatures.ts`):** Gold **`NEW`** highlight pills that automatically disappear after a user clicks a newly added tool once (persisted in `localStorage` under `forbes_seen_features`).
- **Changed (`CurriculumView.tsx`):** Promoted **`Progress Grid`** and **`AMI Planner`** out of `More` onto the main visible Curriculum toolbar (`Albums & Lessons | Progress Grid | AMI Planner`).
- **Changed (`ClassroomHub.tsx`):** Live attendance/ratio pill now shows on **`All Classrooms`** too (`Present: X/Y across N rooms`), switching automatically to the exact `1:ratio` target when a single classroom is selected.
- **Changed (`StudentAmiPanel.tsx`, `StudentsView.tsx`):** Added auto-clearing **`NEW`** badges to **AMI Observations: Rubric & Work Curve** and **Class Composition (`OE 2`)**.

---

## 2026-12-31 — Ellie's Complete AMI Montessori Toolkit (Waves 1–3) (`68c6229`)
- **Added (Wave 1 — Codes, 39-Item Rubric & Catalog):**
  - Optional collapsible **AMI Codes & Timing** (`choice`: `ic/gc/dc/ci`, `type`: `iw/pair/sg`, `work`: `DC/WC/wd/sd/d/u`, `completion`: `i/g`, `presentation`: `1/rp/poi`, start/end time, follow-up, reflections) inside **New Observation Modal** + code badges & filter inside **Observations**.
  - Seeded all **39 AMI Individual Summary Rubric (`OC 4`)** items (`Not Yet | Developing | Able`) on every **Student Profile** with domain & status filters.
  - Seeded Ellie's **Lesson & Activity Catalog** (~40 topics across Art, Music, EPL, Sensorial, Language, History & Art Cards, Geography & Culture, Science, Outdoor) plus **Color Box 1** and **Color Box 3** in Primary Sensorial (closing `fb-a1be0318`).
- **Added (Wave 2 — Work Curve & Planners):**
  - **Work Curve Telemetry (`OC 3`)** on every **Student Profile** with 15-minute morning cycle logger and live SVG concentration curve chart.
  - **AMI Planner** (`Curriculum → More → AMI Planner`) with **Weekly Presentation Planner (`PP 4.2`)** + printable clipboard sheet and **Monthly Curriculum Planner (`PP 1`)**.
- **Added (Wave 3 — Heatmaps, Tallies, Routines & Composition):**
  - **Whole-Class Activity Heatmap (`OM 1`)**, **Material Usage Tallies (`OM 2`)**, and **Routines & Protocols (`OE 3`)** inside **AMI Planner** (Admin-only delete on routines).
  - Optional `gender` field on students + collapsible **Class Composition (`OE 2`)** age/gender breakdown in **Students** (no real student PII seeded in code).

---

## 2026-12-31 — Product Roadmap & 3 Competitive Quick Wins (`121eceb`)
- **Added (`docs/ROADMAP.md`):** Captured the full competitor-informed roadmap across Pilot Quick Wins, Parent Experience & Compliance (opt-in Spanish translation via Workers AI, Photo Timeline, Weekly Clipboard Plan, PIN Kiosk, ZIP Backup + R2 sync), Phase 3 Admissions CRM, and Phase 4 Tuition Billing (transparent Stripe ACH + QuickBooks CSVs).
- **Added (Classroom Progress Grid):** Transparent Classroom-style **Students × Lessons** matrix view (`Progress Grid` toggle in **Curriculum & Albums**, backed by `GET /api/curriculum/progress-grid`) with sticky lesson column, color-coded status cells, and 1-tap status cycling (`Planned → Presented → Practiced → Mastered`).
- **Added (Storypark-Style Learning Stories):** Published lesson-linked observations in the **Parent Portal** now automatically display a warm **"Why this Montessori work matters"** explanation using the lesson's `parentFriendlySummary`.
- **Added (Live Room Ratio Indicator):** Displays present students vs. the classroom's `ratio_target` right in the **Classroom Hub** header whenever a specific classroom is selected.

---

## 2026-12-31 — Help Center Active Quick-Jump Pills & Search Highlighting (`8a13f67`)
- **Fixed:** Removed the permanent yellow highlight on the **Quick Camera** pill in **Lead Guide & Help** so all quick-jump pills share a clean default style and highlight clearly when selected (with a matching active border on the scrolled section card).
- **Added:** Live `<mark>` search term highlighting across topic titles, summaries, steps, and tips, plus a match count bar (`Showing X of Y topics`) with a **Clear** button.

---

## 2026-12-31 — Two-Parent / Guardian Fields & Blended Last-Name Households (`f51e45d`)
- **Added (Household Schema & Migration):** Added `primary_guardian_name`, `secondary_guardian_name`, `secondary_email`, and `secondary_phone` to `households` with an automatic idempotent D1 migration in `src/db/bootstrap.ts`.
- **Added (Two-Parent UI & Blended Surnames):** Upgraded **Add Student & Family** and **Edit Student Profile** to show side-by-side **Parent / Guardian 1** and **Parent / Guardian 2 (Optional)** columns, display both guardians on student profiles, and auto-generate blended household labels (e.g., `Garcia / Chen Family`) when parents have different last names and no custom family label is entered.
- **Changed (Search & Household Pickers):** Searching **Students** now matches either parent's name or email, and sibling / Parent Portal invite household dropdowns display both guardian names for easy matching.

---

## 2026-12-31 — Admin-Only Daily Non-Negotiables & Portrait Wrapping Fix (`71c5825`)
- **Security (Daily Non-Negotiables RBAC):** Restricted adding, editing, and deleting **Daily Non-Negotiables** (`POST`, `PATCH`, `DELETE /api/dashboard/non-negotiables`) to **`ADMIN` only** (`403` for `GUIDE`/`PARENT`). Lead Guides continue checking items off every morning (`POST .../toggle`).
- **Fixed (Portrait Readability):** Replaced single-line truncation with clean multi-line wrapping (`leading-snug break-words`) and moved category / completed-by labels onto a compact second line under each title so long Daily Non-Negotiables are easy to read on portrait iPads and phones.

---

## 2026-12-31 — Cleaner Sub-Pages & Fixed Curriculum Album Click Targets (`8edfb8f`)
- **Changed:** Removed redundant colored summary KPI strips from **Students**, **Observations**, **Curriculum**, and **Community & Comms** so every screen opens directly to its main workspace.
- **Fixed:** In **Curriculum Album View**, made the entire lesson row and the **`Open →`** link real clickable buttons, and made the right side of each album header (subject name and lesson count badge) toggle the album open/closed.
- **Logged for Later (Backups & Archives):** 1-click Excel-friendly **ZIP School Backup** (master lossless JSON + individual spreadsheet-ready CSVs per table in one download) and periodic **R2 media archive sync** for photos/videos stored in `forbes-montessori-media`.

---

## 2026-12-31 — Editable Daily Non-Negotiables, Full Editorial Cohesion & Portrait iPad Polish (`9d3e189`)
- **Added (Editable Daily Non-Negotiables):** Staff can now edit (title + category) or delete **Daily Non-Negotiables** directly on the Classroom Hub card in both **Editorial Studio** and **Forbes Classic** modes via new `PATCH /api/dashboard/non-negotiables/:id`, with an **`Edit` / `Done`** header toggle, inline pencil/trash actions, and a category selector on `+ Add`.
- **Changed (Full Editorial Studio Cohesion):** Unified global Editorial Studio CSS tokens (`--color-sage-700`, `--color-sage-100`, `--color-terracotta-100`) and converted **Community & Comms**, **Parent Portal**, **Lead Guide & Help**, and **Lead Activity** to crisp white Editorial Studio headers, serif `Newsreader` titles, underline tabs, and soft-tinted KPI/accent bands (with Classic mode preserved intact).
- **Fixed (Portrait iPad Layout):** Added a balanced 2-column `md:` layout for the **Editorial Studio** Daily Overview on portrait iPads (checklists + weekly chart side-by-side, schedule + priorities cleanly below) and polished tablet top/bottom navigation spacing and touch targets.

---

## 2026-12-31 — Admin-Only Master Curriculum Governance & Clear 2-Step Organize Flow (`705ab61`)
- **Security (Master Curriculum Governance):**
  - Master school albums (**AMI**, **NAMC**, **Forbes Shared**) and **CSV Import / `Organize`** tools are now **`ADMIN`-only** (`403` for `GUIDE`/`PARENT`).
  - Lead Guides can **browse & assign** all master lessons and **create, edit, and delete their own supplemental lessons** (`curriculum_items.created_by` with idempotent migration), with a new **`My Lessons`** quick filter tab.
  - Inside the **Lesson Detail Drawer**, read-only master lessons show a subtle *Master school album · Managed by Admin* note while keeping **Roster & Group Assign** open to all staff.
- **Changed (Clear 2-Step `Organize` Mode):** Replaced the 4 cramped dropdowns with an obvious guided flow (**Step 1: Check an album or lessons → Step 2: Click one action button** — *Switch Source*, *Move to Subject*, *Move / Rename Album*, *Change Age Level*, or *Delete Selected*), plus a plain-English **`Rename Album`** button on each album header.

---

## 2026-12-31 — Safe Admin Classroom Deletion (`a953e58`)
- **Added:** Admin-only **Delete** button (2-step confirm) on every classroom card in **Settings & Classrooms** (`DELETE /api/classrooms/:id`, `403` for `GUIDE`/`PARENT`). Safely unassigns linked students, observations, newsletters, signups, enrollments, and staff home-classroom defaults so zero data is ever lost.

---

## 2026-12-31 — Full Editorial Studio Transformation Across Every Tab (`c0f3fb8`)
- **Changed:** Expanded the **Editorial Studio** canvas to a wider airy layout (`max-w-7xl`) with crisp white sidebar chrome, circular purple avatar badge, and larger **`Newsreader`** serif page titles across every screen.
- **Added:** Soft-tinted **Editorial Summary Strips** (only visible when Editorial Studio is ON) on **Students** (*Active Students, Mastered Lessons, Birthdays, Allergy Watch*), **Observations** (*Total Notes, Shared, Private/Drafts, Photos/Video*), and **Curriculum** (*Lessons in View, Albums, Texas TEKS Aligned*).
- **Changed:** Upgraded **Community & Comms** to clean underline tabs with tinted left-accent headers across Direct Messages, Newsletter Studio, and Parent Signups, plus matching tinted bands in **Settings & Classrooms**.

---

## 2026-12-31 — App-Wide Editorial Studio Visual Cohesion (`ca6614f`)
- **Changed:** Extended the toggleable **Editorial Studio** aesthetic cohesively across the entire portal (still 100% reversible to **Forbes Classic** in **Settings & Classrooms**):
  - **Sidebar & Navigation:** Crisp white shell, **`Newsreader`** serif brand title, and soft-lavender active nav pills (`#F5F3FF`).
  - **Curriculum & Albums:** Color-coded tinted left-accent headers on every Album accordion (*Practical Life* purple, *Sensorial* blue, *Mathematics* gold, *Language* berry, *Culture* sage).
  - **Observations Archive:** Clean left-accent status bars (*Shared* green, *Draft* blue, *Internal* purple) on every observation card.
  - **Students & Parent Portal:** Matching tinted header bands on Student Breakdown cards (*Quick-Assign* blue, *Enrollment History* gold, *Observations Timeline* purple) and upgraded royal-purple radial gradient hero header on the Parent Portal.

---

## 2026-12-31 — Curriculum Organizer (Bulk Edit, Kanban Board & Sequence Reorder) (`ff4c477`)
- **Added (`Organize` Mode):** One-tap **`Organize`** button in **Curriculum & Albums** with two modes:
  - **Bulk & Sequence:** Check whole albums or individual lessons to **bulk-update Source (`AMI Album` / `NAMC Album` / `Forbes Shared`), Subject Area, Album Name, Age Level, or Delete** in one click. Rename an entire album inline, drag lessons between albums, or use `↑ / ↓` arrows to save exact Montessori presentation sequence.
  - **Kanban Board:** Drag lesson cards across Subject Area columns (*Practical Life*, *Sensorial*, *Mathematics*, *Language*, *Culture*) to recategorize visually.
- **Changed:** Switched the CSV importer's default **Library Layer** from `Forbes Shared Library` to **`AMI Album`**.

---

## 2026-12-31 — Toggleable Editorial Studio Design Mode (`927027d`)
- **Added:** **Editorial Studio** design mode inspired by modern editorial daily-overview layouts—crisp white canvas (`#FCFCFD`), **`Newsreader`** serif display greetings/titles, and a **3-column Daily Overview** on **Classroom Hub** (vertical schedule timeline, tinted left-accent grouped checklist cards, vibrant purple 7-day observation bar-chart hero card, and horizontal classroom progress breakdown bars).
- **Added:** Persistent **ON / OFF toggle** inside **Settings & Classrooms → Appearance: Editorial Studio Design** so you can switch instantly between **Editorial Studio** and **Forbes Classic** (soft lavender canvas + classic 3-tab Classroom Hub).

---

## 2026-12-31 — Personalized Student Profiles & Montessori Birthday Celebrations (`7b42237`)
- **Added (Private R2 Portrait Photos):** Staff can upload or snap a student portrait photo right on the Student Breakdown Page (`students.avatar_media_id` with idempotent migration). Photos appear on Student cards, Breakdown headers, Classroom Hub birthday cards, and the Parent Portal (strictly scoped so parents can only view their own child's portrait).
- **Added ("About This Child" Personalization):** Pick from **6 soft accent themes** (*Lavender*, *Sunflower*, *Sage*, *Clay*, *Sky*, *Berry*) and record **Favorite Works & Interests**, **Greeting & Comfort Notes**, and **Birthday Celebration Notes**.
- **Added (Montessori "Walk Around the Sun" Birthday Banners):** Automatically highlights birthdays occurring today or within 7 days on the **Student Breakdown Page**, **Students** directory cards, **Classroom Hub (Today's Focus)**, and the **Parent Portal**.

---

## 2026-12-31 — Full Parent Signups Suite (Resend Confirmations, Reminders & Slot Generator) (`3493832`)
- **Added (Resend Emails):** Automatic branded confirmation & cancellation emails when families reserve or release signup slots (`src/worker/email.ts`, replies routed to `erik@forbes.academy`).
- **Added (1-Click Reminders):** **`Send Reminders`** (emails every signed-up family their exact slot) and **`Remind Unsigned`** (emails active families in that room/school who haven't signed up yet) via `POST /api/signups/:eventId/remind`.
- **Added (Conference Slot Generator):** Auto-generate `15 / 20 / 30 / 45 / 60 min` conference slots between start/end times with optional day prefix.
- **Added (Classroom Scoping):** Events now target **Whole School** or a specific classroom (parents only see signups relevant to their child's room).
- **Added (Calendar & Notes):** Parents get an optional note box and 1-tap **`Add to Calendar` (`.ics`)** download on reserved slots.
- **Added (Staff Roster Tools):** Staff can **Assign Family** / remove claims on any slot, **Print** a clean sign-in sheet, and delete past events (`DELETE /api/signups/:eventId`).

---

## 2026-12-31 — Calmer, Plain-English "Apple Notes" Styling for Curriculum, Students & Observations (`3ba33b4`)
- **Changed:** Removed extra visual clutter and technical labels across **Curriculum & Albums**, **Students**, and **Observations**.
- **Curriculum & Albums:** Clean search bar, understated subject tabs, quiet **`Import CSV`** link, and all advanced options (`Sort`, `Age level`, `Source`, `Texas TEKS`, and `Albums / Cards`) tucked quietly under **`More`**.
- **Students:** Inline plain-English **`Sort: A–Z ▾`** selector beside `Active / Archived` tabs, with classroom and alert toggles tucked under **`More`**.
- **Observations:** Streamlined to 3 plain-English tabs (**`All`**, **`Private`**, **`Shared with Parents`**) with everything else tucked quietly under **`More`**.

---

## 2026-12-31 — Beginner-Friendly Views with Collapsible Advanced Filters & Sort (`5cdc8f9`)
- **Changed (Curriculum & Albums):** Simplified the default bar to one search box, **Subject Area quick-pills with live lesson counts**, and a 1-tap **`Filters & Sort`** button (with active-filter badge) revealing **Sort By** (*Album Sequence*, *A→Z*, *Z→A*, *Subject Area*, *TEKS Aligned First*), **Developmental Level**, **Library Layer**, and **Texas TEKS** filters.
- **Changed (Students Directory):** Added a collapsible **`Filters & Sort`** panel with sorting (*First/Last Name*, *Age Youngest/Oldest*, *Most Lessons Mastered*, *Classroom*), Classroom filter, and quick toggles (*Allergy / Medical Alerts Only*, *No Lessons Assigned Yet*).
- **Changed (Observations Archive):** Added friendly 1-tap quick pills (*All*, *Internal Only*, *Drafts*, *Shared with Parents*, *Photos & Videos Only*) and a collapsible **`Filters & Sort`** panel (*Newest/Oldest/Media First*, *Child*, *Topic*, and *General vs. Lesson-Linked*).

---

## 2026-12-31 — Smarter Scope & Sequence CSV Importer (Auto-Level & Preview Checklist) (`4f51b46`)
- **Added:** **Auto-level detection** per CSV row (recognizes `Program`, `Level`, `Age`, `Cycle`, or `Grade` columns with Montessori aliases like *Toddler/0–3*, *Primary/3–6*, *Lower El/6–9*, and *Upper El/9–12*).
- **Added:** **Searchable Preview Checklist** with checkboxes, **`Select All` / `Select None` / `Skip Duplicates`** quick actions, and live **`Already in library`** badges (duplicates auto-unchecked by default).
- **Changed:** Increased `POST /api/curriculum/import` batch capacity from **500 to 2,000 lessons** per upload.

---

## 2026-12-31 — Resend Transactional Email Domain & Reply-To Sync (`9a4b1c7`)
- **Changed:** Updated `EMAIL_FROM` in `wrangler.jsonc` and the fallback sender in `src/worker/email.ts` to **`Forbes Academy Montessori <portal@mail.forbes.academy>`** to match the verified Resend subdomain (keeping Google Workspace on `forbes.academy` untouched).
- **Added:** Set `reply_to: "erik@forbes.academy"` on invite emails so replies from staff or families route straight to Google Workspace.
- **Security:** `RESEND_API_KEY` remains strictly stored as an encrypted Cloudflare Worker Secret (never in git or `wrangler.jsonc`).

---

## 2026-12-31 — Role-Based Admin Sidebar, Safe Internal Observation Default & Longitudinal Student Archiving (`9d92d78`)
- **Changed (Role-Based Sidebar):** Grouped **Admissions (Phase 3)**, **Billing (Phase 4)**, **Lead Activity**, and **Settings & Classrooms** under an **`ADMIN`-only "School Administration"** section in the sidebar so `GUIDE` accounts stay focused exclusively on classroom tools.
- **Changed (Privacy Default):** `New Observation` now defaults to **`Internal Guide Note Only`** (never published to parents automatically), paired with 1-tap **`Publish to Parents`** / **`Make Internal`** buttons on every observation in **Observations** and the **Student Breakdown Timeline**.
- **Added (Longitudinal Student Archiving 0–12 Years):**
  - New `student_enrollments` table and **School-Year Enrollment History** card with **`+ Promote / Add School Year`** so children move cleanly between classrooms across years while keeping one permanent history.
  - Non-destructive lifecycle actions (**`Mark Alumni`**, **`Mark Withdrawn`**, **`Archive`**, **`Reactivate`**) plus an **`Active Roster` / `Archived & Alumni`** toggle in **Students**. Archived students automatically hide from daily attendance and medication alarms.
  - One-click **`Download Complete Record` (`CSV` and `JSON`)** exports on every Student Breakdown Page (staff-only, `403` for `PARENT`) containing demographics, enrollment history, lesson mastery, TEKS coverage, observations, attendance summary, care logs, and medication audit logs.
  - Admin-only **`Download Full School Backup (JSON)`** inside **Settings & Classrooms** (`GET /api/admin/backup.json`, `403` for `GUIDE`/`PARENT`).

---

## 2026-12-31 — Expanded 6-Template Newsletter Studio, Photo Galleries & Draft Editing (`0f0ee1b`)
- **Added:** **3 additional Forbes Academy newsletter templates** (6 total: *Forbes Classic Monthly*, *Work-Cycle Spotlight*, *Celebration & Events*, *Nature & Outdoor*, *Toddler Cozy Notes*, and *Head of School Letter*) with visual color swatch cards.
- **Added:** Rich newsletter customization blocks: **Subtitle/Tagline**, **Montessori Pull-Quote & Attribution**, inline **Classroom Photo Gallery** (up to 4 private R2 photos), **Highlighted Reminder / Action Box**, **Edit existing drafts/newsletters**, and per-newsletter **Print / PDF**.
- **Security:** Extended `GET /api/media/:id/file` so `PARENT` logins can view newsletter gallery images *only* when referenced inside a `PUBLISHED` newsletter for their child's classroom or Whole School.

---

## 2026-12-31 — Lead Feedback Button, Branded Newsletter Studio & Collapsible Classroom-Aware Curriculum (`cc345d1`)
- **Added:** **`Leave Feedback`** button (`FeedbackModal.tsx`, staff-only, `403` for `PARENT`) accessible from anywhere in the portal—Leads log `Bug / Glitch`, `Idea`, `Nice to Have`, or `Question` entries automatically tagged with the screen they're on. Admins review all submissions with `OPEN / IN_REVIEW / DONE` status updates and reply notes.
- **Added:** Rich **Forbes Academy Newsletter Studio** (`NewsletterCard.tsx` + upgraded `CommsView.tsx` & `ParentPortalView.tsx`) with **3 preinstalled branded templates** (*Forbes Classic Monthly*, *Work-Cycle Spotlight*, *Celebration & Events*), structured sections (Welcome, Highlights, Upcoming Dates, Montessori at Home Tip, Sign-Off), optional **uploaded header banner / Canva graphic** (private R2), and a **Live Preview** toggle.
- **Changed:** **Curriculum & Albums** now **automatically filters to the active classroom's developmental level** (with a clear banner and 1-tap *Show All Levels* + Program dropdown) and defaults to **collapsible Album Accordions** with *Expand All / Collapse All* controls and compact lesson rows.
- **Security:** `GET /api/media/:id/file` now allows `PARENT` accounts to load uploaded newsletter header banners *only* if referenced by a `PUBLISHED` newsletter for their child's classroom or Whole School.

---

## 2026-12-31 — Lead Activity Manual Refresh, CSV/PDF Reports & Digest Roadmap (`fbba35a`)
- **Changed:** Switched the Admin **Lead Activity** dashboard from 30-second auto-refresh to calm manual refresh (with last-updated CT timestamp).
- **Added:** Downloadable **CSV report** (`GET /api/admin/staff-activity.csv?date=`, `ADMIN`-only, `403` for `GUIDE`/`PARENT`) and **Print / PDF** export right inside the Lead Activity header.
- **Logged for Later:** Automated **next-morning Admin Digest email** summarizing the previous school day (to pair with the deferred Resend email key + Cloudflare Workers Cron trigger).

---

## 2026-12-31 — Live Two-Way Messaging Auto-Refresh & Unread Badges (`6d01943`)
- **Added:** `message_reads` D1 table plus `GET /api/messages/unread` and `POST /api/messages/mark-read` endpoints strictly scoped to each user's role/household.
- **Added:** Gold **unread message badges** on the **Community & Comms** sidebar/mobile nav items, per-family thread list, and Parent Portal **Messages** tab.
- **Added:** **15-second live auto-refresh** on both staff **Direct Messages** and Parent Portal **Messages**, plus automatic mark-read sync when a thread is opened or replied to.

---

## 2026-12-31 — Admin-Only Live Lead Activity Dashboard (`24c2ab0`)
- **Added:** Dedicated **`Lead Activity (Live)`** tab (`AdminActivityView.tsx`, strictly `ADMIN`-only in nav and `403` for `GUIDE`/`PARENT` on the API) that auto-refreshes every 30 seconds with a date picker for prior school days.
- **Added:** School-wide Pulse KPI strip, per-lead daily utilization cards (sign-in time, 7-day consistency, observations/published/media, non-negotiables, attendance, care logs, medications, lesson updates, and parent messages), and a filterable real-time Activity Stream.
- **Changed:** Decluttered **Settings** by replacing the inline activity block with a compact **Open Live Dashboard →** shortcut.

---

## 2026-12-31 — Cleaner Student Chips, Standard Textarea Focus, Auto Palm Rejection & OCR Fix (`14b111e`)
- **Fixed:** Replaced the faint initial circle in `New Observation` student tag chips with crisp, readable **`First Last`** chips and a clear checkmark when selected.
- **Fixed:** Removed automatic modal focus on the observation textarea so iPadOS no longer forces a floating keyboard/Scribble bar on open; uses standard `16px` spellcheck/autocorrect textbox behavior.
- **Fixed:** Upgraded `HandwritingPad` palm rejection to track a single active pointer, **automatically lock onto Apple Pencil** on first pen touch, reject wide palm touches in finger mode, and block iOS text-selection callouts on the canvas.
- **Fixed:** Hardened `POST /api/ocr/handwriting` to auto-accept Meta's Llama 3.2 Vision license agreement (`5016`) on first run and automatically fall back to `@cf/llava-hf/llava-1.5-7b-hf` if needed, with faster JPEG encoding.

---

## 2026-12-31 — Cloudflare Deployment Version Tags & Commit Messages (`ca4d0d7`)
- **Added:** GitHub Actions deployments now pass `--tag <short-sha>` and `--message <commit-subject>` to `wrangler deploy`, so every version listed in Cloudflare Workers Deployments displays its exact Git commit hash and change summary.

---

## 2026-12-31 — iPad/iPhone Dictation Guidance & Clearer Voice Feedback (`6a9c6ff`)
- **Fixed:** On iPad and iPhone (where Safari/PWA restricts the web `SpeechRecognition` API), tapping **Voice-to-Text** / **Dictate** in `New Observation` and `Quick Camera Mode` now focuses the note box and displays a clear tip to use the **Apple keyboard microphone key** instead of failing silently.
- **Fixed:** On desktop/Android browsers, microphone permission denial or dictation errors now show clear feedback messages instead of stopping quietly.
- **Added:** iPad floating-keyboard docking and dictation tips to `docs/LEAD_GUIDE.md` and the in-app **Lead Guide & Help** center.

---

## 2026-12-31 — Lead Home Classroom Defaults, Daily Guide Sign-In & Staff Activity Log (`08cf0a1`)
- **Added:** **Home Classroom assignment** (`default_classroom_id` on `users`) in **Settings → Team & Parent Accounts**—Leads automatically land in their assigned classroom on sign-in (and can still switch rooms anytime).
- **Changed:** **`GUIDE` sessions now expire nightly at midnight Central Time** (`America/Chicago`) so Leads sign in fresh each school morning. `ADMIN` and `PARENT` logins remain valid for 7 days.
- **Added:** **Admin-only Daily Staff Sign-In & Activity** panel (`GET /api/admin/staff-activity`) backed by `staff_login_logs`, tracking today's sign-in time, 7-day active days, observations logged today, non-negotiables checked today, and recent sign-in timestamps.
- **Added:** Safe idempotent `PRAGMA table_info(users)` migration so existing production D1 databases automatically add `default_classroom_id` with zero downtime.

---

## 2026-12-31 — Dedicated New Observation Modal & Scalable Observations Feed (`e97739a`)
- **Added:** Focused **`New Observation` popup modal** (`NewObservationModal.tsx`) that opens right over whatever page you are viewing (Classroom Hub, a student's profile, or the Observations tab) with clear **`Cancel`**, **`Save & Add Another`**, and **`Save & Close`** buttons—so you never lose your place.
- **Changed:** Turned the **Observations** tab into a clean, searchable, paginated archive feed (20 items at a time with **`Show More Observations`**) and live search across notes, student names, lessons, and topics.
- **Changed:** Replaced the camera icon on **`New Observation`** buttons and the **`Observations`** nav tab with a pen/note icon (`PenSquare`), reserving the camera icon exclusively for **Quick Camera Mode**.
- **Fixed:** Saving a new observation from a student's Breakdown Page now updates that child's **Observations Timeline** immediately in place.

---

## 2026-12-31 — Full-Screen Medication Alarm Lockout & Decluttered Dashboard (`7c78834`)
- **Changed:** Upgraded **Due Now** and **Overdue** medication alarms into a **full-screen blocking overlay** that prevents accessing the rest of the portal until staff log `Mark Given`, choose `Skip / Absent / Refused`, or tap `Snooze 5m`—ensuring doses are never missed even when classroom iPads are muted.
- **Changed:** Reorganized the **Classroom Hub** into 3 calm, focused tabs (**Today's Focus**, **Attendance & Care**, **Lessons & Exports**) and tightened the header so everything fits cleanly without vertical clutter.
- **Changed:** Collapsed **Today's Scheduled Medications** to a slim single-line notice when no doses are scheduled and hid **Allergy & Medical Watch** when there are zero active alerts.

---

## 2026-12-31 — Observation Shortcuts, Lesson Removal, Scroll Fix & Living Changelog (`384e589`)
- **Added:** **`+ New Observation` buttons** right inside each student's profile header and **Observations Timeline** section (pre-tags that child automatically and jumps straight to the observation note composer).
- **Added:** **Remove lesson button** (`DELETE /api/students/:id/progress/:curriculumItemId`, staff-only) next to the `Planned / Presented / Practiced / Mastered` buttons on every assigned lesson so mistaken Quick-Assign entries can be undone cleanly.
- **Added:** Living **`docs/CHANGELOG.md`** and an in-app **What's New (Changelog)** tab inside **Lead Guide & Help**.
- **Changed:** Renamed the gold **Quick Capture** header button on the **Classroom Hub** to **New Observation** for clarity.
- **Fixed:** Updating or removing lesson progress on a student profile no longer triggers a full-page loading flash that jumped the screen back to the top.

---

## 2026-12-31 — Lead Guide & Help Center (`1536d93`)
- **Added:** In-app, searchable, printable **Lead Guide & Help** center accessible to `ADMIN` and `GUIDE` staff from the sidebar and portrait iPad/phone top bar.
- **Added:** Version-controlled handbook at `docs/LEAD_GUIDE.md` including full **Quick Camera Companion (Phone Mode)** setup and PII-safety guidance.
- **Added:** One-tap **Copy Phone Link** (`https://portal.forbes.academy/?mode=capture`) and **Launch Quick Camera Mode** shortcuts inside Help.

---

## 2026-12-31 — Medication Schedules & Real-Time Alarms (`5778b64`)
- **Added:** Staff-only `student_medications` and `medication_logs` D1 tables with daily audit trail (`GIVEN`, `SKIPPED`, `REFUSED`, `ABSENT`, staff name, and timestamp).
- **Added:** Real-time escalating alarm banner (`Upcoming ≤15m`, `Due Now`, `Overdue >10m`) with Web Audio 2-tone chime, `Snooze 5m`, and daily iPad **Enable Alarm Sound** toggle.
- **Added:** **Today's Scheduled Medications** card on the Classroom Hub and **Scheduled Medications & Alarms** section on each Student Breakdown Page.
- **Security:** Strictly blocked `PARENT` accounts (`403`) and excluded from Quick Camera Mode.

---

## 2026-12-31 — iPad-First Polish & PII-Safe Phone Camera Companion (`0149360`)
- **Added:** **Quick Camera Mode** (`/?mode=capture`, PWA shortcut) streaming phone photos/videos directly to private Cloudflare R2 storage without saving to a personal Camera Roll.
- **Added:** **First Name + Last Initial only** display and 1-tap **Lock** button in Quick Camera Mode; defaults uploads to `Draft for Lead Review on iPad`.
- **Changed:** Shifted desktop sidebar breakpoint (`md:` → `lg:`) for full-width portrait iPads and added `16px` coarse-pointer inputs to prevent Safari auto-zoom.
- **Added:** **Apple Pencil Only (Palm Rejection)** toggle inside the Stylus Handwriting Pad.

---

## 2026-12-31 — Scope & Sequence Importer & Stylus Handwriting Pad (`bcd931b`)
- **Added:** Bulk CSV/paste **Scope & Sequence Importer** (`POST /api/curriculum/import`) with automatic deduplication.
- **Added:** **Stylus Handwriting-to-Text Pad** (`HandwritingPad.tsx`, `POST /api/ocr/handwriting`) using Cloudflare Workers AI vision OCR with option to attach handwritten note as an image.

---

## 2026-12-31 — Complete Phases 1 & 2 (`6e9190c`)
- **Added:** **Today's Guide Dashboard** (Daily Non-Negotiables auto-resetting by date, Guide To-Do List, Ready to Present lessons, Quick Attendance, Infant/Toddler Daily Care Logs, Smart Follow-the-Child Nudges).
- **Added:** **Community & Comms** (`CommsView.tsx`): 1:1 Parent Messaging with Quiet Hours, Newsletter Studio (classroom or school-wide), and Parent Signups with time slots and capacities.
- **Added:** Printable **Conference & TEKS Report Builder** with editable on-server narrative draft synthesis.
- **Added:** Expanded clean Montessori Scope & Sequence (61 lessons) and 22 public TEA Texas Pre-K & K–6 TEKS standards.

---

## 2026-12-31 — Manual Student/Family CRUD, Clear Demo Data & Private R2 Media (`b9f3e2f`)
- **Added:** Full manual Create/Edit/Delete for Students & Households (with sibling linking and custom fields).
- **Added:** Safe Admin-only **Clear Demo Data** tool for transitioning from sample data to real students.
- **Added:** Real private **Cloudflare R2** photo & video uploads (`POST /api/media/upload`, authenticated `GET /api/media/:id/file` with cross-family `403`).

---

## 2026-12-31 — Clickable Curriculum Drawer & Album Grouping (`f9fa727`)
- **Added:** Clickable **Lesson Detail Drawer** with 3 tabs: *Roster & Group Batch Assign*, *Edit Lesson*, and *Texas TEKS Links*.
- **Added:** **Grid / By Album** view toggle inside **Curriculum & TEKS**.

---

## 2026-12-30 — Branded Invites & Set-Password Flow (`bd22936`)
- **Added:** Single-use 48-hour **Set Password** invite links with copy-invite-link fallback in Settings (Resend email key deferred for Phase 2 later).

---

## 2026-12-30 — Official Forbes Academy Brand Theme (`db775b3`)
- **Changed:** Applied official Forbes Academy Brand Guide palette (`#5D1694` purple, `#EDD015` gold, `#481278` deep plum, `#F8F4FC` lavender-mist), tagline, and custom SVG monogram icon.

---

## 2026-12-30 — Security, Auth & RBAC Lock (`1ee7b22`)
- **Added:** PBKDF2-SHA256 authentication, SHA-256 hashed D1 sessions, `HttpOnly; Secure; SameSite=Lax` cookies, global `/api/*` auth middleware, strict `ADMIN` / `GUIDE` / `PARENT` RBAC, admin user manager, `robots.txt` (`Disallow: /`), and `noindex, nofollow`.

---

## 2026-12-30 — Production Domain, Settings & Phase 1 MVP (`326f5a5` → `ee4dd61`)
- **Added:** Cloudflare Workers + Vite + React 19 + Hono + Drizzle (D1/R2) PWA foundation, GitHub Actions auto-deploy to `https://portal.forbes.academy`, School Settings & Classrooms manager, Student Breakdown Page, Multi-Space Observations, 3-Layer Curriculum, Texas TEKS crosswalk, and CSV exports.
