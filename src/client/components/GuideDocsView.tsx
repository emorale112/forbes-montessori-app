import { type ReactNode, useMemo, useState } from "react";
import {
  ArrowRight,
  BellRing,
  BookOpen,
  Camera,
  Check,
  Copy,
  HelpCircle,
  History,
  LayoutDashboard,
  Lock,
  Mail,
  PenTool,
  Printer,
  Search,
  Tablet,
  Users,
} from "lucide-react";

type GuideNavTarget = "hub" | "students" | "observations" | "curriculum" | "comms";

interface GuideDocsViewProps {
  uiTheme?: "editorial" | "classic";
  onLaunchCamera: () => void;
  onNavigate: (nav: GuideNavTarget) => void;
}

interface GuideSection {
  id: string;
  title: string;
  shortLabel: string;
  badge: string;
  summary: string;
  icon: typeof HelpCircle;
  highlight?: boolean;
  navTarget?: GuideNavTarget;
  navLabel?: string;
  keywords: string[];
  steps: Array<{ heading: string; detail: string }>;
  tip?: string;
}

const CAPTURE_URL = "https://portal.forbes.academy/?mode=capture";

const GUIDE_SECTIONS: GuideSection[] = [
  {
    id: "quick-camera",
    title: "Quick Camera Companion (Phone Mode)",
    shortLabel: "Quick Camera",
    badge: "PII-Safe Phone Mode",
    summary:
      "Snap classroom photos and videos straight from a phone into Forbes Academy's private Cloudflare R2 storage—without saving student photos to a personal Camera Roll.",
    icon: Camera,
    highlight: true,
    keywords: [
      "phone",
      "mobile",
      "companion",
      "camera",
      "photo",
      "video",
      "pii",
      "privacy",
      "r2",
      "upload",
      "capture",
      "home screen",
      "lock",
      "dictate",
    ],
    steps: [
      {
        heading: "1. Open & Add to Phone Home Screen",
        detail:
          "Open https://portal.forbes.academy/?mode=capture on an iPhone or Android phone and sign in once with your staff account. On iPhone Safari tap Share → Add to Home Screen; on Android Chrome tap ⋮ Menu → Install app. You can also tap Quick Camera Mode right inside the portal.",
      },
      {
        heading: "2. Take Photo or Record Video",
        detail:
          "Tap Take Photo or Record Video to open the rear camera directly. Capture one moment or a multi-photo batch in seconds.",
      },
      {
        heading: "3. Tag Children & Add Optional Caption",
        detail:
          "Tap large thumb-friendly child chips (one child or a group). Optionally type a brief note or tap Dictate to speak a quick caption hands-free.",
      },
      {
        heading: "4. Upload Privately & Review on iPad",
        detail:
          "By default, uploads save as Draft for Lead Review on iPad so you can finish writing, link a Montessori lesson, or approve before families see it. Previews clear from phone memory right after upload.",
      },
      {
        heading: "5. Built-In Student Privacy Protections",
        detail:
          "Nothing saves to the personal Camera Roll or iCloud/Google Photos. Only First Name + Last Initial appear (e.g., Sofia A.)—never last names, contacts, allergies, or medications. Tap Lock in the top right to sign out immediately.",
      },
    ],
    tip: "Great workflow: Assistants snap moments during the work cycle on Quick Camera Mode, and Lead Guides review, polish, and publish approved drafts calmly on the classroom iPad.",
  },
  {
    id: "getting-started",
    title: "Getting Started & iPad Setup",
    shortLabel: "iPad Setup",
    badge: "Basics",
    summary:
      "Sign in securely, pin the portal full-screen to the classroom iPad Home Screen, switch rooms, and preview what families see.",
    icon: Tablet,
    keywords: [
      "ipad",
      "safari",
      "login",
      "invite",
      "password",
      "home screen",
      "classroom",
      "parent view",
      "guide view",
    ],
    steps: [
      {
        heading: "Daily Morning Sign-In & Invite Links",
        detail:
          "Visit https://portal.forbes.academy and sign in with your Forbes Academy account (new staff use their 48-hour Set Password link first). Guide accounts expire nightly at midnight Central Time for a fresh morning sign-in; Admins and Parents stay signed in for 7 days.",
      },
      {
        heading: "Install Full-Screen on Classroom iPad",
        detail:
          "In Safari on the iPad, tap Share → Add to Home Screen → Add. The portal opens full-screen like a native app with comfortable touch targets and portrait bottom navigation.",
      },
      {
        heading: "Automatic Home Classroom Default",
        detail:
          "When assigned by an admin in Settings, you automatically land in your own Home Classroom right after logging in. You can still switch rooms anytime from the Active Classroom dropdown when covering another room.",
      },
      {
        heading: "Guide View / Parent View Toggle",
        detail:
          "Use the top-right toggle anytime to preview exactly what families see—only Published moments, parent-friendly summaries, newsletters, and signup events appear to families.",
      },
    ],
    tip: "iPad keyboard floating? Drag the bottom gray bar straight down to the bottom edge (or spread two fingers outward) to dock it full-width. For dictation on iPad/iPhone, use the Apple keyboard's microphone key.",
  },
  {
    id: "daily-dashboard",
    title: "Today's Guide Dashboard",
    shortLabel: "Dashboard",
    badge: "Classroom Hub",
    summary:
      "Organized into 3 calm tabs—Today's Focus, Attendance & Care, and Lessons & Exports—so classroom iPads stay uncluttered.",
    icon: LayoutDashboard,
    navTarget: "hub",
    navLabel: "Open Classroom Hub",
    keywords: [
      "dashboard",
      "tabs",
      "focus",
      "non-negotiables",
      "todo",
      "attendance",
      "care log",
      "toddler",
      "meal",
      "nap",
      "diaper",
      "planned",
      "nudges",
      "export",
      "csv",
      "allergy",
    ],
    steps: [
      {
        heading: "Tab 1: Today's Focus",
        detail:
          "View Scheduled Medications (slim single-line bar when empty), Daily Non-Negotiables (auto-resetting daily with audit stamp — Guides check items off daily; Admins can add, edit, recategorize, or remove items), Guide To-Do List, and active Allergy Watch flags.",
      },
      {
        heading: "Tab 2: Attendance & Care",
        detail:
          "Tap Present, Ext. Day, or Absent in one tap per child. For Infant/Toddler rooms, record Meal, Nap, Diaper, Supplies Needed, or Mood updates right here.",
      },
      {
        heading: "Tab 3: Lessons & Exports",
        detail:
          "See Ready-to-Present planned lessons, Follow-the-Child nudges (children with no note in 7+ days + drafts waiting), and one-click Students / Progress & TEKS CSV exports.",
      },
    ],
  },
  {
    id: "medications",
    title: "Medication Schedules & Real-Time Alarms",
    shortLabel: "Med Alarms",
    badge: "Safety · Staff Only",
    summary:
      "Schedule daily doses with escalating visual banners, optional Web Audio chimes on the classroom iPad, and a daily staff administration audit log.",
    icon: BellRing,
    navTarget: "students",
    navLabel: "Open Students",
    keywords: [
      "medication",
      "medicine",
      "alarm",
      "chime",
      "sound",
      "overdue",
      "snooze",
      "dosage",
      "given",
      "absent",
      "audit",
      "safari",
      "safety",
    ],
    steps: [
      {
        heading: "Add or Pause a Schedule",
        detail:
          "Open Students → tap a child → scroll to Scheduled Medications & Alarms → click Add Medication. Enter name, dosage, time, and instructions. Use Pause / Archive when a prescription ends.",
      },
      {
        heading: "Unlock Alarm Sound on iPad Safari (Daily)",
        detail:
          "iOS requires one user tap before playing audio. Have guides tap Enable Alarm Sound (or Sound On) once at the start of the morning so chimes and optional notifications fire automatically.",
      },
      {
        heading: "Full-Screen Lockout (Works Even When Muted)",
        detail:
          "Upcoming (≤15 min before) shows a soft gold banner. Once Due Now or Overdue (>10 min past), a full-screen blocking alarm takes over the portal—preventing access until staff tap Mark Given, Skip / Absent / Refused, or Snooze 5m.",
      },
      {
        heading: "Optional Sound Toggle & Audit Trail",
        detail:
          "Tap Enable Optional Sound / Sound On if you want Web Audio chimes too. Every logged dose records your name and exact timestamp and is strictly hidden from parents and Quick Camera Mode.",
      },
    ],
    tip: "Medication alarms never appear inside the Parent Portal or on a phone running Quick Camera Mode.",
  },
  {
    id: "students-teks",
    title: "Students, Lesson Progress & Texas TEKS",
    shortLabel: "Students & TEKS",
    badge: "Profiles & Reports",
    summary:
      "Student-first workflows: assign lessons directly from a child's profile, see automatic Texas TEKS coverage, and print Conference Reports.",
    icon: Users,
    navTarget: "students",
    navLabel: "Open Students",
    keywords: [
      "student",
      "family",
      "sibling",
      "assign",
      "progress",
      "mastered",
      "teks",
      "report",
      "conference",
      "print",
      "pdf",
      "allergy",
    ],
    steps: [
      {
        heading: "Add Students & Sibling Families",
        detail:
          "Tap Add Student to create a new household or link a sibling to an existing family. Include allergy/medical alerts, Extended Day schedule, and authorized pickups.",
      },
      {
        heading: "Student-First Quick-Assign & Undo",
        detail:
          "Open any child's Breakdown Page to search and assign AMI, NAMC, or Forbes Shared Library lessons directly—no bouncing through tabs. Made a mistake? Tap Remove (trash icon) next to any assigned lesson to unassign it cleanly.",
      },
      {
        heading: "Smooth Progress & Auto-TEKS Crosswalk",
        detail:
          "Tap Planned, Presented, Practiced, or Mastered on any assigned lesson—it saves right in place without jumping back to the top. Progress automatically updates TEA Texas Pre-K Guidelines and K–6 TEKS standards.",
      },
      {
        heading: "Quick Observation Shortcut & Reports",
        detail:
          "Tap + New Observation right on the child's profile header or Observations Timeline to pre-tag that child and jump straight to the note composer. Tap Conference Report to generate a printable PDF draft.",
      },
    ],
  },
  {
    id: "observations-stylus",
    title: "Observations, Voice & Apple Pencil",
    shortLabel: "Observations",
    badge: "Capture & Notes",
    summary:
      "Log standalone or lesson-linked observations for one or multiple children using typing, Voice-to-Text, or Apple Pencil handwriting conversion.",
    icon: PenTool,
    navTarget: "observations",
    navLabel: "Open Observations",
    keywords: [
      "observation",
      "standalone",
      "general",
      "voice",
      "dictate",
      "stylus",
      "apple pencil",
      "palm rejection",
      "handwriting",
      "ocr",
      "draft",
      "publish",
      "multi-child",
    ],
    steps: [
      {
        heading: "Focused New Observation Popup (Never Lose Your Place)",
        detail:
          "Tap New Observation (pen icon) from the Classroom Hub, any student's profile (pre-tags that child), or the Observations tab. It opens a clean popup over your current screen with Cancel, Save & Add Another, and Save & Close.",
      },
      {
        heading: "Clean, Searchable Observations Feed",
        detail:
          "The Observations tab is dedicated to browsing history—with live keyword search, Student / Topic / Visibility filters, and Show More pagination (20 at a time) so it never feels cluttered.",
      },
      {
        heading: "Standalone or Lesson-Linked",
        detail:
          "Linking a lesson is always optional. Tag developmental domains like Social-Emotional, Work Habits, Independence, Peer Interactions, or Grace & Courtesy directly.",
      },
      {
        heading: "Tag One or Multiple Children",
        detail:
          "Select every child involved so the same note and photos automatically appear across each tagged child's profile.",
      },
      {
        heading: "Voice-to-Text & Apple Pencil Pad",
        detail:
          "On desktop Chrome/Android, tap Voice-to-Text. On iPad/iPhone, use the Apple keyboard's built-in microphone key. In the Stylus Handwriting Pad, Apple Pencil automatically enables palm rejection on first touch—then tap Convert to Text.",
      },
      {
        heading: "Visibility Controls",
        detail:
          "Choose Internal Guide Note (staff only), Draft for Parents (saved for Lead review), or Published (shared immediately with tagged families).",
      },
    ],
  },
  {
    id: "curriculum",
    title: "Curriculum, Albums & Bulk Import",
    shortLabel: "Curriculum",
    badge: "AMI · NAMC · Shared",
    summary:
      "Browse standard AMI/NAMC scopes, add Forbes Shared supplemental lessons, batch-assign groups, and bulk import CSV scope & sequence lists.",
    icon: BookOpen,
    navTarget: "curriculum",
    navLabel: "Open Curriculum",
    keywords: [
      "curriculum",
      "album",
      "ami",
      "namc",
      "shared library",
      "batch",
      "group",
      "import",
      "csv",
      "scope and sequence",
      "teks",
    ],
    steps: [
      {
        heading: "Classroom-Aware Level Filter & Collapsible Albums",
        detail:
          "Selecting a classroom automatically scopes Curriculum to that room's level (tap Show All Levels anytime). Lessons group inside clean collapsible Album Accordions with Expand All / Collapse All and a Grid toggle.",
      },
      {
        heading: "Lesson Detail Drawer & Group Batch Assign",
        detail:
          "Click any lesson to open 3 tabs: Roster & Group Batch Assign (update multiple students at once), Edit Lesson (title/summaries), and Texas TEKS Links.",
      },
      {
        heading: "Bulk Scope & Sequence Importer",
        detail:
          "Tap Import Scope & Sequence to paste or upload a CSV of lessons—duplicates are skipped automatically. Only upload clean titles, sequence, original summaries, or your own notes (not verbatim copyrighted paid album scripts).",
      },
    ],
  },
  {
    id: "comms-parents",
    title: "Parent Messaging, Newsletters & Signups",
    shortLabel: "Comms & Parents",
    badge: "Families",
    summary:
      "Calm, structured family communication with quiet hours, classroom or school-wide newsletters, conference signups, and strict household privacy.",
    icon: Mail,
    navTarget: "comms",
    navLabel: "Open Community & Comms",
    keywords: [
      "parent",
      "message",
      "quiet hours",
      "newsletter",
      "signup",
      "conference",
      "volunteer",
      "event",
      "privacy",
      "portal",
    ],
    steps: [
      {
        heading: "Direct 1:1 Messaging with Live Unread Badges",
        detail:
          "Message families cleanly inside household threads with a Quiet Hours reminder (Mon–Fri 5:30 PM – 7:30 AM & Weekends). Both staff and parent portals auto-refresh every 15 seconds and show gold unread badges so replies are never missed.",
      },
      {
        heading: "Forbes Academy Newsletter Studio (6 Templates)",
        detail:
          "Pick from 6 branded templates, add subtitles, Montessori pull-quotes, up to 4 classroom photos, Highlights, Upcoming Dates, Home Tips, Reminder boxes, or a custom header graphic. Preview live, edit saved drafts, and print to PDF.",
      },
      {
        heading: "Integrated Parent Signups",
        detail:
          "Post conference slots, volunteer needs, or school events with set capacities. Families claim slots themselves with real-time availability.",
      },
      {
        heading: "Strict Family Data Isolation",
        detail:
          "Parent logins are locked server-side to their own household only—they never see other families, Internal notes, Draft observations, or staff medication logs.",
      },
    ],
  },
];

