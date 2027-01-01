# Forbes Academy Montessori — Lead Guide & Assistant Working Handbook

> *"Put heart, soul, and passion into everything you do."*
>
> Live Portal: **https://portal.forbes.academy**
> Quick Camera Companion (Phone Mode): **https://portal.forbes.academy/?mode=capture**

This is a living, plain-English handbook for Forbes Academy Montessori Lead Guides, Assistants, and Administrators. The same guide—along with a full **What's New (Changelog)**—is built directly into the portal under **Lead Guide & Help** so staff can search it right from the classroom iPad.

> **Always Up to Date:** Every push to `main` updates `docs/LEAD_GUIDE.md`, `docs/CHANGELOG.md`, and the in-app **Lead Guide & Help** center together.

---

## 1. Getting Started & iPad Setup

### First-Time & Daily Sign In
1. Open **https://portal.forbes.academy** in Safari on your classroom iPad (or Chrome/Safari on desktop).
2. Sign in using your Forbes Academy staff account created by the administrator.
3. If you received a **Set Password** invite link, open it within 48 hours to choose your password.
4. **Daily Morning Sign-In (Guides):** Lead/Assistant Guide accounts automatically sign out overnight at **midnight Central Time**, so Guides sign in fresh each school morning (helping the school track daily use). Administrators and Parent accounts stay signed in for 7 days.

### Add to iPad Home Screen (Recommended)
1. In Safari on the iPad, tap the **Share** button (square with an arrow pointing up).
2. Tap **Add to Home Screen**.
3. Keep the name **Forbes Academy** and tap **Add**.
4. The portal now opens full-screen like a native app, with portrait-friendly bottom navigation and full-width workspace layout.

### Home Classroom Default & Previewing Parent View
- Once assigned by an Administrator under **Settings → Team & Parent Accounts**, your portal automatically opens straight to your **Home Classroom** every time you sign in. You can still switch rooms from the **Active Classroom** dropdown if covering another room.
- Use the **Guide View / Parent View** toggle in the top bar anytime to preview exactly what families see—only **Published** observations, parent-friendly lesson summaries, newsletters, and signups appear to families.

### iPad Keyboard Tips (Floating Keyboard & Dictation)
- **Floating Keyboard:** If your iPad keyboard opens small and floating (common when tapping with an Apple Pencil or after pinching the keyboard), drag the **gray bar at the bottom** of the keyboard down to the bottom edge of the screen—or spread two fingers outward on it—to dock it full-width. Tapping a text field with your **finger** instead of the Pencil also opens the full keyboard.
- **Dictation on iPad/iPhone:** Use the **built-in microphone key on your Apple keyboard** for fast, reliable on-device dictation everywhere in the portal (Apple limits browser-based speech APIs inside Safari and Home Screen apps).

---

## 2. Quick Camera Companion (Phone Mode)

The **Quick Camera Companion** turns a phone into a fast, PII-safe classroom camera—no App Store download or separate account required.

### How to Open & Install on a Phone
- **Direct URL:** Open **https://portal.forbes.academy/?mode=capture** on an iPhone or Android phone and sign in with your staff account.
- **Add to Phone Home Screen:**
  - *iPhone (Safari):* Tap **Share → Add to Home Screen → Add**.
  - *Android (Chrome):* Tap **⋮ Menu → Install app / Add to Home screen**.
- **From Inside the Portal:** Tap the gold **Quick Camera Mode** button in the sidebar (or **Camera** in the top bar on portrait iPad/phone).

### The 10-Second Classroom Workflow
1. **Take Photo** or **Record Video** — launches the rear camera directly (`capture="environment"`). You can snap multiple photos/videos in one batch, or tap **Choose from Device Files** if needed.
2. **Tag Children** — tap large, thumb-friendly student chips for one child or a group.
3. **Optional Quick Caption** — type a short note or tap **Dictate** to speak a quick observation using Voice-to-Text.
4. **Upload Privately** — streams photos/videos straight into Forbes Academy's private Cloudflare R2 storage and attaches them to a new observation.
   - By default, captures save as **Draft for Lead Review on iPad** so you can expand the note, link a Montessori lesson, or approve before publishing to parents.
   - You can also switch the dropdown to **Publish Directly to Parent Portal** or **Internal Guide Note Only**.

