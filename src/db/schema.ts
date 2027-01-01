import {
  integer,
  primaryKey,
  sqliteTable,
  text,
} from "drizzle-orm/sqlite-core";

/**
 * Starter Phase 1 Unified Schema (SQLite / Cloudflare D1 via Drizzle)
 *
 * Ready to refine once sample Cordelia & MRX CSV exports are placed in `imports/`.
 */

export const OBSERVATION_DOMAINS = [
  "Social-Emotional",
  "Work Habits",
  "Independence",
  "Peer Interactions",
  "Behavior",
  "Concentration",
  "Grace & Courtesy",
  "Motor Skills",
  "Overall Development",
] as const;

export type ObservationDomain = (typeof OBSERVATION_DOMAINS)[number];

export const LESSON_STATUSES = [
  "PLANNED",
  "PRESENTED",
  "PRACTICED",
  "MASTERED",
  "REVIEW",
] as const;

export type LessonStatus = (typeof LESSON_STATUSES)[number];

export const OBSERVATION_VISIBILITIES = [
  "INTERNAL",
  "DRAFT_PARENTS",
  "PUBLISHED",
] as const;

export type ObservationVisibility = (typeof OBSERVATION_VISIBILITIES)[number];

export const USER_ROLES = ["ADMIN", "GUIDE", "PARENT"] as const;

export type UserRole = (typeof USER_ROLES)[number];

// ---------------------------------------------------------------------------
// School Structure: Programs & Classrooms
// ---------------------------------------------------------------------------

export const programs = sqliteTable("programs", {
  id: text("id").primaryKey(),
  name: text("name").notNull(), // e.g. "Infant / Toddler", "Primary", "Lower Elementary"
  ageRange: text("age_range").notNull(), // e.g. "0-3", "3-6", "6-9", "9-12", "All"
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: text("created_at").notNull(),
});

export const classrooms = sqliteTable("classrooms", {
  id: text("id").primaryKey(),
  programId: text("program_id")
    .notNull()
    .references(() => programs.id, { onDelete: "restrict" }),
  name: text("name").notNull(),
  /** AMI | NAMC | HYBRID */
  curriculumFramework: text("curriculum_framework").notNull().default("AMI"),
  capacity: integer("capacity"),
  ratioTarget: integer("ratio_target"),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  createdAt: text("created_at").notNull(),
});

// ---------------------------------------------------------------------------
// SIS: Households & Students (Cordelia-inspired)
// ---------------------------------------------------------------------------