interface ChangelogEntry {
  date: string;
  title: string;
  commit?: string;
  items: Array<{ type: "Added" | "Changed" | "Fixed" | "Security"; text: string }>;
}

const CHANGELOG_ENTRIES: ChangelogEntry[] = [
  {
    date: "2027-01-01",
    title: "Cleaner Curriculum Top Bar (Underline Tabs & Subject Dropdown)",
    commit: "latest",
    items: [
      {
        type: "Changed",
        text: "Replaced the cluttered wall of Subject pills with a single inline Subject dropdown beside Search, switched the main Curriculum view switcher to calm underline tabs, and hid unused filters in AMI Planner / Curriculum Review.",
      },
    ],
  },
  {
    date: "2027-01-01",
    title: "Re-Bucketed Misplaced Lessons & Temporary Curriculum Review Audit",
    commit: "f2eec73",
    items: [
      {
        type: "Fixed",
        text: "Moved 47 Assistants to Infancy lessons into Infant / Toddler (62 total) and 65 Elementary lessons into Lower Elementary (78 total); Primary now holds 69 lessons.",
      },
      {
        type: "Added",
        text: "Temporary Curriculum Review tab (open to all Guides) lets staff confirm lessons, suggest moves, or flag edits — automatically creating a To-Do item for Admin approval and auto-completing it when applied.",
      },
    ],
  },
  {
    date: "2026-12-31",
    title: "Easier Feature Discovery & Auto-Clearing NEW Badges",
    commit: "9f214ae",
    items: [
      {
        type: "Added",
        text: "New tools now display a gold NEW badge that disappears automatically once you open them.",
      },
      {
        type: "Changed",
        text: "Promoted Progress Grid and AMI Planner out of More onto the main Curriculum toolbar, and made the live Present / Ratio pill visible even on All Classrooms.",
      },
    ],
  },
  {
    date: "2026-12-31",
    title: "Ellie's Complete AMI Montessori Toolkit (Waves 1–3)",
    commit: "68c6229",
    items: [
      {
        type: "Added",
        text: "AMI Observation Codes & Timing (ic/gc/dc/ci, iw/pair/sg, DC/WC/wd/sd/d/u, i/g, 1/rp/poi) in New Observation + filter in Observations.",
      },
      {
        type: "Added",
        text: "39-item OC 4 Developmental Rubric (Not Yet | Developing | Able) and OC 3 Work Curve SVG chart on every Student Profile.",
      },
      {
        type: "Added",
        text: "AMI Planner (Curriculum → More → AMI Planner) with Weekly Presentations (PP 4.2 + Print Clipboard), Monthly Planner (PP 1), Heatmap & Tallies (OM 1/2), and Routines (OE 3).",
      },
      {
        type: "Added",
        text: "Seeded Ellie's Lesson & Activity Catalog + Color Box 1 & Color Box 3 in Primary Sensorial, plus Class Composition (OE 2) in Students.",
      },
    ],
  },
  {
    date: "2026-12-31",
    title: "Product Roadmap & 3 Competitive Quick Wins",
    commit: "121eceb",
    items: [
      {
        type: "Added",
        text: "New Classroom Progress Grid (Students × Lessons matrix) inside Curriculum & Albums for 1-tap status cycling and small-group planning.",
      },
      {
        type: "Added",
        text: "Storypark-style \"Why this Montessori work matters\" callout automatically appears under published lesson-linked observations in the Parent Portal.",
      },
      {
        type: "Added",
        text: "Live Room Ratio Indicator in the Classroom Hub header (present count vs. target 1:ratio) plus full docs/ROADMAP.md.",
      },
    ],
  },
  {
    date: "2026-12-31",
    title: "Help Center Active Quick-Jump Pills & Search Highlighting",
    commit: "8a13f67",
    items: [
      {
        type: "Fixed",
        text: "Removed the permanent yellow highlight on the Quick Camera pill so all quick-jump pills highlight clearly when selected (along with an active border on the target card).",
      },
      {
        type: "Added",
        text: "Live search term highlighting inside titles, summaries, steps, and tips plus a topic match count bar with a Clear button.",
      },
    ],
  },
  {
    date: "2026-12-31",
    title: "Two-Parent / Guardian Fields & Blended Last-Name Households",
    commit: "f51e45d",
    items: [
      {
        type: "Added",
        text: "Add Student & Family and Edit Student Profile now include side-by-side Parent / Guardian 1 and Parent / Guardian 2 (Optional) columns with full name, email, and phone.",
      },
      {
        type: "Added",
        text: "Automatically combines distinct parent last names (e.g., Garcia / Chen Family) when no custom household label is typed, and displays both guardians on profiles, sibling dropdowns, and Parent Portal invite pickers.",
      },
      {
        type: "Changed",
        text: "Searching the Students directory now matches either parent's name or email address.",
      },
    ],
  },
  {
    date: "2026-12-31",
    title: "Admin-Only Daily Non-Negotiables & Portrait Wrapping Fix",
    commit: "71c5825",
    items: [
      {
        type: "Security",
        text: "Adding, editing, and deleting Daily Non-Negotiables is now ADMIN-only (403 for Guides/Parents). Guides keep daily check-off access.",
      },
      {
        type: "Fixed",
        text: "Long Daily Non-Negotiables now wrap cleanly across multiple lines with category/completion info underneath for easy portrait iPad reading.",
      },
    ],
  },
  {
    date: "2026-12-31",
    title: "Cleaner Sub-Pages & Fixed Curriculum Album Click Targets",
    commit: "8edfb8f",
    items: [
      {
        type: "Changed",
        text: "Removed redundant colored summary KPI strips from Students, Observations, Curriculum, and Community & Comms so pages feel calmer and start directly at the content.",
      },
      {
        type: "Fixed",
        text: "Made the entire lesson row and Open → link clickable in Curriculum Album View, and made the right side of each album header (subject & count) toggle the album.",
      },
    ],
  },
  {
    date: "2026-12-31",
    title: "Editable Daily Non-Negotiables, Full Editorial Cohesion & Portrait iPad Polish",
    commit: "9d3e189",
    items: [
      {
        type: "Added",
        text: "Daily Non-Negotiables can now be edited inline (title + category) or deleted directly on the Classroom Hub card in both Editorial Studio and Classic modes via PATCH /api/dashboard/non-negotiables/:id.",
      },
      {
        type: "Changed",
        text: "Finished app-wide Editorial Studio cohesion across Community & Comms, Parent Portal, Lead Guide & Help, Lead Activity, and global theme tokens (no more leftover dark-purple/yellow mix).",
      },
      {
        type: "Fixed",
        text: "Improved portrait iPad layout with a balanced 2-column Classroom Hub overview and cleaner touch-friendly header and bottom navigation bars.",
      },
    ],
  },
  {
    date: "2026-12-31",
    title: "Admin-Only Master Curriculum & Clear 2-Step Organize Flow",
    commit: "705ab61",
    items: [
      {
        type: "Security",
        text: "Master school albums, CSV Import, and Organize tools are now ADMIN-only. Lead Guides browse/assign everything and can create, edit, and delete their own supplemental lessons (My Lessons filter).",
      },
      {
        type: "Changed",
        text: "Redesigned Organize mode into a clear 2-step flow (Step 1: check albums/lessons → Step 2: click one action button) with plain-English Rename Album labels.",
      },
    ],
  },
  {
    date: "2026-12-31",
    title: "Safe Admin Classroom Deletion",
    commit: "a953e58",
    items: [
      {
        type: "Added",
        text: "Admin-only 2-step Delete button on classroom cards in Settings & Classrooms. Safely unassigns linked students, observations, newsletters, and signups so no records are ever lost.",
      },
    ],
  },
  {
    date: "2026-12-31",
    title: "Full Editorial Studio Transformation Across Every Tab",
    commit: "c0f3fb8",
    items: [
      {
        type: "Changed",
        text: "Wider Editorial canvas, larger serif page headings, circular sidebar user avatar, tinted summary KPI strips on Students/Observations/Curriculum, underline tabs & tinted bands in Comms, and matching Settings cards.",
      },
    ],
  },
  {
    date: "2026-12-31",
    title: "App-Wide Editorial Studio Visual Cohesion",
    commit: "ca6614f",
    items: [
      {
        type: "Changed",
        text: "Extended Editorial Studio styling across the entire app: crisp white sidebar with soft lavender active pills, color-coded left-accent Album headers in Curriculum, status accent bars in Observations, tinted Student Breakdown card headers, and matching Parent Portal hero gradient.",
      },
    ],
  },
  {
    date: "2026-12-31",
    title: "Curriculum Organizer (Bulk Edit, Kanban Board & Sequence Reorder)",
    commit: "ff4c477",
    items: [
      {
        type: "Added",
        text: "Organize mode in Curriculum & Albums: 1-tap album checkboxes, bulk Layer/Area/Album/Level/Delete actions, inline album rename, ↑/↓ & drag sequence reorder, and a drag-and-drop Kanban Board by Subject Area.",
      },
      {
        type: "Changed",
        text: "CSV importer now defaults to AMI Album instead of Forbes Shared Library.",
      },
    ],
  },
  {
    date: "2026-12-31",
    title: "Toggleable Editorial Studio Design Mode",
    commit: "927027d",
    items: [
      {
        type: "Added",
        text: "Editorial Studio theme with crisp white canvas, serif greeting typography, and a 3-column Daily Overview (schedule timeline, tinted left-accent checklists, purple weekly observation chart, and progress bars).",
      },
      {
        type: "Added",
        text: "1-click ON/OFF toggle in Settings & Classrooms → Appearance to switch anytime between Editorial Studio and Forbes Classic.",
      },
    ],
  },
  {
    date: "2026-12-31",
    title: "Personalized Student Profiles & Montessori Birthday Celebrations",
    commit: "7b42237",
    items: [
      {
        type: "Added",
        text: "Private R2 student portrait photos (tap the camera badge on any child's profile), 6 soft accent color themes, and Favorite Works, Comfort, and Birthday Celebration notes.",
      },
      {
        type: "Added",
        text: "Automatic Montessori Walk Around the Sun birthday banners (today & upcoming 7 days) on Student profiles, Classroom Hub, and Parent Portal.",
      },
    ],
  },
  {
    date: "2026-12-31",
    title: "Full Parent Signups Suite (Resend Emails, Reminders & Slot Generator)",
    commit: "3493832",
    items: [
      {
        type: "Added",
        text: "Automatic branded Resend confirmation & cancellation emails when families claim or release signup slots, plus 1-click Send Reminders and Remind Unsigned buttons.",
      },
      {
        type: "Added",
        text: "Auto-Generate Conference Times (15–60 min slots), Classroom vs. Whole School scoping, parent optional notes, 1-tap Add to Calendar (.ics), staff Assign/Remove family, printable sign-in sheet, and Delete event.",
      },
    ],
  },
  {
    date: "2026-12-31",
    title: "Calmer, Plain-English Layout for Curriculum, Students & Observations",
    commit: "3ba33b4",
    items: [
      {
        type: "Changed",
        text: "Stripped visual clutter and technical labels: Curriculum leads with Search + clean subject tabs, Students adds an inline Sort dropdown, and Observations uses 3 plain-English tabs (All, Private, Shared with Parents). Advanced controls live quietly under More.",
      },
    ],
  },
  {
    date: "2026-12-31",
    title: "Beginner-Friendly Views with Collapsible Advanced Filters & Sort",
    commit: "5cdc8f9",
    items: [
      {
        type: "Changed",
        text: "Curriculum & Albums now leads with live-count Subject Area quick-pills and a collapsible Filters & Sort panel (Sequence, A–Z, Area, TEKS-first, Level, Layer, TEKS status).",
      },
      {
        type: "Changed",
        text: "Students Directory adds a collapsible Filters & Sort panel (Name, Age, Mastered Lessons, Classroom, Allergy Alerts Only, No Lessons Yet).",
      },
      {
        type: "Changed",
        text: "Observations Archive adds 1-tap quick pills (All, Internal, Drafts, Shared, Photos & Videos Only) plus collapsible sorting and Child/Topic/Type filters.",
      },
    ],
  },
  {
    date: "2026-12-31",
    title: "Smarter Scope & Sequence CSV Importer (Auto-Level & Preview Checklist)",
    commit: "4f51b46",
    items: [
      {
        type: "Added",
        text: "Auto-detects developmental level (Toddler, Primary, Lower El, Upper El) per CSV row when a Level/Program/Age column is present.",
      },
      {
        type: "Added",
        text: "Searchable preview checklist with checkboxes, Select All / Select None / Skip Duplicates actions, and auto-unchecked duplicate detection.",
      },
      {
        type: "Changed",
        text: "Raised bulk curriculum import limit from 500 to 2,000 lessons per upload.",
      },
    ],
  },
  {
    date: "2026-12-31",
    title: "Resend Transactional Email Domain & Reply-To Sync",
    commit: "9a4b1c7",
    items: [
      {
        type: "Changed",
        text: "Synced invite email sender to Forbes Academy Montessori <portal@mail.forbes.academy> (verified Resend subdomain, Google Workspace untouched).",
      },
      {
        type: "Added",
        text: "Added reply-to routing (erik@forbes.academy) on invite emails so replies go directly to Google Workspace.",
      },
    ],
  },
  {
    date: "2026-12-31",
    title: "Role-Based Admin Sidebar, Private Observation Default & Student Archiving",
    commit: "9d92d78",
    items: [
      {
        type: "Changed",
        text: "Moved Admissions (Phase 3), Billing (Phase 4), Lead Activity, and Settings into an ADMIN-only School Administration sidebar section so Guides stay focused on classroom tools.",
      },
      {
        type: "Changed",
        text: "New observations now default to Internal Guide Note Only for privacy, with 1-tap Publish to Parents / Make Internal buttons on every observation card.",
      },
      {
        type: "Added",
        text: "Full-cycle Student Archiving: School-Year Enrollment History (+ Promote), Active vs. Archived & Alumni toggle, non-destructive Mark Alumni / Withdraw / Archive actions, Complete Student Record CSV/JSON downloads, and Admin Full School Backup JSON.",
      },
    ],
  },
  {
    date: "2026-12-31",
    title: "Expanded 6-Template Newsletter Studio, Photo Galleries & Draft Editing",
    commit: "0f0ee1b",
    items: [
      {
        type: "Added",
        text: "Expanded Newsletter Studio to 6 Forbes Academy templates (added Nature & Outdoor, Toddler Cozy Notes, and Head of School Letter) with visual color swatches.",
      },
      {
        type: "Added",
        text: "Added Subtitle, Montessori Pull-Quote, inline 4-photo R2 Gallery, Reminder/Action callout box, Edit existing drafts/newsletters, and Print / PDF button.",
      },
    ],
  },
  {
    date: "2026-12-31",
    title: "Lead Feedback Button, Branded Newsletter Studio & Collapsible Classroom-Aware Curriculum",
    commit: "cc345d1",
    items: [
      {
        type: "Added",
        text: "Persistent Leave Feedback button (staff-only) to log Bugs, Ideas, Nice to Haves, or Questions with automatic page tagging and Admin status tracking.",
      },
      {
        type: "Added",
        text: "Newsletter Studio upgraded with 3 preinstalled Forbes Academy templates, structured blocks (Welcome, Highlights, Dates, Home Tip), optional R2 header banner upload, and Live Preview.",
      },
      {
        type: "Changed",
        text: "Curriculum now auto-filters to the selected classroom's developmental level (with Show All Levels toggle) and defaults to collapsible Album Accordions.",
      },
    ],
  },
  {
    date: "2026-12-31",
    title: "Lead Activity Manual Refresh, CSV/PDF Reports & Digest Roadmap",
    commit: "fbba35a",
    items: [
      {
        type: "Changed",
        text: "Switched Lead Activity from 30s auto-refresh to calm manual refresh.",
      },
      {
        type: "Added",
        text: "Download CSV and Print / PDF report exports for any selected school day (ADMIN only).",
      },
      {
        type: "Added",
        text: "Logged future next-morning Admin Digest email (paired with Resend + Workers Cron) on the roadmap.",
      },
    ],
  },
  {
    date: "2026-12-31",
    title: "Live Two-Way Messaging Auto-Refresh & Unread Badges",
    commit: "6d01943",
    items: [
      {
        type: "Added",
        text: "Per-user unread message tracking (message_reads) with gold unread badges on sidebar/mobile Comms nav, family threads, and Parent Portal Messages.",
      },
      {
        type: "Added",
        text: "15-second live auto-refresh for both staff and parent threads with automatic mark-read sync.",
      },
    ],
  },
  {
    date: "2026-12-31",
    title: "Admin-Only Live Lead Activity Dashboard",
    commit: "24c2ab0",
    items: [
      {
        type: "Added",
        text: "Dedicated Lead Activity (Live) dashboard (ADMIN only, auto-refreshes every 30s) with date picker, school-wide KPIs, per-lead daily utilization cards, and a filterable activity stream.",
      },
      {
        type: "Changed",
        text: "Simplified Settings with a compact Open Live Dashboard shortcut.",
      },
    ],
  },
  {
    date: "2026-12-31",
    title: "Cleaner Student Chips, Standard Textarea Focus, Auto Palm Rejection & OCR Fix",
    commit: "14b111e",
    items: [
      {
        type: "Fixed",
        text: "New Observation student tag chips now display clean, readable full names with a clear checkmark when selected (removed faint initial circle).",
      },
      {
        type: "Fixed",
        text: "Removed modal auto-focus so iPadOS doesn't force a floating keyboard when opening New Observation.",
      },
      {
        type: "Fixed",
        text: "HandwritingPad now enforces single-pointer drawing, auto-locks Apple Pencil palm rejection on first pen touch, and blocks iOS selection callouts.",
      },
      {
        type: "Fixed",
        text: "Workers AI OCR now auto-accepts Llama 3.2 Vision terms (5016) and falls back cleanly to LLaVA 1.5 if needed.",
      },
    ],
  },
  {
    date: "2026-12-31",
    title: "Cloudflare Deployment Version Tags & Commit Messages",
    commit: "ca4d0d7",
    items: [
      {
        type: "Added",
        text: "GitHub Actions now attaches the short Git commit hash (--tag) and commit message (--message) to every Cloudflare Workers deployment.",
      },
    ],
  },
  {
    date: "2026-12-31",
    title: "iPad/iPhone Dictation Guidance & Clearer Voice Feedback",
    commit: "6a9c6ff",
    items: [
      {
        type: "Fixed",
        text: "Voice-to-Text / Dictate buttons on iPad and iPhone now focus the note box and point to the Apple keyboard's built-in microphone key instead of failing silently.",
      },
      {
        type: "Fixed",
        text: "Desktop/Android dictation now displays clear error messages if microphone permission is blocked or speech stops.",
      },
      {
        type: "Added",
        text: "Added iPad floating-keyboard docking and native dictation tips to the Lead Guide.",
      },
    ],
  },
  {
    date: "2026-12-31",
    title: "Lead Home Classroom Defaults, Daily Guide Sign-In & Staff Activity Log",
    commit: "08cf0a1",
    items: [
      {
        type: "Added",
        text: "Home Classroom assignment per Guide/Admin in Settings—automatically selected upon login (still switchable anytime).",
      },
      {
        type: "Changed",
        text: "GUIDE sessions expire nightly at midnight Central Time for fresh daily sign-ins; ADMIN and PARENT logins remain 7 days.",
      },
      {
        type: "Added",
        text: "Admin-only Daily Staff Sign-In & Activity panel showing today's sign-in status, 7-day active days, observations/checks today, and recent sign-ins.",
      },
    ],
  },
  {
    date: "2026-12-31",
    title: "Dedicated New Observation Modal & Scalable Observations Feed",
    commit: "e97739a",
    items: [
      {
        type: "Added",
        text: "New Observation now opens as a focused popup modal right over your current page with Cancel, Save & Add Another, and Save & Close.",
      },
      {
        type: "Changed",
        text: "Observations tab is now a clean, searchable, paginated archive (20 at a time with Show More).",
      },
      {
        type: "Changed",
        text: "Swapped New Observation & Observations tab icons to a pen icon so the camera icon is reserved exclusively for Quick Camera Mode.",
      },
      {
        type: "Fixed",
        text: "Student Breakdown timelines refresh immediately when an observation is saved from the modal.",
      },
    ],
  },
  {
    date: "2026-12-31",
    title: "Full-Screen Medication Alarm Lockout & Decluttered Dashboard",
    commit: "7c78834",
    items: [
      {
        type: "Changed",
        text: "Upgraded Due Now & Overdue medication alarms to a full-screen blocking overlay so muted classroom iPads can never miss a dose until logged or snoozed 5m.",
      },
      {
        type: "Changed",
        text: "Reorganized Classroom Hub into 3 calm tabs: Today's Focus, Attendance & Care, and Lessons & Exports.",
      },
      {
        type: "Changed",
        text: "Collapsed Scheduled Medications to a slim notice when empty and hid Allergy Watch when zero flags exist.",
      },
    ],
  },
  {
    date: "2026-12-31",
    title: "Observation Shortcuts, Lesson Removal, Scroll Fix & Living Changelog",
    commit: "384e589",
    items: [
      {
        type: "Added",
        text: "+ New Observation buttons inside each student's profile header and Observations Timeline (pre-tags the child automatically).",
      },
      {
        type: "Added",
        text: "Remove button (trash icon) on every assigned lesson to cleanly undo mistaken Quick-Assign entries (staff-only DELETE endpoint).",
      },
      {
        type: "Added",
        text: "Living docs/CHANGELOG.md and this in-app What's New (Changelog) tab updated on every push.",
      },
      {
        type: "Changed",
        text: "Renamed Classroom Hub's gold Quick Capture button to New Observation for clarity.",
      },
      {
        type: "Fixed",
        text: "Updating or removing lesson progress no longer triggers a loading flash that jumps the page back to the top.",
      },
    ],
  },
  {
    date: "2026-12-31",
    title: "Lead Guide & Help Center",
    commit: "1536d93",
    items: [
      {
        type: "Added",
        text: "In-app searchable, printable Lead Guide & Help center (staff-only) plus docs/LEAD_GUIDE.md handbook.",
      },
      {
        type: "Added",
        text: "One-tap Copy Phone Link and Launch Quick Camera Mode shortcuts inside Help.",
      },
    ],
  },
  {
    date: "2026-12-31",
    title: "Medication Schedules & Real-Time Alarms",
    commit: "5778b64",
    items: [
      {
        type: "Added",
        text: "Staff-only medication schedules and daily administration audit log (GIVEN, SKIPPED, REFUSED, ABSENT).",
      },
      {
        type: "Added",
        text: "Escalating classroom banner (Upcoming ≤15m, Due Now, Overdue >10m) with optional Web Audio chime and 5m snooze.",
      },
      {
        type: "Security",
        text: "Strictly blocked PARENT accounts (403) and hidden from Quick Camera Mode.",
      },
    ],
  },
  {
    date: "2026-12-31",
    title: "iPad-First Polish & PII-Safe Phone Camera Companion",
    commit: "0149360",
    items: [
      {
        type: "Added",
        text: "Quick Camera Mode (/?mode=capture) streaming phone captures straight to private Cloudflare R2 without touching personal Camera Rolls.",
      },
      {
        type: "Added",
        text: "First Name + Last Initial only display, 1-tap Lock button, and Apple Pencil Palm Rejection toggle.",
      },
      {
        type: "Changed",
        text: "Shifted sidebar breakpoint to lg: for full-width portrait iPads and prevented Safari input auto-zoom.",
      },
    ],
  },
  {
    date: "2026-12-31",
    title: "Scope & Sequence Importer & Stylus Handwriting Pad",
    commit: "bcd931b",
    items: [
      {
        type: "Added",
        text: "Bulk CSV/paste Scope & Sequence importer with automatic duplicate detection.",
      },
      {
        type: "Added",
        text: "Stylus Handwriting-to-Text Pad using Cloudflare Workers AI vision OCR.",
      },
    ],
  },
  {
    date: "2026-12-31",
    title: "Complete Phases 1 & 2",
    commit: "6e9190c",
    items: [
      {
        type: "Added",
        text: "Today's Guide Dashboard: Daily Non-Negotiables, To-Dos, Quick Attendance, Toddler Care Logs, Ready to Present, and Follow-the-Child Nudges.",
      },
      {
        type: "Added",
        text: "Community & Comms: 1:1 Parent Messaging with Quiet Hours, Newsletter Studio, Parent Signups, and Printable Conference Reports.",
      },
      {
        type: "Added",
        text: "Expanded catalog: 61 clean Montessori lessons and 22 public TEA Texas Pre-K & K–6 TEKS standards.",
      },
    ],
  },
  {
    date: "2026-12-31",
    title: "Manual Student/Family CRUD & Private R2 Uploads",
    commit: "b9f3e2f",
    items: [
      {
        type: "Added",
        text: "Manual Create/Edit/Delete for Students & Households, Admin Clear Demo Data button, and private R2 photo/video uploads.",
      },
    ],
  },
  {
    date: "2026-12-31",
    title: "Clickable Curriculum Drawer & Album Grouping",
    commit: "f9fa727",
    items: [
      {
        type: "Added",
        text: "Lesson Detail Drawer (Roster Batch Assign, Edit Lesson, Texas TEKS Links) and Grid / By Album toggle.",
      },
    ],
  },
  {
    date: "2026-12-30",
    title: "Brand Theme, Auth Lock, Invites & Phase 1 MVP",
    commit: "326f5a5..bd22936",
    items: [
      {
        type: "Added",
        text: "PBKDF2 authentication, strict ADMIN/GUIDE/PARENT RBAC, single-use Set Password invite links, Forbes Academy purple/gold theme, and core Classroom MVP.",
      },
    ],
  },
];