### How Student PII Is Protected
- **Never saved to personal Camera Roll:** Camera captures stay in browser memory only during upload and are immediately cleared after upload finishes—they never mingle with personal iCloud or Google Photos libraries.
- **First Name + Last Initial only:** The phone screen shows minimal identifiers (e.g., `Sofia A.`). Full last names, parent contact info, birthdates, allergies, and medication schedules are never shown in Quick Camera Mode.
- **Private authenticated storage:** Files are stored in a private Cloudflare R2 bucket and served only through authenticated portal links—never public URLs.
- **One-Tap Lock:** Tap **Lock** in the top-right corner to sign out immediately when finished or passing a phone off.

---

## 3. Today's Guide Dashboard (Classroom Hub)

Open **Classroom Hub** each morning—organized into **3 calm tabs** so the iPad stays uncluttered:

- **Tab 1 — Today's Focus:**
  - **Live Room Ratio Indicator** — when a single classroom with a target ratio is selected, the header shows present children vs. `1:ratio_target` (green when within 1 adult, amber with adults needed when above).
  - **Today's Scheduled Medications** (shows a slim single-line notice when no doses are scheduled).
  - **Daily Non-Negotiables** — school-wide or classroom checklists that auto-reset every morning and stamp **who** checked off each item. Guides check items off daily; **Admins** manage the list (`+ Add`, `Edit`, rename/recategorize, or delete). Long titles wrap cleanly across multiple lines on portrait iPads and phones.
  - **Guide To-Do List** — quick one-off reminders like shelf repairs, material prep, or supply orders with optional due dates.
  - **Allergy & Medical Watch** — shown automatically when active flags exist.
- **Tab 2 — Attendance & Care:**
  - **Quick Daily Attendance** — one-tap `Present`, `Ext. Day`, or `Absent` toggles per child.
  - **Infant / Toddler Daily Care Logs** — quickly record `MEAL`, `NAP`, `DIAPER`, `SUPPLIES NEEDED`, or `MOOD` entries shared with the child's family.
- **Tab 3 — Lessons & Exports:**
  - **Ready to Present (Planned Lessons)** — any lesson marked **Planned** on a student's profile surfaces here with a 1-tap **Mark Presented** button.
  - **Follow-the-Child Nudges** — gentle reminders showing students without an observation in 7+ days and drafts awaiting Lead review.
  - **One-Click Exports** — download clean **Students CSV** or **Progress & TEKS CSV** files anytime for Excel or Google Sheets.

---

## 4. Medication Schedules & Real-Time Alarms

Medication tracking is **100% staff-only** (never visible to parents or in Quick Camera Mode).

### Adding or Pausing a Schedule
1. Open **Students** and tap a child's profile.
2. Scroll to **Scheduled Medications & Alarms**.
3. Tap **Add Medication**, enter the medication name, dosage (e.g., `5 mL`), scheduled 24-hour/local time, and instructions (e.g., *"Give with lunch water, stored in locked cabinet"*), then tap **Save Alarm Schedule**.
4. When a prescription ends, tap **Pause / Archive** to keep history intact while silencing future alarms.

### Daily iPad Setup for Sound Alarms
> **Important iPad Safari Step:** iOS requires one user tap before playing audio. At the start of the morning, tap **Enable Alarm Sound** (or **Sound On**) once on the classroom iPad. This unlocks the Web Audio chime and lets you opt into browser Notifications.

### How Alarms Escalate (Works Even When Muted)
- **Upcoming (within 15 min):** Soft gold non-blocking banner gives an early heads-up.
- **Due Now (0–10 min past):** **Full-screen blocking takeover** (amber header + optional 2-tone chime) that prevents using the rest of the portal until handled.
- **Overdue (> 10 min past):** **Full-screen blocking takeover** (high-contrast red urgent header + optional repeating chime) until logged or snoozed.