export const households = sqliteTable("households", {
  id: text("id").primaryKey(),
  familyName: text("family_name").notNull(),
  primaryGuardianName: text("primary_guardian_name"),
  primaryEmail: text("primary_email"),
  primaryPhone: text("primary_phone"),
  secondaryGuardianName: text("secondary_guardian_name"),
  secondaryEmail: text("secondary_email"),
  secondaryPhone: text("secondary_phone"),
  addressJson: text("address_json"),
  externalCordeliaId: text("external_cordelia_id"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const students = sqliteTable("students", {
  id: text("id").primaryKey(),
  householdId: text("household_id")
    .notNull()
    .references(() => households.id, { onDelete: "restrict" }),
  classroomId: text("classroom_id").references(() => classrooms.id, {
    onDelete: "set null",
  }),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  preferredName: text("preferred_name"),
  dateOfBirth: text("date_of_birth"),
  gender: text("gender"),
  enrollmentStatus: text("enrollment_status").notNull().default("ACTIVE"),
  /** Prominent allergy / medical alert summary rendered on classroom views */
  allergyMedicalAlerts: text("allergy_medical_alerts"),
  /** Optional private R2 portrait photo media_assets.id */
  avatarMediaId: text("avatar_media_id"),
  /** Unlimited Cordelia-style custom school fields stored as JSON */
  customFieldsJson: text("custom_fields_json").notNull().default("{}"),
  externalCordeliaId: text("external_cordelia_id"),
  externalMrxId: text("external_mrx_id"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const studentEnrollments = sqliteTable("student_enrollments", {
  id: text("id").primaryKey(),
  studentId: text("student_id")
    .notNull()
    .references(() => students.id, { onDelete: "cascade" }),
  schoolYear: text("school_year").notNull(),
  classroomId: text("classroom_id").references(() => classrooms.id, {
    onDelete: "set null",
  }),
  programId: text("program_id").references(() => programs.id, {
    onDelete: "set null",
  }),
  startDate: text("start_date"),
  endDate: text("end_date"),
  /** ACTIVE | COMPLETED | PROMOTED | WITHDRAWN */
  status: text("status").notNull().default("ACTIVE"),
  notes: text("notes"),
  createdAt: text("created_at").notNull(),
});

// ---------------------------------------------------------------------------
// 3-Layer Montessori Curriculum Engine (AMI + NAMC + Forbes Shared Library)
// ---------------------------------------------------------------------------

export const curriculumItems = sqliteTable("curriculum_items", {
  id: text("id").primaryKey(),
  programId: text("program_id").references(() => programs.id, {
    onDelete: "set null",
  }),
  /** Self-referencing hierarchy: Area -> Album/Sequence -> Lesson/Material */
  parentId: text("parent_id"),
  /** STANDARD_AMI | STANDARD_NAMC | FORBES_SHARED | CUSTOM_STUDENT */
  layer: text("layer").notNull().default("STANDARD_AMI"),
  area: text("area").notNull(), // e.g. Practical Life, Sensorial, Math, Language, Culture
  album: text("album"),
  title: text("title").notNull(),
  description: text("description"),
  /** Parent-friendly explanation shown in the Individual Progress Portal */
  parentFriendlySummary: text("parent_friendly_summary"),
  /** Only set when layer === 'CUSTOM_STUDENT' */
  ownerStudentId: text("owner_student_id").references(() => students.id, {
    onDelete: "cascade",
  }),
  /** Staff user ID who created this supplemental lesson (null = master school album) */
  createdBy: text("created_by"),
  sortOrder: integer("sort_order").notNull().default(0),
  externalSourceId: text("external_source_id"),
  createdAt: text("created_at").notNull(),
});

// ---------------------------------------------------------------------------
// TEKS Standards Alignment (Texas Essential Knowledge and Skills)
// ---------------------------------------------------------------------------

export const teksStandards = sqliteTable("teks_standards", {
  id: text("id").primaryKey(),
  code: text("code").notNull().unique(), // e.g. "PK4.V.A.1" or "1.2(B)"
  gradeBand: text("grade_band").notNull(), // Pre-K, K, 1-3, 4-6
  subject: text("subject").notNull(), // ELAR, Math, Science, Social Studies
  strand: text("strand"),
  description: text("description").notNull(),
  createdAt: text("created_at").notNull(),
});

export const lessonTeksLinks = sqliteTable(
  "lesson_teks_links",
  {
    curriculumItemId: text("curriculum_item_id")
      .notNull()
      .references(() => curriculumItems.id, { onDelete: "cascade" }),
    teksStandardId: text("teks_standard_id")
      .notNull()
      .references(() => teksStandards.id, { onDelete: "cascade" }),
    alignmentNotes: text("alignment_notes"),
  },
  (table) => [primaryKey({ columns: [table.curriculumItemId, table.teksStandardId] })]
);

// ---------------------------------------------------------------------------
// Student Lesson Progress (supports Student-First & Group Lesson workflows)
// ---------------------------------------------------------------------------

export const studentLessonProgress = sqliteTable(
  "student_lesson_progress",
  {
    studentId: text("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    curriculumItemId: text("curriculum_item_id")
      .notNull()
      .references(() => curriculumItems.id, { onDelete: "cascade" }),
    /** PLANNED | PRESENTED | PRACTICED | MASTERED | REVIEW */
    status: text("status").notNull().default("PLANNED"),
    lastPresentedAt: text("last_presented_at"),
    masteredAt: text("mastered_at"),
    guideNotes: text("guide_notes"),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [primaryKey({ columns: [table.studentId, table.curriculumItemId] })]
);

// ---------------------------------------------------------------------------
// Decoupled, Multi-Space Observations (Lesson is Optional)
// ---------------------------------------------------------------------------

export const observations = sqliteTable("observations", {
  id: text("id").primaryKey(),
  classroomId: text("classroom_id").references(() => classrooms.id, {
    onDelete: "set null",
  }),
  /** Optional link to a specific Montessori lesson */
  curriculumItemId: text("curriculum_item_id").references(
    () => curriculumItems.id,
    { onDelete: "set null" }
  ),
  authorId: text("author_id").notNull(),
  body: text("body").notNull(),
  /** JSON array of developmental topic tags: ["social_emotional", "independence", ...] */
  domainsJson: text("domains_json").notNull().default("[]"),
  /** Optional AMI observation codes, timing, follow-up & reflections JSON */
  amiCodesJson: text("ami_codes_json"),
  /** INTERNAL | DRAFT_PARENTS | PUBLISHED */
  visibility: text("visibility").notNull().default("INTERNAL"),
  observedAt: text("observed_at").notNull(),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const observationStudents = sqliteTable(
  "observation_students",
  {
    observationId: text("observation_id")
      .notNull()
      .references(() => observations.id, { onDelete: "cascade" }),
    studentId: text("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
  },
  (table) => [primaryKey({ columns: [table.observationId, table.studentId] })]
);

// ---------------------------------------------------------------------------
// Private Media Assets (Cloudflare R2)
// ---------------------------------------------------------------------------

export const mediaAssets = sqliteTable("media_assets", {
  id: text("id").primaryKey(),
  observationId: text("observation_id").references(() => observations.id, {
    onDelete: "set null",
  }),
  /** Object key inside the private `MEDIA` R2 bucket (served via signed URLs) */
  r2Key: text("r2_key").notNull().unique(),
  /** PHOTO | VIDEO */
  mediaType: text("media_type").notNull(),
  mimeType: text("mime_type").notNull(),
  sizeBytes: integer("size_bytes"),
  caption: text("caption"),
  uploadedBy: text("uploaded_by").notNull(),
  createdAt: text("created_at").notNull(),
});

// ---------------------------------------------------------------------------
// Authentication & Role-Based Access Control (Admin / Guide / Parent)
// ---------------------------------------------------------------------------

export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  email: text("email").notNull().unique(),
  fullName: text("full_name").notNull(),
  /** ADMIN | GUIDE | PARENT */
  role: text("role").notNull().default("GUIDE"),
  /** Scopes PARENT accounts strictly to one household */
  householdId: text("household_id").references(() => households.id, {
    onDelete: "set null",
  }),
  /** Optional home classroom defaulted on login for GUIDE/ADMIN accounts */
  defaultClassroomId: text("default_classroom_id").references(() => classrooms.id, {
    onDelete: "set null",
  }),
  passwordHash: text("password_hash").notNull(),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const sessions = sqliteTable("sessions", {
  /** SHA-256 hex hash of the opaque cookie token */
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expiresAt: text("expires_at").notNull(),
  createdAt: text("created_at").notNull(),
});

export const authTokens = sqliteTable("auth_tokens", {
  /** SHA-256 hex hash of the single-use opaque invite or reset token */
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  /** INVITE | PASSWORD_RESET */
  purpose: text("purpose").notNull().default("INVITE"),
  expiresAt: text("expires_at").notNull(),
  usedAt: text("used_at"),
  createdAt: text("created_at").notNull(),
});

// ---------------------------------------------------------------------------
// Daily Guide Dashboard: Non-Negotiables, To-Dos, Attendance & Care Logs
// ---------------------------------------------------------------------------

export const dailyNonNegotiables = sqliteTable("daily_non_negotiables", {
  id: text("id").primaryKey(),
  /** NULL means school-wide non-negotiable across all classrooms */
  classroomId: text("classroom_id").references(() => classrooms.id, {
    onDelete: "cascade",
  }),
  title: text("title").notNull(),
  category: text("category").notNull().default("Operations"),
  sortOrder: integer("sort_order").notNull().default(0),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  createdAt: text("created_at").notNull(),
});

export const dailyNonNegotiableLogs = sqliteTable(
  "daily_non_negotiable_logs",
  {
    itemId: text("item_id")
      .notNull()
      .references(() => dailyNonNegotiables.id, { onDelete: "cascade" }),
    /** YYYY-MM-DD */
    date: text("date").notNull(),
    completedBy: text("completed_by").notNull(),
    completedByName: text("completed_by_name").notNull(),
    completedAt: text("completed_at").notNull(),
  },
  (table) => [primaryKey({ columns: [table.itemId, table.date] })]
);

export const guideTodos = sqliteTable("guide_todos", {
  id: text("id").primaryKey(),
  classroomId: text("classroom_id").references(() => classrooms.id, {
    onDelete: "cascade",
  }),
  title: text("title").notNull(),
  dueDate: text("due_date"),
  completed: integer("completed", { mode: "boolean" }).notNull().default(false),
  createdBy: text("created_by").notNull(),
  createdAt: text("created_at").notNull(),
  completedAt: text("completed_at"),
});

export const attendanceLogs = sqliteTable(
  "attendance_logs",
  {
    studentId: text("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    /** YYYY-MM-DD */
    date: text("date").notNull(),
    /** PRESENT | ABSENT | EXTENDED_DAY | LATE */
    status: text("status").notNull(),
    checkedInAt: text("checked_in_at"),
    checkedOutAt: text("checked_out_at"),
    notes: text("notes"),
    updatedBy: text("updated_by").notNull(),
  },
  (table) => [primaryKey({ columns: [table.studentId, table.date] })]
);

export const careLogs = sqliteTable("care_logs", {
  id: text("id").primaryKey(),
  studentId: text("student_id")
    .notNull()
    .references(() => students.id, { onDelete: "cascade" }),
  /** YYYY-MM-DD */
  date: text("date").notNull(),
  /** MEAL | NAP | DIAPER | SUPPLIES_NEEDED | MOOD */
  category: text("category").notNull(),
  summary: text("summary").notNull(),
  loggedBy: text("logged_by").notNull(),
  loggedAt: text("logged_at").notNull(),
});

// ---------------------------------------------------------------------------
// Community & Comms: Messaging, Newsletters & Parent Signups
// ---------------------------------------------------------------------------

export const messages = sqliteTable("messages", {
  id: text("id").primaryKey(),
  householdId: text("household_id")
    .notNull()
    .references(() => households.id, { onDelete: "cascade" }),
  senderUserId: text("sender_user_id").notNull(),
  senderName: text("sender_name").notNull(),
  senderRole: text("sender_role").notNull(),
  body: text("body").notNull(),
  createdAt: text("created_at").notNull(),
});

export const messageReads = sqliteTable(
  "message_reads",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    householdId: text("household_id")
      .notNull()
      .references(() => households.id, { onDelete: "cascade" }),
    lastReadAt: text("last_read_at").notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.householdId] })]
);

export const newsletters = sqliteTable("newsletters", {
  id: text("id").primaryKey(),
  /** NULL means whole school */
  classroomId: text("classroom_id").references(() => classrooms.id, {
    onDelete: "set null",
  }),
  title: text("title").notNull(),
  monthLabel: text("month_label").notNull(),
  body: text("body").notNull(),
  /** forbes_classic | montessori_spotlight | celebration_gold */
  templateKey: text("template_key").notNull().default("forbes_classic"),
  /** Optional uploaded banner image stored in private R2 */
  bannerMediaId: text("banner_media_id"),
  /** Structured newsletter blocks JSON */
  blocksJson: text("blocks_json"),
  /** DRAFT | PUBLISHED */
  status: text("status").notNull().default("DRAFT"),
  authorId: text("author_id").notNull(),
  publishedAt: text("published_at"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const signupEvents = sqliteTable("signup_events", {
  id: text("id").primaryKey(),
  /** NULL means whole school */
  classroomId: text("classroom_id").references(() => classrooms.id, {
    onDelete: "set null",
  }),
  title: text("title").notNull(),
  /** CONFERENCE | VOLUNTEER | EVENT | SUPPLIES */
  category: text("category").notNull().default("CONFERENCE"),
  description: text("description"),
  eventDate: text("event_date"),
  createdBy: text("created_by").notNull(),
  createdAt: text("created_at").notNull(),
});

export const signupSlots = sqliteTable("signup_slots", {
  id: text("id").primaryKey(),
  eventId: text("event_id")
    .notNull()
    .references(() => signupEvents.id, { onDelete: "cascade" }),
  label: text("label").notNull(),
  capacity: integer("capacity").notNull().default(1),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const signupClaims = sqliteTable("signup_claims", {
  id: text("id").primaryKey(),
  slotId: text("slot_id")
    .notNull()
    .references(() => signupSlots.id, { onDelete: "cascade" }),
  householdId: text("household_id")
    .notNull()
    .references(() => households.id, { onDelete: "cascade" }),
  claimedByUserId: text("claimed_by_user_id").notNull(),
  claimedByName: text("claimed_by_name").notNull(),
  notes: text("notes"),
  createdAt: text("created_at").notNull(),
});

// ---------------------------------------------------------------------------
// Medication Schedules & Daily Administration Audit Log (Staff Only)
// ---------------------------------------------------------------------------

export const MEDICATION_LOG_STATUSES = [
  "GIVEN",
  "SKIPPED",
  "REFUSED",
  "ABSENT",
] as const;

export type MedicationLogStatus = (typeof MEDICATION_LOG_STATUSES)[number];

export const studentMedications = sqliteTable("student_medications", {
  id: text("id").primaryKey(),
  studentId: text("student_id")
    .notNull()
    .references(() => students.id, { onDelete: "cascade" }),
  medicationName: text("medication_name").notNull(),
  dosage: text("dosage").notNull(),
  /** 24-hour local classroom time "HH:MM", e.g. "13:30" */
  scheduledTime: text("scheduled_time").notNull(),
  /** Comma-separated weekday codes, e.g. "MON,TUE,WED,THU,FRI" */
  daysOfWeek: text("days_of_week").notNull().default("MON,TUE,WED,THU,FRI"),
  instructions: text("instructions"),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  createdBy: text("created_by").notNull(),
  createdAt: text("created_at").notNull(),
});

export const medicationLogs = sqliteTable(
  "medication_logs",
  {
    medicationId: text("medication_id")
      .notNull()
      .references(() => studentMedications.id, { onDelete: "cascade" }),
    /** YYYY-MM-DD */
    date: text("date").notNull(),
    /** GIVEN | SKIPPED | REFUSED | ABSENT */
    status: text("status").notNull(),
    administeredBy: text("administered_by").notNull(),
    administeredByName: text("administered_by_name").notNull(),
    administeredAt: text("administered_at").notNull(),
    notes: text("notes"),
  },
  (table) => [primaryKey({ columns: [table.medicationId, table.date] })]
);

// ---------------------------------------------------------------------------
// Daily Staff Sign-In & Usage Log (Admin Only)
// ---------------------------------------------------------------------------

export const staffLoginLogs = sqliteTable("staff_login_logs", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  userName: text("user_name").notNull(),
  userRole: text("user_role").notNull(),
  classroomId: text("classroom_id"),
  /** YYYY-MM-DD in America/Chicago */
  loginDate: text("login_date").notNull(),
  loggedInAt: text("logged_in_at").notNull(),
});

// ---------------------------------------------------------------------------
// In-App Lead & Staff Feedback Tracker (Staff Only)
// ---------------------------------------------------------------------------

export const FEEDBACK_CATEGORIES = [
  "BUG",
  "IDEA",
  "NICE_TO_HAVE",
  "QUESTION",
] as const;

export type FeedbackCategory = (typeof FEEDBACK_CATEGORIES)[number];

export const FEEDBACK_STATUSES = ["OPEN", "IN_REVIEW", "DONE"] as const;

export type FeedbackStatus = (typeof FEEDBACK_STATUSES)[number];

export const appFeedback = sqliteTable("app_feedback", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  userName: text("user_name").notNull(),
  userRole: text("user_role").notNull(),
  classroomId: text("classroom_id"),
  pageContext: text("page_context").notNull().default("General"),
  /** BUG | IDEA | NICE_TO_HAVE | QUESTION */
  category: text("category").notNull().default("IDEA"),
  title: text("title").notNull(),
  details: text("details").notNull(),
  /** OPEN | IN_REVIEW | DONE */
  status: text("status").notNull().default("OPEN"),
  adminNotes: text("admin_notes"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

// ---------------------------------------------------------------------------
// AMI Montessori Toolkit (OC 3, OC 4, OM 1, OM 2, PP 1, PP 4.2, OE 3)
// ---------------------------------------------------------------------------

export const amiRubricItems = sqliteTable("ami_rubric_items", {
  id: text("id").primaryKey(),
  domain: text("domain").notNull(),
  subdomain: text("subdomain").notNull(),
  description: text("description").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const studentRubricScores = sqliteTable(
  "student_rubric_scores",
  {
    studentId: text("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    itemId: text("item_id")
      .notNull()
      .references(() => amiRubricItems.id, { onDelete: "cascade" }),
    /** NOT_YET | DEVELOPING | ABLE */
    status: text("status").notNull().default("NOT_YET"),
    notes: text("notes"),
    updatedBy: text("updated_by"),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [primaryKey({ columns: [table.studentId, table.itemId] })]
);

export const workCurveEntries = sqliteTable("work_curve_entries", {
  id: text("id").primaryKey(),
  studentId: text("student_id")
    .notNull()
    .references(() => students.id, { onDelete: "cascade" }),
  classroomId: text("classroom_id").references(() => classrooms.id, {
    onDelete: "set null",
  }),
  date: text("date").notNull(),
  interval15m: text("interval_15m").notNull(),
  choice: text("choice"),
  activityType: text("activity_type"),
  workLevel: text("work_level").notNull(),
  completion: text("completion"),
  presentation: text("presentation"),
  activityLabel: text("activity_label"),
  notes: text("notes"),
  recordedBy: text("recorded_by"),
  createdAt: text("created_at").notNull(),
});

export const wholeClassActivityLogs = sqliteTable("whole_class_activity_logs", {
  id: text("id").primaryKey(),
  classroomId: text("classroom_id").references(() => classrooms.id, {
    onDelete: "set null",
  }),
  date: text("date").notNull(),
  period: text("period").notNull().default("Morning Work Cycle"),
  timeSlot15m: text("time_slot_15m").notNull(),
  areaCode: text("area_code").notNull(),
  studentCount: integer("student_count").notNull().default(0),
  reflection: text("reflection"),
  recordedBy: text("recorded_by"),
  createdAt: text("created_at").notNull(),
});

export const materialUsageTallies = sqliteTable("material_usage_tallies", {
  id: text("id").primaryKey(),
  classroomId: text("classroom_id").references(() => classrooms.id, {
    onDelete: "set null",
  }),
  date: text("date").notNull(),
  areaCode: text("area_code").notNull(),
  activity: text("activity").notNull(),
  tally: integer("tally").notNull().default(1),
  updatedBy: text("updated_by"),
  updatedAt: text("updated_at").notNull(),
});

export const weeklyPresentationPlans = sqliteTable("weekly_presentation_plans", {
  id: text("id").primaryKey(),
  classroomId: text("classroom_id").references(() => classrooms.id, {
    onDelete: "set null",
  }),
  weekStart: text("week_start").notNull(),
  studentId: text("student_id")
    .notNull()
    .references(() => students.id, { onDelete: "cascade" }),
  guideName: text("guide_name"),
  epl: text("epl"),
  sensorial: text("sensorial"),
  language: text("language"),
  math: text("math"),
  artCulture: text("art_culture"),
  prepNotes: text("prep_notes"),
  updatedBy: text("updated_by"),
  updatedAt: text("updated_at").notNull(),
});

export const monthlyCurriculumPlans = sqliteTable("monthly_curriculum_plans", {
  id: text("id").primaryKey(),
  classroomId: text("classroom_id").references(() => classrooms.id, {
    onDelete: "set null",
  }),
  monthKey: text("month_key").notNull(),
  areaCode: text("area_code").notNull(),
  topic: text("topic").notNull(),
  prepNotes: text("prep_notes"),
  communityNotes: text("community_notes"),
  familyEngagement: text("family_engagement"),
  updatedBy: text("updated_by"),
  updatedAt: text("updated_at").notNull(),
});

export const classroomRoutines = sqliteTable("classroom_routines", {
  id: text("id").primaryKey(),
  classroomId: text("classroom_id").references(() => classrooms.id, {
    onDelete: "set null",
  }),
  phase: text("phase").notNull(),
  protocolQuestion: text("protocol_question").notNull(),
  currentStandard: text("current_standard"),
  sortOrder: integer("sort_order").notNull().default(0),
  updatedBy: text("updated_by"),
  updatedAt: text("updated_at").notNull(),
});

export const curriculumReviewFlags = sqliteTable("curriculum_review_flags", {
  curriculumItemId: text("curriculum_item_id")
    .primaryKey()
    .references(() => curriculumItems.id, { onDelete: "cascade" }),
  /** CONFIRMED | MOVE_SUGGESTED | FLAG_EDIT */
  status: text("status").notNull().default("CONFIRMED"),
  suggestedProgramId: text("suggested_program_id"),
  note: text("note"),
  reviewedBy: text("reviewed_by"),
  reviewedByName: text("reviewed_by_name"),
  updatedAt: text("updated_at").notNull(),
});
