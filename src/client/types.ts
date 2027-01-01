export type LessonStatus = "PLANNED" | "PRESENTED" | "PRACTICED" | "MASTERED" | "REVIEW";
export type ObservationVisibility = "INTERNAL" | "DRAFT_PARENTS" | "PUBLISHED";
export type UserRole = "ADMIN" | "GUIDE" | "PARENT";

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  householdId: string | null;
  defaultClassroomId: string | null;
}

export interface AuthMeResponse {
  needsSetup: boolean;
  initialAdminEmail: string;
  user: AuthUser | null;
}

export interface ManagedUser extends AuthUser {
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface HouseholdSummary {
  id: string;
  familyName: string;
  primaryGuardianName?: string | null;
  primaryEmail: string | null;
  primaryPhone?: string | null;
  secondaryGuardianName?: string | null;
  secondaryEmail?: string | null;
  secondaryPhone?: string | null;
}

export interface Program {
  id: string;
  name: string;
  ageRange: string;
  sortOrder: number;
}

export interface Classroom {
  id: string;
  programId: string;
  name: string;
  curriculumFramework: string;
  capacity: number | null;
  ratioTarget: number | null;
  active: boolean;
}

export interface BootstrapResponse {
  programs: Program[];
  classrooms: Classroom[];
  domains: string[];
  stats: {
    students: number;
    allergyAlerts: number;
    observations: number;
    curriculumItems: number;
    teksStandards: number;
  };
}

export interface TeksBadge {
  id: string;
  code: string;
  subject: string;
  gradeBand: string;
  description: string;
  alignmentNotes?: string | null;
}

export interface ProgressCounts {
  planned: number;
  presented: number;
  practiced: number;
  mastered: number;
  review: number;
}

export interface StudentSummary {
  id: string;
  householdId: string;
  householdName: string;
  primaryGuardianName?: string | null;
  primaryEmail: string | null;
  primaryPhone: string | null;
  secondaryGuardianName?: string | null;
  secondaryEmail?: string | null;
  secondaryPhone?: string | null;
  classroomId: string | null;
  classroomName: string;
  curriculumFramework: string;
  programId: string | null;
  programName: string;
  firstName: string;
  lastName: string;
  preferredName: string;
  dateOfBirth: string | null;
  gender?: string | null;
  enrollmentStatus: string;
  allergyMedicalAlerts: string | null;
  avatarMediaId?: string | null;
  avatarUrl?: string | null;
  customFields: Record<string, string>;
  externalCordeliaId: string | null;
  externalMrxId: string | null;
  progressCounts: ProgressCounts;
}

export interface StudentEnrollmentItem {
  id: string;
  studentId: string;
  schoolYear: string;
  classroomId: string | null;
  classroomName: string;
  programId: string | null;
  programName: string;
  startDate: string | null;
  endDate: string | null;
  status: string;
  notes: string | null;
  createdAt: string;
}

export interface StudentProgressItem {
  curriculumItemId: string;
  status: LessonStatus;
  lastPresentedAt: string | null;
  masteredAt: string | null;
  guideNotes: string | null;
  updatedAt: string;
  lesson: {
    id: string;
    title: string;
    area: string;
    album: string | null;
    layer: string;
    description: string | null;
    parentFriendlySummary: string | null;
    teks: TeksBadge[];
  };
}

export interface AvailableLesson {
  id: string;
  title: string;
  area: string;
  album: string | null;
  layer: string;
  programId: string | null;
  parentFriendlySummary: string | null;
  teks: TeksBadge[];
}

export interface TeksCoverageItem {
  id: string;
  code: string;
  subject: string;
  gradeBand: string;
  strand: string | null;
  description: string;
  status: "MASTERED" | "IN_PROGRESS" | "PLANNED";
  lessons: Array<{ title: string; status: string }>;
}

export interface MediaAssetItem {
  id: string;
  mediaType: "PHOTO" | "VIDEO";
  mimeType: string;
  caption: string | null;
  url: string;
}

export interface AmiObservationCodes {
  choice?: string | null;
  type?: string | null;
  work?: string | null;
  completion?: string | null;
  presentation?: string | null;
  startTime?: string | null;
  endTime?: string | null;
  followUp?: string | null;
  reflections?: string | null;
}

export interface ObservationItem {
  id: string;
  classroomId: string | null;
  classroomName?: string;
  body: string;
  domains: string[];
  amiCodes?: AmiObservationCodes | null;
  visibility: ObservationVisibility;
  observedAt: string;
  authorId: string;
  students?: Array<{ id: string; firstName: string; lastName: string; preferredName: string }>;
  lesson: {
    id: string;
    title: string;
    area: string;
    parentFriendlySummary?: string | null;
  } | null;
  media?: MediaAssetItem[];
}

export interface StudentDetailResponse {
  student: Omit<StudentSummary, "progressCounts">;
  siblings: Array<{ id: string; firstName: string; lastName: string }>;
  progress: StudentProgressItem[];
  availableLessons: AvailableLesson[];
  teksCoverage: TeksCoverageItem[];
  observations: ObservationItem[];
}

export interface CurriculumItem {
  id: string;
  programId: string | null;
  programName?: string;
  layer: string;
  area: string;
  album: string | null;
  title: string;
  description: string | null;
  parentFriendlySummary: string | null;
  ownerStudentId: string | null;
  createdBy?: string | null;
  teks: TeksBadge[];
}

export interface CurriculumResponse {
  items: CurriculumItem[];
  areas: string[];
  teksStandards: Array<{
    id: string;
    code: string;
    gradeBand: string;
    subject: string;
    strand: string | null;
    description: string;
  }>;
}

export interface LessonRosterEntry {
  studentId: string;
  firstName: string;
  lastName: string;
  preferredName: string;
  classroomId: string | null;
  classroomName: string;
  status: LessonStatus | "NOT_STARTED";
  lastPresentedAt: string | null;
  masteredAt: string | null;
  guideNotes: string | null;
}

export interface CurriculumDetailResponse {
  item: CurriculumItem;
  teks: TeksBadge[];
  allTeks: Array<{
    id: string;
    code: string;
    gradeBand: string;
    subject: string;
    strand: string | null;
    description: string;
  }>;
  roster: LessonRosterEntry[];
}

// Phase 2 Types: Daily Guide Dashboard, Attendance, Care Logs, Comms & Signups

export interface NonNegotiableItem {
  id: string;
  classroomId: string | null;
  title: string;
  category: string;
  completed: boolean;
  completedByName: string | null;
  completedAt: string | null;
}

export interface GuideTodoItem {
  id: string;
  classroomId: string | null;
  title: string;
  dueDate: string | null;
  completed: boolean;
  createdBy: string;
  createdAt: string;
  completedAt: string | null;
}

export interface PlannedLessonItem {
  studentId: string;
  studentName: string;
  curriculumItemId: string;
  lessonTitle: string;
  area: string;
  guideNotes: string | null;
}

export interface AttendanceEntry {
  studentId: string;
  status: string | null;
  checkedInAt: string | null;
  notes: string | null;
}

export interface CareLogItem {
  id: string;
  studentId: string;
  studentName?: string;
  date: string;
  category: string;
  summary: string;
  loggedBy: string;
  loggedAt: string;
}

export interface DailyDashboardResponse {
  date: string;
  nonNegotiables: NonNegotiableItem[];
  todos: GuideTodoItem[];
  plannedLessons: PlannedLessonItem[];
  attendance: AttendanceEntry[];
  careLogs: CareLogItem[];
  nudges: {
    staleObservationStudents: Array<{
      id: string;
      firstName: string;
      lastName: string;
      daysSinceLast: number | null;
    }>;
    draftObservationCount: number;
  };
}

export interface MessageItem {
  id: string;
  householdId: string;
  senderUserId: string;
  senderName: string;
  senderRole: string;
  body: string;
  createdAt: string;
}

export interface MessageThreadSummary {
  householdId: string;
  familyName: string;
  primaryEmail: string | null;
  messageCount: number;
  unreadCount?: number;
  lastMessage: { body: string; createdAt: string; senderName: string } | null;
}

export type NewsletterTemplateKey =
  | "forbes_classic"
  | "montessori_spotlight"
  | "celebration_gold"
  | "nature_garden"
  | "toddler_cozy"
  | "editorial_letter";

export interface NewsletterBlocks {
  subtitle?: string;
  welcome?: string;
  quote?: string;
  quoteAuthor?: string;
  highlights?: string[];
  dates?: Array<{ date: string; label: string }>;
  homeTip?: string;
  calloutTitle?: string;
  calloutBody?: string;
  footer?: string;
  galleryMediaIds?: string[];
  galleryUrls?: string[];
}

export interface NewsletterItem {
  id: string;
  classroomId: string | null;
  classroomName: string;
  title: string;
  monthLabel: string;
  body: string;
  templateKey?: NewsletterTemplateKey;
  bannerMediaId?: string | null;
  bannerUrl?: string | null;
  blocks?: NewsletterBlocks | null;
  status: "DRAFT" | "PUBLISHED";
  publishedAt: string | null;
  createdAt: string;
}

export interface SignupSlotItem {
  id: string;
  label: string;
  capacity: number;
  claimedCount: number;
  isFull: boolean;
  claimedByMe: boolean;
  claims: Array<{
    id: string;
    label: string;
    householdId?: string;
    notes?: string | null;
    mine: boolean;
  }>;
}

export interface SignupEventItem {
  id: string;
  classroomId: string | null;
  classroomName: string;
  title: string;
  category: string;
  description: string | null;
  eventDate: string | null;
  slots: SignupSlotItem[];
}

// Medication Schedules & Alarms (Staff Only)

export type MedicationLogStatus = "GIVEN" | "SKIPPED" | "REFUSED" | "ABSENT";

export interface MedicationLogEntry {
  medicationId: string;
  date: string;
  status: MedicationLogStatus;
  administeredBy: string;
  administeredByName: string;
  administeredAt: string;
  notes: string | null;
}

export interface MedicationScheduleItem {
  id: string;
  studentId: string;
  studentName: string;
  classroomId: string | null;
  classroomName?: string;
  medicationName: string;
  dosage: string;
  scheduledTime: string;
  daysOfWeek: string;
  instructions: string | null;
  active: boolean;
  createdBy: string;
  createdAt: string;
  log: MedicationLogEntry | null;
}

// Admin Only: Daily Staff Sign-In & Usage Activity

export interface SchoolActivityTotals {
  activeGuides: number;
  guidesSignedInToday: number;
  observationsToday: number;
  publishedObservationsToday: number;
  draftObservationsWaiting: number;
  mediaUploadedToday: number;
  lessonUpdatesToday: number;
  attendanceCheckedToday: number;
  totalStudents: number;
  careLogsToday: number;
  medicationsLoggedToday: number;
  medicationsScheduledToday: number;
  parentMessagesToday: number;
}

export interface LiveActivityEvent {
  id: string;
  type: "LOGIN" | "OBSERVATION" | "CHECKLIST" | "CARE_LOG" | "MEDICATION" | "MESSAGE";
  actorId: string;
  actorName: string;
  classroomName: string;
  summary: string;
  badge: string;
  timestamp: string;
}

export interface StaffActivitySummary {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  defaultClassroomId: string | null;
  defaultClassroomName: string;
  loggedInToday: boolean;
  firstLoginToday: string | null;
  lastLoginToday: string | null;
  loginCountToday: number;
  daysLoggedInLast7: number;
  observationsToday: number;
  publishedToday: number;
  draftsToday: number;
  mediaToday: number;
  nonNegotiablesToday: number;
  careLogsToday: number;
  medicationsLoggedToday: number;
  messagesToday: number;
  classroomStudentCount: number;
  classroomAttendanceCount: number;
  classroomLessonUpdatesToday: number;
}

export interface StaffActivityResponse {
  date: string;
  schoolTotals: SchoolActivityTotals;
  staff: StaffActivitySummary[];
  liveFeed: LiveActivityEvent[];
  recentLogins: Array<{
    id: string;
    userId: string;
    userName: string;
    userRole: UserRole;
    classroomName: string;
    loginDate: string;
    loggedInAt: string;
  }>;
}

// In-App Lead Feedback Tracker (Staff Only)

export type FeedbackCategory = "BUG" | "IDEA" | "NICE_TO_HAVE" | "QUESTION";
export type FeedbackStatus = "OPEN" | "IN_REVIEW" | "DONE";

export interface FeedbackItem {
  id: string;
  userId: string;
  userName: string;
  userRole: UserRole;
  classroomId: string | null;
  pageContext: string;
  category: FeedbackCategory;
  title: string;
  details: string;
  status: FeedbackStatus;
  adminNotes: string | null;
  createdAt: string;
  updatedAt: string;
}