### Logging & Audit Trail
- On the full-screen alarm takeover (or **Today's Scheduled Medications** card on the Classroom Hub), tap:
  - **Mark Given** — logs immediately with your name and exact timestamp and unblocks the app.
  - **Skip / Absent / Refused** — records why a dose was not given (with audit stamp) and unblocks the app.
  - **Snooze 5m** — temporarily dismisses the takeover for 5 minutes; it returns full-screen automatically until logged.
- Every logged entry updates both the Classroom Hub and the child's Breakdown Page immediately.

---

## 5. Students, Lesson Progress & Texas TEKS

- **Add Student & Family:** Under **Students**, tap **Add Student** to enter **Parent / Guardian 1** and **Parent / Guardian 2 (Optional)** side-by-side, or link siblings to an existing family. Parents and children can have different last names — leaving the Household Label blank auto-creates a combined label (e.g., `Garcia / Chen Family`). Searching **Students** matches either parent's name or email.
- **Student Breakdown Page:** Tap any child to see their complete picture on one calm page:
  - **Personalized Profile & Portrait Photo:** Tap the camera icon on a child's avatar to upload a private R2 portrait photo, pick a soft accent color theme, and add **Favorite Works & Interests**, **Greeting & Comfort Notes**, and **Birthday Celebration Notes**.
  - **Montessori Birthday Banner ("Walk Around the Sun"):** Automatically celebrates birthdays today or within 7 days on the child's profile, Students cards, Classroom Hub, and Parent Portal.
  - Allergy/medical alerts & linked siblings
  - Scheduled Medications & Alarms
  - Montessori Area Progress Bars
  - **Student-First Quick-Assign** — search and assign any AMI, NAMC, or Forbes Shared Library lesson directly from the child's profile (no bouncing around tabs!).
  - Lesson status buttons: `Planned → Presented → Practiced → Mastered` (updates smoothly in place without jumping back to the top of the page).
  - **Remove Mistaken Lesson:** Click **Remove** (trash icon) beside any assigned lesson's status buttons to unassign it cleanly.
  - **Automatic Texas TEKS Alignment Report** — translates Montessori progress into TEA Pre-K Guidelines and K–6 TEKS standards automatically.
  - Multi-space Observation Timeline (shows both lesson-linked and general observations, plus a **`+ New Observation`** button that opens the composer pre-tagged for that child).
- **Printable Conference & TEKS Report:** Tap **Conference Report** on a student profile to generate an editable narrative draft from recorded observations and mastery, then click **Print / PDF**.
- **Full-Cycle Archiving & School-Year History (0–12 Years):**
  - Toggle between **Active Roster** and **Archived & Alumni** at the top of **Students**.
  - On any child's profile, use **Promote / Add School Year** to log their classroom transition each year without losing prior years' lessons or observations.
  - Use **Mark Alumni**, **Mark Withdrawn**, or **Archive** instead of deleting records—archived children leave daily attendance and medication alarms while staying searchable and downloadable forever.
  - Tap **CSV** or **JSON** at the top of any child's profile to download their complete longitudinal record (demographics, enrollment history, lesson mastery, TEKS coverage, observations, attendance summary, care logs, and medication logs).
- **School-Wide Admin Backup:** Administrators can download a full school JSON backup anytime inside **Settings & Classrooms → School Data Backup & Archiving** (alongside Cloudflare D1's built-in 30-day Time Travel recovery).

---

## 6. Observations, Voice & Apple Pencil Handwriting

Creating an observation now opens a focused **New Observation popup modal** right on top of whichever screen you are on—so you **never lose your place**.

- **3 ways to open it (look for the pen icon, separate from the camera icon for Quick Camera Mode):**
  1. Tap the gold **New Observation** button on the **Classroom Hub**.
  2. Tap **New Observation** inside any child's profile (pre-tags that child automatically).
  3. Tap **New Observation** at the top of the **Observations** tab.
- **Saving options:** Tap **Save & Close** to return right where you were (your view updates immediately), **Save & Add Another** to log a rapid series of notes, or **Cancel** to close without saving.
- **Clean Observations Feed:** The **Observations** tab is now a dedicated, searchable archive with filters (Search text, Child, Topic, Visibility) and a **Show More Observations** button so it stays fast and uncluttered as history grows.

Document classroom moments effortlessly:

- **Lesson Is Always Optional:** Record general/standalone observations for Social-Emotional, Work Habits, Independence, Peer Interactions, Behavior, Concentration, Grace & Courtesy, Motor Skills, or Overall Development without tying them to a lesson.
- **Multi-Child Tagging:** Tap multiple student chips to attach one observation (and its photos/videos) to every child involved.
- **Voice-to-Text Dictation:** Tap **Dictate / Voice-to-Text** on desktop Chrome or Android for hands-free notes. On **iPad/iPhone**, tapping it focuses the box and reminds you to tap the **microphone key on your Apple keyboard** for reliable native dictation.
- **Stylus Handwriting-to-Text Pad:**
  - Open the handwriting pad to write directly with an **Apple Pencil** or stylus.
  - **Automatic Palm Rejection:** Touching the pad with an Apple Pencil automatically locks into **Pencil Only** mode so resting your hand won't draw stray lines (and wide palm contacts are ignored in finger mode).
  - Tap **Convert to Text** to transcribe your handwriting into the observation box (powered privately by Cloudflare Workers AI), or attach the handwritten note as an image.
- **Visibility Controls (Safe Private Default):**
  - New observations **default to `Internal Guide Note Only`** so nothing is shared with families by accident.
  - `Draft for Parents` — saved for Lead review before publishing.
  - `Published` — visible inside the tagged families' Parent Portal.
  - Use the 1-tap **`Publish to Parents`** button (or **`Make Internal`**) right on any observation card in **Observations** or on a child's **Observations Timeline** whenever you're ready.

---

## 7. Curriculum, Albums & Bulk Import

Open **Curriculum & TEKS** to manage the school's 3-layer curriculum:
1. **Standard AMI / NAMC Albums** — clean Montessori scope & sequence titles and parent-friendly summaries.
2. **Forbes Shared Library** — supplemental lessons guides create and share across the school.
3. **Custom Student Lessons** — individualized works created for a specific child.

### Key Tools
- **Beginner-Friendly Search & Quick Pills:** Every main list (**Curriculum & Albums**, **Students**, and **Observations**) starts calm and simple—just a search bar and 1-tap pills (like Subject Areas with live counts, or *Internal / Drafts / Published / Photos & Videos Only*). Tap **`Filters & Sort`** whenever you want advanced sorting (A→Z, age, most lessons mastered, TEKS-first, oldest-first) or deeper filtering.
- **Classroom-Aware Level Filter:** Selecting a classroom in the sidebar/top bar **automatically filters Curriculum** to that room's developmental level (e.g., *Olive Primary → Primary 3–6*). Tap **Show All Levels** or open **`Filters & Sort`** anytime to browse the full school catalog.
- **Collapsible Albums & Grid Toggle:** Defaults to clean **collapsible Album Accordions** with **Expand All / Collapse All** controls and compact rows so dozens of lessons never feel cluttered. You can still switch to **Grid** view anytime.
- **Clickable Lesson Detail Drawer:** Tap any lesson to open 3 tabs:
  - *Roster & Group Batch Assign* — update multiple students' progress for that lesson at once.
  - *Edit Lesson* — refine title, album, guide description, or parent-friendly summary.
  - *Texas TEKS Links* — view or attach aligned TEA TEKS standards.
- **Bulk Scope & Sequence Importer:** Tap **Import CSV** to paste or upload a CSV (up to **2,000 lessons** per upload, defaulting to **AMI Album**). If your CSV includes a `Level` / `Program` / `Age` column, the importer automatically assigns each row to the right developmental level (Toddler, Primary, Lower El, or Upper El). Use the **searchable preview checklist** to uncheck any rows you don't need—duplicates already in the library are flagged and unchecked automatically. *Reminder: only import standard titles, sequence, original summaries, or your own notes—not verbatim copyrighted AMI/NAMC paid album scripts.*
- **Permissions & My Lessons:** Administrators manage the school's master **AMI / NAMC / Forbes Shared** albums (including CSV imports and **`Organize`**). Lead Guides can freely browse and assign every master lesson to students, and can create, edit, and delete their own supplemental lessons—tap the **`My Lessons`** tab anytime to see just the lessons you created.
- **Curriculum Organizer (`Organize` Mode · Admin Only):** Tap **`Organize`** in **Curriculum & Albums**, then follow the 2 steps: **Step 1:** check whole albums or individual lessons → **Step 2:** pick one action (*Switch Source*, *Move to Subject*, *Move / Rename Album*, *Change Age Level*, or *Delete Selected*), plus plain-English **`Rename Album`** buttons, `↑ / ↓` sequence arrows, and a **Kanban Board** view.

---

## 8. Parent Communication, Newsletters & Signups

Open **Community & Comms** to stay connected with families inside one calm platform:

- **Direct 1:1 Parent Messaging:** Thread-by-family inbox with a visible **Quiet Hours** reminder (`Mon–Fri 5:30 PM – 7:30 AM & Weekends`), **gold unread message badges** (on the sidebar, mobile nav, and family list), and **15-second live auto-refresh** so replies show up automatically on both sides without reloading.
- **Newsletter Studio:** Choose from **6 preinstalled Forbes Academy templates** (*Forbes Classic Monthly*, *Work-Cycle Spotlight*, *Celebration & Events*, *Nature & Outdoor*, *Toddler Cozy Notes*, and *Head of School Letter*). Customize the subtitle, Welcome message, Montessori pull-quote, up to **4 inline classroom photos**, Classroom Highlights, Upcoming Dates, Montessori-at-Home Tip, Reminder/Action box, and optional header banner/Canva graphic. Click **Live Preview** or **Edit** anytime before publishing to one classroom or the **Whole School** (and **Print / PDF** from any newsletter).
- **Parent Signups (with Email Confirmations & Reminders):** Create signup events for Parent-Teacher Conferences, classroom volunteering, events, or supplies targeting **Whole School** or a specific classroom. Use **Auto-Generate Conference Times** to build 15–60 min slots in one click. Families automatically get a branded Resend confirmation email and an **Add to Calendar (`.ics`)** button. Staff can **Send Reminders**, **Remind Unsigned** families, assign/remove families on slots, **Print** a sign-in sheet, or delete old events.
- **Strict Family Privacy:** Parent logins can **only** view their own linked household's children, `Published` observations/photos, care logs, published newsletters, messages, and signup slots. Internal notes, draft observations, medications, and other families' data are strictly blocked server-side.

---

- **AMI Observations, 39-Item Rubric & Work Curve:**
  - Inside **New Observation**, expand **+ Add AMI Codes & Timing (Optional)** to log `ic/gc/dc/ci`, `iw/pair/sg`, `DC/WC/wd/sd/d/u`, `i/g`, `1/rp/poi`, start/end times, follow-up points, and reflections.
  - Inside every **Student Profile**, use **AMI Observations: Rubric & Work Curve** to score the 39-item **`OC 4` rubric** (`Not Yet | Developing | Able`) or plot 15-minute **`OC 3` Work Curve** intervals.
- **AMI Planner (`Curriculum → More → AMI Planner`):** Includes **Weekly Presentations (`PP 4.2`)** with printable clipboard sheet, **Monthly Curriculum Planner (`PP 1`)**, **Whole-Class Heatmap (`OM 1`) & Material Tallies (`OM 2`)**, and **Routines & Protocols (`OE 3`)**.
- **Class Composition (`OE 2`):** Under **Students**, expand **Class Composition** to see active age-group and gender breakdowns.

---

## 9. Tracking Changes (Changelog)

Every new feature, adjustment, and bug fix is logged inside:
- The **What's New (Changelog)** tab inside **Lead Guide & Help** in the portal.
- **`docs/CHANGELOG.md`** in GitHub for a complete chronological history.

---

## 10. Admin Tools: Lead Activity Report

Administrators (`ADMIN` role only—hidden from `GUIDE` and `PARENT` accounts) have a dedicated **Lead Activity** view in the sidebar (and pulse icon in the portrait iPad top bar). Refresh manually anytime and export reports for any school day:
- School-wide daily KPIs (Leads Signed In, Observations & Media, Drafts Waiting, Lesson Updates, Attendance/Care/Meds, Parent Messages).
- Per-lead utilization cards with morning sign-in time (Central Time) and 7-day active streak.
- **Download CSV** & **Print / PDF** report buttons for the selected date (plus a filterable Activity Stream).
- *Logged for later:* Automated next-morning Admin Digest email summarizing the previous day (paired with Resend email setup).

---

## 11. Leaving Feedback While Testing

Leads and staff can tap **Leave Feedback** anytime (in the sidebar on landscape iPad/desktop, or the message-plus icon in the top bar on portrait iPad/phone) to submit a **Bug / Glitch**, **Idea**, **Nice to Have**, or **Question**. The portal automatically tags the screen you're on so Admins can review, update status (`Open` → `In Review` → `Done`), and leave reply notes right inside the modal.

---

## 12. Data Backups & Archives

- **Current Downloads:**
  - **JSON (Full School Backup & Per-Student Archive):** Best for complete disaster-recovery backups and future platform migrations because it preserves every table, column, and relationship.
  - **CSV:** Best for opening directly in Excel or Google Sheets (Students, Progress & TEKS, Per-Student Archive, Lead Activity).
  - **PDF:** Best for printable Conference Reports and Sign-In Sheets.
- **Media Note:** JSON backups store observation text and media *references*; the actual photo/video files live in the private Cloudflare R2 bucket (`forbes-montessori-media`).
- *Logged for later:* 1-click Excel-friendly **ZIP School Backup** (master JSON + individual CSVs per table) and periodic **R2 media archive sync**.