const CHANGE_BADGE_STYLE: Record<ChangelogEntry["items"][number]["type"], string> = {
  Added: "bg-emerald-100 text-emerald-800",
  Changed: "bg-sky-100 text-sky-800",
  Fixed: "bg-amber-100 text-amber-900",
  Security: "bg-[#5D1694]/10 text-[#481278]",
};

function highlightMatches(text: string, rawQuery: string): ReactNode {
  const q = rawQuery.trim();
  if (!q) return text;
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const regex = new RegExp(`(${escaped})`, "gi");
  const parts = text.split(regex);
  if (parts.length <= 1) return text;
  return parts.map((part, idx) =>
    idx % 2 === 1 ? (
      <mark key={idx} className="rounded bg-[#FEF08A] px-0.5 text-[#111827]">
        {part}
      </mark>
    ) : (
      part
    )
  );
}

export function GuideDocsView({
  uiTheme = "editorial",
  onLaunchCamera,
  onNavigate,
}: GuideDocsViewProps) {
  const isEditorial = uiTheme === "editorial";
  const [activeTab, setActiveTab] = useState<"guide" | "changelog">("guide");
  const [activeSectionId, setActiveSectionId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [copied, setCopied] = useState(false);

  const filteredSections = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return GUIDE_SECTIONS;
    return GUIDE_SECTIONS.filter((sec) => {
      const hay = [
        sec.title,
        sec.badge,
        sec.summary,
        sec.tip ?? "",
        ...sec.keywords,
        ...sec.steps.map((s) => `${s.heading} ${s.detail}`),
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [query]);

  async function handleCopyLink() {
    try {
      await navigator.clipboard.writeText(CAPTURE_URL);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback for older browsers without clipboard permission
      const input = document.createElement("input");
      input.value = CAPTURE_URL;
      document.body.appendChild(input);
      input.select();
      document.execCommand("copy");
      document.body.removeChild(input);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    }
  }

  function jumpToSection(id: string) {
    setActiveSectionId(id);
    const el = document.getElementById(`guide-sec-${id}`);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      {isEditorial ? (
        <section className="rounded-2xl bg-white border border-[#EAECEF] overflow-hidden shadow-xs">
          <div className="editorial-band-purple px-5 sm:px-6 py-5 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-widest text-[#6D28D9] flex items-center gap-1.5">
                <HelpCircle className="h-3.5 w-3.5" />
                Forbes Academy Staff Handbook · Living Docs
              </p>
              <h1 className="mt-1 font-editorial text-3xl font-bold text-[#111827]">
                Lead Guide &amp; Help Center
              </h1>
              <p className="mt-1 text-sm text-[#6B7280] max-w-2xl">
                Quick step-by-step instructions for every classroom tool—including how to set up and safely use the Phone Quick Camera Companion.
              </p>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="no-print inline-flex items-center justify-center gap-2 rounded-xl bg-white border border-[#EAECEF] px-4 py-2.5 text-xs font-semibold text-[#111827] hover:bg-[#F4F5F7] shrink-0 cursor-pointer"
            >
              <Printer className="h-4 w-4" />
              Print / Save PDF
            </button>
          </div>
          <div className="no-print px-5 sm:px-6 pt-2 pb-4 border-t border-[#EAECEF] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex flex-wrap gap-1 border-b border-[#EAECEF] sm:border-b-0">
              <button
                type="button"
                onClick={() => setActiveTab("guide")}
                className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
                  activeTab === "guide"
                    ? "border-[#6D28D9] text-[#111827]"
                    : "border-transparent text-[#6B7280] hover:text-[#111827]"
                }`}
              >
                <HelpCircle className="h-3.5 w-3.5" />
                Lead Guide
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("changelog")}
                className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
                  activeTab === "changelog"
                    ? "border-[#6D28D9] text-[#111827]"
                    : "border-transparent text-[#6B7280] hover:text-[#111827]"
                }`}
              >
                <History className="h-3.5 w-3.5" />
                What&apos;s New (Changelog)
              </button>
            </div>
            {activeTab === "guide" && (
              <div className="relative flex-1 max-w-md">
                <Search className="h-4 w-4 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search guides (camera, alarms, Pencil, TEKS)..."
                  className="w-full rounded-xl bg-[#F4F5F7] border border-[#EAECEF] text-[#111827] placeholder:text-[#9CA3AF] pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30"
                />
              </div>
            )}
          </div>
        </section>
      ) : (
        <section className="rounded-2xl bg-[#5D1694] text-white p-5 sm:p-6 border-b-4 border-b-[#EDD015] shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#FDF7CC] flex items-center gap-1.5">
                <HelpCircle className="h-3.5 w-3.5" />
                Forbes Academy Staff Handbook · Living Docs
              </p>
              <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight">
                Lead Guide &amp; Help Center
              </h1>
              <p className="mt-1 text-sm text-white/85 max-w-2xl">
                Quick step-by-step instructions for every classroom tool—including how to set up and safely use the Phone Quick Camera Companion.
              </p>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="no-print inline-flex items-center justify-center gap-2 rounded-xl bg-[#EDD015] px-4 py-2.5 text-sm font-semibold text-[#26133B] hover:bg-[#EBD859] shrink-0 cursor-pointer"
            >
              <Printer className="h-4 w-4" />
              Print / Save PDF
            </button>
          </div>

          {/* Tab Switcher */}
          <div className="no-print flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl bg-white/15 p-1">
              <button
                type="button"
                onClick={() => setActiveTab("guide")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  activeTab === "guide"
                    ? "bg-white text-[#481278] shadow-xs"
                    : "text-white/90 hover:bg-white/10"
                }`}
              >
                <HelpCircle className="h-3.5 w-3.5" />
                Lead Guide
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("changelog")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  activeTab === "changelog"
                    ? "bg-white text-[#481278] shadow-xs"
                    : "text-white/90 hover:bg-white/10"
                }`}
              >
                <History className="h-3.5 w-3.5" />
                What&apos;s New (Changelog)
              </button>
            </div>
          </div>

          {/* Search */}
          {activeTab === "guide" && (
            <div className="no-print relative max-w-xl">
              <Search className="h-4 w-4 text-[#481278]/70 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search guides (e.g., phone camera, alarms, Apple Pencil, TEKS)..."
                className="w-full rounded-xl bg-white text-[#26133B] placeholder:text-stone-400 pl-10 pr-4 py-2.5 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#EDD015]"
              />
            </div>
          )}
        </section>
      )}

      {activeTab === "changelog" ? (
        <div className="space-y-4">
          <div className={`rounded-xl px-4 py-3 text-xs ${isEditorial ? "editorial-band-gold border border-[#EAECEF] text-[#92400E]" : "bg-[#FDF7CC] border border-[#E0C304]/50 text-[#481278]"}`}>
            <strong>Always Current:</strong> Every push to <span className="font-mono">main</span> updates this tab along with <span className="font-mono">docs/CHANGELOG.md</span> and <span className="font-mono">docs/LEAD_GUIDE.md</span>.
          </div>
          {CHANGELOG_ENTRIES.map((entry, idx) => (
            <section
              key={`${entry.date}-${entry.title}`}
              className={`rounded-2xl border p-5 space-y-3 ${
                idx === 0
                  ? isEditorial
                    ? "bg-white border-[#EAECEF] border-l-4 border-l-[#7C3AED]"
                    : "bg-[#F8F4FC] border-[#5D1694]/30 border-l-4 border-l-[#EDD015]"
                  : "bg-white border-stone-200"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-sage-700">
                    {entry.date}
                    {idx === 0 ? " · Latest Update" : ""}
                  </p>
                  <h2 className="text-base font-semibold text-sage-900 mt-0.5">{entry.title}</h2>
                </div>
                {entry.commit && (
                  <span className="rounded-md bg-white border border-stone-200 px-2 py-0.5 text-[11px] font-mono text-sage-700">
                    {entry.commit}
                  </span>
                )}
              </div>
              <ul className="space-y-2">
                {entry.items.map((item) => (
                  <li key={item.text} className="flex items-start gap-2.5 text-xs text-sage-900/90 leading-relaxed">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold shrink-0 mt-0.5 ${CHANGE_BADGE_STYLE[item.type]}`}
                    >
                      {item.type}
                    </span>
                    <span>{item.text}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      ) : (
        <>
          {/* Quick-Jump Pills */}
      {!query.trim() && (
        <div className="no-print flex flex-wrap gap-2">
          {GUIDE_SECTIONS.map((sec) => {
            const Icon = sec.icon;
            const isSelected = activeSectionId === sec.id;
            return (
              <button
                key={sec.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => jumpToSection(sec.id)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold border transition-colors cursor-pointer ${
                  isSelected
                    ? isEditorial
                      ? "bg-[#6D28D9] text-white border-[#6D28D9]"
                      : "bg-[#5D1694] text-white border-[#5D1694]"
                    : isEditorial
                    ? "bg-white text-[#374151] border-[#EAECEF] hover:border-[#7C3AED]/40 hover:bg-[#F5F3FF] hover:text-[#5D1694]"
                    : "bg-white text-sage-800 border-stone-200 hover:border-[#7C3AED]/40 hover:bg-[#F5F3FF]"
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                {sec.shortLabel}
              </button>
            );
          })}
        </div>
      )}

      {/* Search Match Summary */}
      {query.trim() && filteredSections.length > 0 && (
        <div className="no-print flex items-center justify-between gap-2 rounded-xl bg-white border border-stone-200 px-3.5 py-2 text-xs text-sage-700">
          <span>
            Showing <strong>{filteredSections.length}</strong> of <strong>{GUIDE_SECTIONS.length}</strong>{" "}
            topics matching &ldquo;<strong>{query.trim()}</strong>&rdquo;
          </span>
          <button
            type="button"
            onClick={() => setQuery("")}
            className="font-semibold text-[#5D1694] hover:underline cursor-pointer"
          >
            Clear
          </button>
        </div>
      )}

      {/* Sections */}
      {filteredSections.length === 0 ? (
        <div className="rounded-2xl bg-white border border-stone-200 p-8 text-center space-y-2">
          <p className="text-sm font-semibold text-sage-900">
            No help topics matched &ldquo;{query}&rdquo;
          </p>
          <button
            type="button"
            onClick={() => setQuery("")}
            className="text-xs font-semibold text-[#5D1694] underline cursor-pointer"
          >
            Clear search
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredSections.map((sec) => {
            const Icon = sec.icon;
            const isSelected = activeSectionId === sec.id;
            return (
              <section
                key={sec.id}
                id={`guide-sec-${sec.id}`}
                className={`rounded-2xl border p-5 sm:p-6 space-y-4 scroll-mt-20 transition-colors ${
                  isSelected
                    ? "bg-white border-[#7C3AED] ring-1 ring-[#7C3AED]/20"
                    : "bg-white border-stone-200"
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          isSelected
                            ? "bg-[#6D28D9] text-white"
                            : "bg-sage-100 text-sage-800"
                        }`}
                      >
                        <Icon className="h-3 w-3" />
                        {sec.badge}
                      </span>
                    </div>
                    <h2 className="text-lg font-semibold text-sage-900">
                      {highlightMatches(sec.title, query)}
                    </h2>
                    <p className="text-sm text-sage-700/90 leading-relaxed">
                      {highlightMatches(sec.summary, query)}
                    </p>
                  </div>

                  {sec.navTarget && sec.navLabel && (
                    <button
                      type="button"
                      onClick={() => onNavigate(sec.navTarget!)}
                      className="no-print inline-flex items-center gap-1.5 rounded-xl border border-[#5D1694]/25 bg-white px-3.5 py-2 text-xs font-semibold text-[#5D1694] hover:bg-[#5D1694] hover:text-white transition-colors shrink-0 cursor-pointer"
                    >
                      {sec.navLabel}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                {/* Highlighted Companion Actions */}
                {sec.id === "quick-camera" && (
                  <div className="no-print rounded-xl bg-white border border-[#5D1694]/20 p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-[#481278] flex items-center gap-1">
                        <Lock className="h-3 w-3" />
                        Phone Companion Link
                      </p>
                      <p className="text-xs font-mono text-sage-900 truncate mt-0.5">
                        {CAPTURE_URL}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleCopyLink()}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs font-semibold text-sage-900 hover:bg-stone-100 cursor-pointer"
                      >
                        {copied ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                            Copied!
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            Copy Phone Link
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={onLaunchCamera}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#EDD015] px-3.5 py-2 text-xs font-semibold text-[#26133B] hover:bg-[#EBD859] cursor-pointer"
                      >
                        <Camera className="h-3.5 w-3.5" />
                        Launch Quick Camera Mode
                      </button>
                    </div>
                  </div>
                )}

                {/* Steps */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {sec.steps.map((step) => (
                    <div
                      key={step.heading}
                      className="rounded-xl bg-white border border-stone-200/80 p-3.5 space-y-1"
                    >
                      <p className="text-xs font-semibold text-[#481278]">
                        {highlightMatches(step.heading, query)}
                      </p>
                      <p className="text-xs text-sage-900/85 leading-relaxed">
                        {highlightMatches(step.detail, query)}
                      </p>
                    </div>
                  ))}
                </div>

                {sec.tip && (
                  <div className={`rounded-xl px-4 py-2.5 text-xs ${isEditorial ? "editorial-band-gold border border-[#EAECEF] text-[#92400E]" : "bg-[#FDF7CC] border border-[#E0C304]/50 text-[#481278]"}`}>
                    <strong>Lead Tip:</strong> {highlightMatches(sec.tip, query)}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
        </>
      )}

      {/* Footer note */}
      <footer className="text-center text-xs text-sage-700/75 pb-2">
        Living handbook synced on every push at <span className="font-mono">docs/LEAD_GUIDE.md</span> &amp; <span className="font-mono">docs/CHANGELOG.md</span>.
      </footer>
    </div>
  );
}
