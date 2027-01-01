import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Archive,
  ArrowLeft,
  BookOpen,
  Cake,
  Camera,
  CheckCircle2,
  Download,
  FileText,
  GraduationCap,
  Heart,
  Lock,
  Pencil,
  PenSquare,
  Pill,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Send,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { formatTime12h, localIsoDate } from "./MedicationAlarmBanner.tsx";
import { StudentAmiPanel } from "./StudentAmiPanel.tsx";
import { NewBadge, useNewFeatureBadge } from "../newFeatures.ts";
import {
  getProfileTheme,
  getStudentBirthdayInfo,
  ordinalAge,
  PROFILE_THEME_LIST,
  type ProfileThemeKey,
} from "../studentTheme.ts";
import type {
  Classroom,
  HouseholdSummary,
  LessonStatus,
  MedicationScheduleItem,
  ObservationVisibility,
  StudentDetailResponse,
  StudentEnrollmentItem,
  StudentSummary,
} from "../types.ts";

interface StudentsViewProps {
  students: StudentSummary[];
  classrooms: Classroom[];
  isAdmin: boolean;
  selectedStudentId: string | null;
  obsRefreshTrigger: number;
  onSelectStudent: (id: string | null) => void;
  onDataChanged: () => void;
  onMedicationChanged: () => void;
  onAddObservation: (studentId: string) => void;
}

const STATUS_OPTIONS: Array<{ value: LessonStatus; label: string; style: string }> = [
  { value: "PLANNED", label: "Planned", style: "bg-stone-100 text-sage-700 border-stone-200" },
  { value: "PRESENTED", label: "Presented", style: "bg-sky-50 text-sky-700 border-sky-200" },
  { value: "PRACTICED", label: "Practiced", style: "bg-amber-50 text-amber-800 border-amber-200" },
  { value: "MASTERED", label: "Mastered", style: "bg-emerald-50 text-emerald-700 border-emerald-200" },
];

function calculateAge(dob: string | null): string {
  if (!dob) return "";
  const birth = new Date(dob);
  if (Number.isNaN(birth.getTime())) return "";
  const diffMonths =
    (new Date().getFullYear() - birth.getFullYear()) * 12 +
    (new Date().getMonth() - birth.getMonth());
  const years = Math.floor(diffMonths / 12);
  const months = diffMonths % 12;
  if (years < 3) return `${years}y ${Math.max(0, months)}m`;
  return `${years} yrs`;
}

export function StudentsView({
  students,
  classrooms,
  isAdmin,
  selectedStudentId,
  obsRefreshTrigger,
  onSelectStudent,
  onDataChanged,
  onMedicationChanged,
  onAddObservation,
}: StudentsViewProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [detail, setDetail] = useState<StudentDetailResponse | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [lessonSearch, setLessonSearch] = useState("");
  const [savingLessonId, setSavingLessonId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Add Student Modal State
  const [showAddModal, setShowAddModal] = useState(false);
  const [households, setHouseholds] = useState<HouseholdSummary[]>([]);
  const [householdMode, setHouseholdMode] = useState<"new" | "existing">("new");
  const [existingHouseholdId, setExistingHouseholdId] = useState("");
  const [newFirstName, setNewFirstName] = useState("");
  const [newLastName, setNewLastName] = useState("");
  const [newPreferredName, setNewPreferredName] = useState("");
  const [newDob, setNewDob] = useState("");
  const [newGender, setNewGender] = useState("");
  const [newClassroomId, setNewClassroomId] = useState(classrooms[0]?.id ?? "");
  const [newAllergy, setNewAllergy] = useState("");
  const [newFamilyName, setNewFamilyName] = useState("");
  const [newParent1Name, setNewParent1Name] = useState("");
  const [newFamilyEmail, setNewFamilyEmail] = useState("");
  const [newFamilyPhone, setNewFamilyPhone] = useState("");
  const [newParent2Name, setNewParent2Name] = useState("");
  const [newParent2Email, setNewParent2Email] = useState("");
  const [newParent2Phone, setNewParent2Phone] = useState("");
  const [newExtendedDay, setNewExtendedDay] = useState("");
  const [newPickup, setNewPickup] = useState("");
  const [creatingStudent, setCreatingStudent] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);

  // Edit Student State
  const [editingStudent, setEditingStudent] = useState(false);
  const [editFirst, setEditFirst] = useState("");
  const [editLast, setEditLast] = useState("");
  const [editPreferred, setEditPreferred] = useState("");
  const [editDob, setEditDob] = useState("");
  const [editGender, setEditGender] = useState("");
  const [editClassroomId, setEditClassroomId] = useState("");
  const [showComposition, setShowComposition] = useState(false);
  const [isCompNew, markCompSeen] = useNewFeatureBadge("students_class_composition");
  const [editAllergy, setEditAllergy] = useState("");
  const [editFamilyName, setEditFamilyName] = useState("");
  const [editParent1Name, setEditParent1Name] = useState("");
  const [editFamilyEmail, setEditFamilyEmail] = useState("");
  const [editFamilyPhone, setEditFamilyPhone] = useState("");
  const [editParent2Name, setEditParent2Name] = useState("");
  const [editParent2Email, setEditParent2Email] = useState("");
  const [editParent2Phone, setEditParent2Phone] = useState("");
  const [editExtendedDay, setEditExtendedDay] = useState("");
  const [editPickup, setEditPickup] = useState("");
  const [editProfileTheme, setEditProfileTheme] = useState<ProfileThemeKey>("lavender");
  const [editFavoriteWorks, setEditFavoriteWorks] = useState("");
  const [editComfortNotes, setEditComfortNotes] = useState("");
  const [editBirthdayNotes, setEditBirthdayNotes] = useState("");
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Conference & TEKS Report Builder State
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportDraft, setReportDraft] = useState("");
  const [generatingReport, setGeneratingReport] = useState(false);

  // Student Medication Schedules & Alarms State
  const [medications, setMedications] = useState<MedicationScheduleItem[]>([]);
  const [showAddMedForm, setShowAddMedForm] = useState(false);
  const [medName, setMedName] = useState("");
  const [medDosage, setMedDosage] = useState("");
  const [medTime, setMedTime] = useState("12:00");
  const [medInstructions, setMedInstructions] = useState("");
  const [savingMed, setSavingMed] = useState(false);
  const [medError, setMedError] = useState<string | null>(null);

  // Longitudinal Archiving & Enrollment History State
  const [rosterFilter, setRosterFilter] = useState<"ACTIVE" | "ARCHIVED">("ACTIVE");
  const [archivedStudents, setArchivedStudents] = useState<StudentSummary[]>([]);
  const [loadingArchived, setLoadingArchived] = useState(false);
  const [enrollments, setEnrollments] = useState<StudentEnrollmentItem[]>([]);
  const [showPromoteForm, setShowPromoteForm] = useState(false);
  const [promoteYear, setPromoteYear] = useState("2026-2027");
  const [promoteClassroomId, setPromoteClassroomId] = useState("");
  const [promoteStartDate, setPromoteStartDate] = useState("");
  const [promoteNotes, setPromoteNotes] = useState("");
  const [promoteSetCurrent, setPromoteSetCurrent] = useState(true);
  const [savingEnrollment, setSavingEnrollment] = useState(false);
  const [enrollmentError, setEnrollmentError] = useState<string | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [updatingObsId, setUpdatingObsId] = useState<string | null>(null);
  const [showStudentFilters, setShowStudentFilters] = useState(false);
  const [studentSort, setStudentSort] = useState<
    "first_asc" | "last_asc" | "age_asc" | "age_desc" | "mastered_desc" | "classroom"
  >("first_asc");
  const [studentClassroomFilter, setStudentClassroomFilter] = useState("");
  const [allergyOnly, setAllergyOnly] = useState(false);
  const [needsLessonsOnly, setNeedsLessonsOnly] = useState(false);

  async function fetchArchivedStudents() {
    setLoadingArchived(true);
    try {
      const res = await fetch("/api/students?status=ARCHIVED");
      if (res.ok) {
        const data = (await res.json()) as { students: StudentSummary[] };
        setArchivedStudents(data.students);
      }
    } finally {
      setLoadingArchived(false);
    }
  }

  useEffect(() => {
    if (rosterFilter === "ARCHIVED" && !selectedStudentId) {
      void fetchArchivedStudents();
    }
  }, [rosterFilter, selectedStudentId]);

  const activeRosterSource = rosterFilter === "ARCHIVED" ? archivedStudents : students;

  const activeStudentFilterCount = useMemo(() => {
    let n = 0;
    if (studentClassroomFilter) n += 1;
    if (allergyOnly) n += 1;
    if (needsLessonsOnly) n += 1;
    return n;
  }, [studentClassroomFilter, allergyOnly, needsLessonsOnly]);

  function resetStudentFilters() {
    setSearchQuery("");
    setStudentSort("first_asc");
    setStudentClassroomFilter("");
    setAllergyOnly(false);
    setNeedsLessonsOnly(false);
  }

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = activeRosterSource.filter((s) => {
      if (studentClassroomFilter && s.classroomId !== studentClassroomFilter) return false;
      if (allergyOnly && !s.allergyMedicalAlerts?.trim()) return false;
      if (needsLessonsOnly) {
        const totalLessons =
          s.progressCounts.planned +
          s.progressCounts.presented +
          s.progressCounts.practiced +
          s.progressCounts.mastered +
          s.progressCounts.review;
        if (totalLessons > 0) return false;
      }
      if (!q) return true;
      return `${s.firstName} ${s.lastName} ${s.preferredName} ${s.householdName} ${s.classroomName} ${s.enrollmentStatus} ${s.allergyMedicalAlerts ?? ""}`
        .toLowerCase()
        .includes(q);
    });

    const sorted = [...list];
    if (studentSort === "first_asc") {
      sorted.sort((a, b) => a.firstName.localeCompare(b.firstName) || a.lastName.localeCompare(b.lastName));
    } else if (studentSort === "last_asc") {
      sorted.sort((a, b) => a.lastName.localeCompare(b.lastName) || a.firstName.localeCompare(b.firstName));
    } else if (studentSort === "age_asc") {
      // Youngest first = most recent DOB first
      sorted.sort((a, b) => (b.dateOfBirth ?? "").localeCompare(a.dateOfBirth ?? ""));
    } else if (studentSort === "age_desc") {
      // Oldest first = earliest DOB first (missing DOBs at end)
      sorted.sort((a, b) => (a.dateOfBirth ?? "9999").localeCompare(b.dateOfBirth ?? "9999"));
    } else if (studentSort === "mastered_desc") {
      sorted.sort((a, b) => b.progressCounts.mastered - a.progressCounts.mastered || a.firstName.localeCompare(b.firstName));
    } else if (studentSort === "classroom") {
      sorted.sort((a, b) => a.classroomName.localeCompare(b.classroomName) || a.firstName.localeCompare(b.firstName));
    }
    return sorted;
  }, [activeRosterSource, searchQuery, studentClassroomFilter, allergyOnly, needsLessonsOnly, studentSort]);

  async function openAddStudentModal() {
    setShowAddModal(true);
    setAddError(null);
    if (!newClassroomId && classrooms[0]) setNewClassroomId(classrooms[0].id);
    const res = await fetch("/api/households");
    if (res.ok) {
      const data = (await res.json()) as { households: HouseholdSummary[] };
      setHouseholds(data.households);
      if (data.households[0]) setExistingHouseholdId(data.households[0].id);
    }
  }

  async function handleCreateStudent(e: React.FormEvent) {
    e.preventDefault();
    setAddError(null);
    setCreatingStudent(true);
    try {
      const customFields: Record<string, string> = {};
      if (newExtendedDay.trim()) customFields.extended_day = newExtendedDay.trim();
      if (newPickup.trim()) customFields.pickup_authorized = newPickup.trim();

      const res = await fetch("/api/students", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName: newFirstName.trim(),
          lastName: newLastName.trim(),
          preferredName: newPreferredName.trim() || undefined,
          dateOfBirth: newDob || null,
          gender: newGender || null,
          classroomId: newClassroomId || null,
          allergyMedicalAlerts: newAllergy.trim() || null,
          customFields,
          householdId: householdMode === "existing" ? existingHouseholdId : undefined,
          newHousehold:
            householdMode === "new"
              ? {
                  familyName: newFamilyName.trim() || undefined,
                  primaryGuardianName: newParent1Name.trim() || null,
                  primaryEmail: newFamilyEmail.trim() || null,
                  primaryPhone: newFamilyPhone.trim() || null,
                  secondaryGuardianName: newParent2Name.trim() || null,
                  secondaryEmail: newParent2Email.trim() || null,
                  secondaryPhone: newParent2Phone.trim() || null,
                }
              : undefined,
        }),
      });
      const data = (await res.json()) as { student?: { id: string }; error?: string };
      if (!res.ok || !data.student) {
        throw new Error(data.error ?? "Could not add student.");
      }

      setShowAddModal(false);
      setNewFirstName("");
      setNewLastName("");
      setNewPreferredName("");
      setNewDob("");
      setNewGender("");
      setNewAllergy("");
      setNewFamilyName("");
      setNewParent1Name("");
      setNewFamilyEmail("");
      setNewFamilyPhone("");
      setNewParent2Name("");
      setNewParent2Email("");
      setNewParent2Phone("");
      setNewExtendedDay("");
      setNewPickup("");
      onDataChanged();
      onSelectStudent(data.student.id);
    } catch (err) {
      setAddError(err instanceof Error ? err.message : "Could not add student.");
    } finally {
      setCreatingStudent(false);
    }
  }

  async function fetchMedications(id: string) {
    try {
      const res = await fetch(
        `/api/students/${encodeURIComponent(id)}/medications?date=${encodeURIComponent(localIsoDate())}`
      );
      if (res.ok) {
        const data = (await res.json()) as { medications: MedicationScheduleItem[] };
        setMedications(data.medications);
      }
    } catch {
      // ignore transient error
    }
  }

  async function fetchEnrollments(id: string) {
    try {
      const res = await fetch(`/api/students/${encodeURIComponent(id)}/enrollments`);
      if (res.ok) {
        const data = (await res.json()) as { enrollments: StudentEnrollmentItem[] };
        setEnrollments(data.enrollments);
      }
    } catch {
      // ignore transient error
    }
  }

  async function fetchDetail(id: string, options?: { silent?: boolean }) {
    if (!options?.silent) setLoadingDetail(true);
    setDetailError(null);
    try {
      const [res] = await Promise.all([
        fetch(`/api/students/${encodeURIComponent(id)}`),
        fetchMedications(id),
        fetchEnrollments(id),
      ]);
      if (!res.ok) throw new Error(`Unable to load student (${res.status})`);
      const data = (await res.json()) as StudentDetailResponse;
      setDetail(data);
    } catch (err) {
      setDetailError(err instanceof Error ? err.message : "Failed to load student profile");
    } finally {
      if (!options?.silent) setLoadingDetail(false);
    }
  }

  async function handleAddEnrollment(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedStudentId) return;
    setEnrollmentError(null);
    setSavingEnrollment(true);
    try {
      const res = await fetch(`/api/students/${encodeURIComponent(selectedStudentId)}/enrollments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          schoolYear: promoteYear.trim(),
          classroomId: promoteClassroomId || null,
          startDate: promoteStartDate || null,
          notes: promoteNotes.trim() || null,
          status: "ACTIVE",
          setAsCurrentClassroom: promoteSetCurrent,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Could not record school year.");
      setShowPromoteForm(false);
      setPromoteNotes("");
      setStatusMessage(`Recorded school year ${promoteYear.trim()}`);
      setTimeout(() => setStatusMessage(null), 3000);
      await fetchDetail(selectedStudentId, { silent: true });
      onDataChanged();
      if (rosterFilter === "ARCHIVED") void fetchArchivedStudents();
    } catch (err) {
      setEnrollmentError(err instanceof Error ? err.message : "Could not record school year.");
    } finally {
      setSavingEnrollment(false);
    }
  }

  async function handleUpdateStudentStatus(nextStatus: "ACTIVE" | "ALUMNI" | "WITHDRAWN" | "ARCHIVED") {
    if (!selectedStudentId) return;
    setUpdatingStatus(true);
    try {
      const res = await fetch(`/api/students/${encodeURIComponent(selectedStudentId)}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enrollmentStatus: nextStatus }),
      });
      if (res.ok) {
        setStatusMessage(
          nextStatus === "ACTIVE"
            ? "Student reactivated to active classroom roster."
            : `Student marked as ${nextStatus}. All longitudinal records remain archived.`
        );
        setTimeout(() => setStatusMessage(null), 4000);
        await fetchDetail(selectedStudentId, { silent: true });
        onDataChanged();
        void fetchArchivedStudents();
      }
    } finally {
      setUpdatingStatus(false);
    }
  }

  async function handleSetObsVisibility(obsId: string, nextVisibility: ObservationVisibility) {
    if (!selectedStudentId) return;
    setUpdatingObsId(obsId);
    try {
      const res = await fetch(`/api/observations/${encodeURIComponent(obsId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ visibility: nextVisibility }),
      });
      if (res.ok) {
        await fetchDetail(selectedStudentId, { silent: true });
        onDataChanged();
      }
    } finally {
      setUpdatingObsId(null);
    }
  }

  async function handleAddMedication(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedStudentId) return;
    setMedError(null);
    setSavingMed(true);
    try {
      const res = await fetch(`/api/students/${encodeURIComponent(selectedStudentId)}/medications`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          medicationName: medName.trim(),
          dosage: medDosage.trim(),
          scheduledTime: medTime,
          instructions: medInstructions.trim() || null,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Failed to save medication schedule.");
      setMedName("");
      setMedDosage("");
      setMedTime("12:00");
      setMedInstructions("");
      setShowAddMedForm(false);
      await fetchMedications(selectedStudentId);
      onMedicationChanged();
      setStatusMessage("Medication alarm scheduled.");
    } catch (err) {
      setMedError(err instanceof Error ? err.message : "Could not add medication.");
    } finally {
      setSavingMed(false);
    }
  }

  async function handleToggleMedActive(med: MedicationScheduleItem) {
    if (!selectedStudentId) return;
    const res = await fetch(`/api/medications/${encodeURIComponent(med.id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: !med.active }),
    });
    if (res.ok) {
      await fetchMedications(selectedStudentId);
      onMedicationChanged();
    }
  }

  useEffect(() => {
    setEditingStudent(false);
    setConfirmDelete(false);
    setShowAddMedForm(false);
    setMedError(null);
    if (!selectedStudentId) {
      setDetail(null);
      setMedications([]);
      return;
    }
    void fetchDetail(selectedStudentId);
  }, [selectedStudentId]);

  useEffect(() => {
    if (!selectedStudentId || obsRefreshTrigger === 0) return;
    void fetchDetail(selectedStudentId, { silent: true });
  }, [obsRefreshTrigger, selectedStudentId]);

  function startEditStudent() {
    if (!detail) return;
    setEditFirst(detail.student.firstName);
    setEditLast(detail.student.lastName);
    setEditPreferred(detail.student.preferredName);
    setEditDob(detail.student.dateOfBirth ?? "");
    setEditGender(detail.student.gender ?? "");
    setEditClassroomId(detail.student.classroomId ?? "");
    setEditAllergy(detail.student.allergyMedicalAlerts ?? "");
    setEditFamilyName(detail.student.householdName);
    setEditParent1Name(detail.student.primaryGuardianName ?? "");
    setEditFamilyEmail(detail.student.primaryEmail ?? "");
    setEditFamilyPhone(detail.student.primaryPhone ?? "");
    setEditParent2Name(detail.student.secondaryGuardianName ?? "");
    setEditParent2Email(detail.student.secondaryEmail ?? "");
    setEditParent2Phone(detail.student.secondaryPhone ?? "");
    setEditExtendedDay(detail.student.customFields.extended_day ?? "");
    setEditPickup(detail.student.customFields.pickup_authorized ?? "");
    setEditProfileTheme(getProfileTheme(detail.student.customFields.profile_theme).key);
    setEditFavoriteWorks(detail.student.customFields.favorite_works ?? "");
    setEditComfortNotes(detail.student.customFields.comfort_notes ?? "");
    setEditBirthdayNotes(detail.student.customFields.birthday_notes ?? "");
    setEditingStudent(true);
  }

  async function handleAvatarUpload(file: File | null) {
    if (!file || !selectedStudentId) return;
    setUploadingAvatar(true);
    setDetailError(null);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("caption", "Student profile portrait");
      const upRes = await fetch("/api/media/upload", { method: "POST", body: form });
      const upData = (await upRes.json()) as { asset?: { id: string }; error?: string };
      if (!upRes.ok || !upData.asset?.id) {
        throw new Error(upData.error ?? "Could not upload photo.");
      }
      const patchRes = await fetch(`/api/students/${encodeURIComponent(selectedStudentId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ avatarMediaId: upData.asset.id }),
      });
      if (!patchRes.ok) throw new Error("Could not save profile photo.");
      await fetchDetail(selectedStudentId, { silent: true });
      onDataChanged();
      setStatusMessage("Profile photo updated!");
      setTimeout(() => setStatusMessage(null), 3000);
    } catch (err) {
      setDetailError(err instanceof Error ? err.message : "Photo upload failed.");
    } finally {
      setUploadingAvatar(false);
    }
  }

  async function handleRemoveAvatar() {
    if (!selectedStudentId) return;
    setUploadingAvatar(true);
    try {
      const res = await fetch(`/api/students/${encodeURIComponent(selectedStudentId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ avatarMediaId: null }),
      });
      if (res.ok) {
        await fetchDetail(selectedStudentId, { silent: true });
        onDataChanged();
        setStatusMessage("Profile photo removed.");
        setTimeout(() => setStatusMessage(null), 2500);
      }
    } finally {
      setUploadingAvatar(false);
    }
  }

  async function handleSaveStudentEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedStudentId || !detail) return;
    setSavingEdit(true);
    setStatusMessage(null);
    try {
      const mergedCustomFields: Record<string, string> = { ...detail.student.customFields };
      if (editExtendedDay.trim()) mergedCustomFields.extended_day = editExtendedDay.trim();
      else delete mergedCustomFields.extended_day;
      if (editPickup.trim()) mergedCustomFields.pickup_authorized = editPickup.trim();
      else delete mergedCustomFields.pickup_authorized;
      mergedCustomFields.profile_theme = editProfileTheme;
      if (editFavoriteWorks.trim()) mergedCustomFields.favorite_works = editFavoriteWorks.trim();
      else delete mergedCustomFields.favorite_works;
      if (editComfortNotes.trim()) mergedCustomFields.comfort_notes = editComfortNotes.trim();
      else delete mergedCustomFields.comfort_notes;
      if (editBirthdayNotes.trim()) mergedCustomFields.birthday_notes = editBirthdayNotes.trim();
      else delete mergedCustomFields.birthday_notes;

      const res = await fetch(`/api/students/${encodeURIComponent(selectedStudentId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName: editFirst.trim(),
          lastName: editLast.trim(),
          preferredName: editPreferred.trim() || editFirst.trim(),
          dateOfBirth: editDob || null,
          gender: editGender || null,
          classroomId: editClassroomId || null,
          allergyMedicalAlerts: editAllergy.trim() || null,
          customFields: mergedCustomFields,
          household: {
            familyName: editFamilyName.trim(),
            primaryGuardianName: editParent1Name.trim() || null,
            primaryEmail: editFamilyEmail.trim() || null,
            primaryPhone: editFamilyPhone.trim() || null,
            secondaryGuardianName: editParent2Name.trim() || null,
            secondaryEmail: editParent2Email.trim() || null,
            secondaryPhone: editParent2Phone.trim() || null,
          },
        }),
      });
      if (!res.ok) {
        const err = (await res.json()) as { error?: string };
        throw new Error(err.error ?? "Failed to update student");
      }
      setEditingStudent(false);
      await fetchDetail(selectedStudentId);
      onDataChanged();
      setStatusMessage("Student & family profile updated.");
    } catch (err) {
      setDetailError(err instanceof Error ? err.message : "Update failed");
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleDeleteStudent() {
    if (!selectedStudentId) return;
    const res = await fetch(`/api/students/${encodeURIComponent(selectedStudentId)}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      setDetailError("Could not delete student.");
      return;
    }
    onDataChanged();
    onSelectStudent(null);
  }

  async function openConferenceReport() {
    if (!selectedStudentId) return;
    setShowReportModal(true);
    setGeneratingReport(true);
    try {
      const res = await fetch(`/api/students/${encodeURIComponent(selectedStudentId)}/report-draft`, {
        method: "POST",
      });
      if (res.ok) {
        const data = (await res.json()) as { draft: string };
        setReportDraft(data.draft);
      }
    } finally {
      setGeneratingReport(false);
    }
  }

  async function updateProgress(curriculumItemId: string, status: LessonStatus, title?: string) {
    if (!selectedStudentId) return;
    setSavingLessonId(curriculumItemId);
    setStatusMessage(null);
    try {
      const res = await fetch(`/api/students/${encodeURIComponent(selectedStudentId)}/progress`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ curriculumItemId, status }),
      });
      if (!res.ok) throw new Error("Could not update lesson status");
      await fetchDetail(selectedStudentId, { silent: true });
      onDataChanged();
      setStatusMessage(title ? `Updated "${title}" → ${status}` : "Progress updated");
    } catch (err) {
      setDetailError(err instanceof Error ? err.message : "Update failed");
    } finally {
      setSavingLessonId(null);
    }
  }

  async function removeProgress(curriculumItemId: string, title: string) {
    if (!selectedStudentId) return;
    setSavingLessonId(curriculumItemId);
    setStatusMessage(null);
    try {
      const res = await fetch(
        `/api/students/${encodeURIComponent(selectedStudentId)}/progress/${encodeURIComponent(
          curriculumItemId
        )}`,
        { method: "DELETE" }
      );
      if (!res.ok) throw new Error("Could not remove assigned lesson");
      await fetchDetail(selectedStudentId, { silent: true });
      onDataChanged();
      setStatusMessage(`Removed "${title}" from assigned lessons.`);
    } catch (err) {
      setDetailError(err instanceof Error ? err.message : "Remove failed");
    } finally {
      setSavingLessonId(null);
    }
  }

  // Student Breakdown View
  if (selectedStudentId) {
    const areaMap = new Map<string, { total: number; mastered: number; inProgress: number }>();
    for (const item of detail?.progress ?? []) {
      const current = areaMap.get(item.lesson.area) ?? { total: 0, mastered: 0, inProgress: 0 };
      current.total += 1;
      if (item.status === "MASTERED") current.mastered += 1;
      else if (item.status === "PRESENTED" || item.status === "PRACTICED") current.inProgress += 1;
      areaMap.set(item.lesson.area, current);
    }

    const availableFiltered = (detail?.availableLessons ?? []).filter((lesson) => {
      const q = lessonSearch.trim().toLowerCase();
      if (!q) return true;
      return `${lesson.title} ${lesson.area} ${lesson.album ?? ""}`.toLowerCase().includes(q);
    });

    return (
      <div className="space-y-5">
        <button
          type="button"
          onClick={() => onSelectStudent(null)}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-sage-800 hover:text-sage-700 cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Students
        </button>

        {loadingDetail && !detail ? (
          <div className="rounded-2xl bg-white border border-stone-200 p-8 text-center text-sm text-sage-700">
            Loading student breakdown...
          </div>
        ) : detailError ? (
          <div className="rounded-2xl bg-red-50 border border-red-200 p-5 text-sm text-red-700">
            {detailError}
          </div>
        ) : detail ? (
          (() => {
            const theme = getProfileTheme(detail.student.customFields.profile_theme);
            const bday = getStudentBirthdayInfo(detail.student.dateOfBirth);
            const favoriteWorks = detail.student.customFields.favorite_works;
            const comfortNotes = detail.student.customFields.comfort_notes;
            const birthdayNotes = detail.student.customFields.birthday_notes;
            const otherCustomFields = Object.entries(detail.student.customFields).filter(
              ([k]) =>
                !["profile_theme", "favorite_works", "comfort_notes", "birthday_notes"].includes(k)
            );
            return (
          <>
            {/* Montessori "Walk Around the Sun" Birthday Celebration Banner */}
            {bday && (
              <div className="rounded-2xl bg-gradient-to-r from-[#5D1694] via-[#6F23AB] to-[#5D1694] text-white p-4 sm:p-5 border-b-4 border-b-[#EDD015] flex flex-wrap items-center justify-between gap-3 shadow-xs">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-full bg-[#EDD015] text-[#26133B] flex items-center justify-center shrink-0">
                    <Cake className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#FDF7CC]">
                      Montessori Walk Around the Sun · {bday.label}
                    </p>
                    <p className="text-base font-semibold">
                      {bday.isToday
                        ? `Happy ${ordinalAge(bday.turningAge)} Birthday, ${detail.student.preferredName}!`
                        : `${detail.student.preferredName} turns ${bday.turningAge} ${bday.label.toLowerCase()}!`}
                    </p>
                    {birthdayNotes && (
                      <p className="text-xs text-white/85 mt-0.5">
                        Celebration notes: {birthdayNotes}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Profile Header */}
            <section className={`rounded-2xl bg-white border border-stone-200 ${theme.headerBorderClass} p-5 sm:p-6 space-y-4`}>
              {editingStudent ? (
                <form onSubmit={(e) => void handleSaveStudentEdit(e)} className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-semibold text-sage-900">Edit Student &amp; Family</h2>
                    <button
                      type="button"
                      onClick={() => setEditingStudent(false)}
                      className="text-sage-700 hover:text-sage-900 cursor-pointer"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <input
                      type="text"
                      required
                      value={editFirst}
                      onChange={(e) => setEditFirst(e.target.value)}
                      placeholder="First name"
                      className="rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-sm"
                    />
                    <input
                      type="text"
                      required
                      value={editLast}
                      onChange={(e) => setEditLast(e.target.value)}
                      placeholder="Last name"
                      className="rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-sm"
                    />
                    <input
                      type="text"
                      value={editPreferred}
                      onChange={(e) => setEditPreferred(e.target.value)}
                      placeholder="Preferred name"
                      className="rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <input
                      type="date"
                      value={editDob}
                      onChange={(e) => setEditDob(e.target.value)}
                      className="rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-sm"
                    />
                    <select
                      value={editGender}
                      onChange={(e) => setEditGender(e.target.value)}
                      aria-label="Gender"
                      className="rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-sm"
                    >
                      <option value="">Gender (optional)</option>
                      <option value="Female">Female</option>
                      <option value="Male">Male</option>
                      <option value="Other / Unspecified">Other / Unspecified</option>
                    </select>
                    <select
                      value={editClassroomId}
                      onChange={(e) => setEditClassroomId(e.target.value)}
                      className="rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-sm"
                    >
                      <option value="">Unassigned Classroom</option>
                      {classrooms.map((cls) => (
                        <option key={cls.id} value={cls.id}>
                          {cls.name} ({cls.curriculumFramework})
                        </option>
                      ))}
                    </select>
                  </div>
                  <input
                    type="text"
                    value={editAllergy}
                    onChange={(e) => setEditAllergy(e.target.value)}
                    placeholder="Allergy / Medical alerts (leave blank if none)"
                    className="w-full rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-sm"
                  />
                  <div className="space-y-3 rounded-xl bg-stone-50/80 border border-stone-200 p-3.5">
                    <div>
                      <label className="block text-[11px] font-semibold uppercase tracking-wide text-sage-700 mb-1">
                        Household / Family Label
                      </label>
                      <input
                        type="text"
                        value={editFamilyName}
                        onChange={(e) => setEditFamilyName(e.target.value)}
                        placeholder="e.g., Garcia / Chen Family"
                        className="w-full rounded-xl bg-white border border-stone-200 px-3 py-2 text-sm"
                      />
                      <p className="mt-1 text-[11px] text-sage-700/80">
                        Parents and children can have different last names — both parents stay linked to this household.
                      </p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-2 rounded-xl bg-white border border-stone-200 p-3">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-sage-800">
                          Parent / Guardian 1
                        </p>
                        <input
                          type="text"
                          value={editParent1Name}
                          onChange={(e) => setEditParent1Name(e.target.value)}
                          placeholder="Full name (First & Last)"
                          className="w-full rounded-lg bg-stone-50 border border-stone-200 px-3 py-2 text-sm"
                        />
                        <input
                          type="email"
                          value={editFamilyEmail}
                          onChange={(e) => setEditFamilyEmail(e.target.value)}
                          placeholder="Email address"
                          className="w-full rounded-lg bg-stone-50 border border-stone-200 px-3 py-2 text-sm"
                        />
                        <input
                          type="tel"
                          value={editFamilyPhone}
                          onChange={(e) => setEditFamilyPhone(e.target.value)}
                          placeholder="Phone number"
                          className="w-full rounded-lg bg-stone-50 border border-stone-200 px-3 py-2 text-sm"
                        />
                      </div>
                      <div className="space-y-2 rounded-xl bg-white border border-stone-200 p-3">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-sage-800">
                          Parent / Guardian 2 (Optional)
                        </p>
                        <input
                          type="text"
                          value={editParent2Name}
                          onChange={(e) => setEditParent2Name(e.target.value)}
                          placeholder="Full name (First & Last)"
                          className="w-full rounded-lg bg-stone-50 border border-stone-200 px-3 py-2 text-sm"
                        />
                        <input
                          type="email"
                          value={editParent2Email}
                          onChange={(e) => setEditParent2Email(e.target.value)}
                          placeholder="Email address"
                          className="w-full rounded-lg bg-stone-50 border border-stone-200 px-3 py-2 text-sm"
                        />
                        <input
                          type="tel"
                          value={editParent2Phone}
                          onChange={(e) => setEditParent2Phone(e.target.value)}
                          placeholder="Phone number"
                          className="w-full rounded-lg bg-stone-50 border border-stone-200 px-3 py-2 text-sm"
                        />
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      value={editExtendedDay}
                      onChange={(e) => setEditExtendedDay(e.target.value)}
                      placeholder="Extended Day schedule (optional)"
                      className="rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-sm"
                    />
                    <input
                      type="text"
                      value={editPickup}
                      onChange={(e) => setEditPickup(e.target.value)}
                      placeholder="Authorized pickups (optional)"
                      className="rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-sm"
                    />
                  </div>

                  {/* Personalization & Montessori Celebration Notes */}
                  <div className="rounded-xl bg-[#F8F4FC]/70 border border-[#5D1694]/15 p-3.5 space-y-3">
                    <p className="text-xs font-semibold text-[#481278]">
                      Personalize Profile &amp; Birthday Preferences
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-medium text-sage-700">Accent color:</span>
                      {PROFILE_THEME_LIST.map((t) => (
                        <button
                          key={t.key}
                          type="button"
                          onClick={() => setEditProfileTheme(t.key)}
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium border cursor-pointer ${
                            editProfileTheme === t.key
                              ? "bg-white border-sage-900 text-sage-900 shadow-xs"
                              : "bg-white/60 border-stone-200 text-sage-700 hover:bg-white"
                          }`}
                        >
                          <span
                            className="h-3 w-3 rounded-full"
                            style={{ backgroundColor: t.swatchHex }}
                          />
                          {t.label}
                        </button>
                      ))}
                    </div>
                    <input
                      type="text"
                      value={editFavoriteWorks}
                      onChange={(e) => setEditFavoriteWorks(e.target.value)}
                      placeholder="Favorite works & interests (e.g. Pouring water, Pink Tower, gardening)"
                      className="w-full rounded-xl bg-white border border-stone-200 px-3 py-2 text-sm"
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="text"
                        value={editComfortNotes}
                        onChange={(e) => setEditComfortNotes(e.target.value)}
                        placeholder="Greeting & comfort notes (e.g. Prefers a quiet morning wave)"
                        className="rounded-xl bg-white border border-stone-200 px-3 py-2 text-sm"
                      />
                      <input
                        type="text"
                        value={editBirthdayNotes}
                        onChange={(e) => setEditBirthdayNotes(e.target.value)}
                        placeholder="Birthday celebration notes (e.g. Loves sunflowers, fruit kabobs)"
                        className="rounded-xl bg-white border border-stone-200 px-3 py-2 text-sm"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingStudent(false)}
                      className="rounded-xl border border-stone-200 px-3.5 py-2 text-xs font-medium text-sage-800 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={savingEdit}
                      className="rounded-xl bg-sage-800 px-4 py-2 text-xs font-semibold text-white hover:bg-sage-700 disabled:opacity-50 cursor-pointer"
                    >
                      {savingEdit ? "Saving..." : "Save Profile"}
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                    <div className="flex items-start gap-3.5">
                      <div className="relative shrink-0">
                        <input
                          ref={avatarInputRef}
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            void handleAvatarUpload(e.target.files?.[0] ?? null);
                            e.target.value = "";
                          }}
                        />
                        {detail.student.avatarUrl ? (
                          <img
                            src={detail.student.avatarUrl}
                            alt={`${detail.student.preferredName} portrait`}
                            className={`h-16 w-16 rounded-2xl object-cover ${theme.ringClass}`}
                          />
                        ) : (
                          <div
                            className={`h-16 w-16 rounded-2xl ${theme.avatarBgClass} ${theme.avatarTextClass} ${theme.ringClass} font-semibold text-xl flex items-center justify-center`}
                          >
                            {detail.student.firstName[0]}
                            {detail.student.lastName[0]}
                          </div>
                        )}
                        <button
                          type="button"
                          disabled={uploadingAvatar}
                          onClick={() => avatarInputRef.current?.click()}
                          title="Upload or change portrait photo"
                          className="no-print absolute -bottom-1.5 -right-1.5 h-7 w-7 rounded-full bg-white border border-stone-200 shadow-xs flex items-center justify-center text-sage-800 hover:bg-[#F8F4FC] hover:text-[#5D1694] cursor-pointer"
                        >
                          <Camera className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h1 className="text-2xl font-semibold text-sage-900">
                            {detail.student.firstName} {detail.student.lastName}
                          </h1>
                          <span className="rounded-full bg-sage-100 text-sage-800 px-2.5 py-0.5 text-xs font-medium">
                            {detail.student.classroomName} · {detail.student.curriculumFramework}
                          </span>
                          {detail.student.enrollmentStatus !== "ACTIVE" && (
                            <span className="rounded-full bg-[#EDD015]/40 text-[#26133B] border border-[#E0C304] px-2.5 py-0.5 text-xs font-semibold">
                              {detail.student.enrollmentStatus} · Archived
                            </span>
                          )}
                          {detail.student.dateOfBirth && (
                            <span className="text-xs text-sage-700/80">
                              {calculateAge(detail.student.dateOfBirth)}
                            </span>
                          )}
                        </div>
                        <div className="mt-1 space-y-0.5 text-xs text-sage-700/90">
                          <p className="text-sm font-medium text-sage-800">{detail.student.householdName}</p>
                          {(detail.student.primaryGuardianName ||
                            detail.student.primaryEmail ||
                            detail.student.primaryPhone) && (
                            <p>
                              <span className="font-semibold text-sage-900">
                                {detail.student.primaryGuardianName || "Parent / Guardian 1"}
                              </span>
                              {detail.student.primaryEmail ? ` · ${detail.student.primaryEmail}` : ""}
                              {detail.student.primaryPhone ? ` · ${detail.student.primaryPhone}` : ""}
                            </p>
                          )}
                          {(detail.student.secondaryGuardianName ||
                            detail.student.secondaryEmail ||
                            detail.student.secondaryPhone) && (
                            <p>
                              <span className="font-semibold text-sage-900">
                                {detail.student.secondaryGuardianName || "Parent / Guardian 2"}
                              </span>
                              {detail.student.secondaryEmail ? ` · ${detail.student.secondaryEmail}` : ""}
                              {detail.student.secondaryPhone ? ` · ${detail.student.secondaryPhone}` : ""}
                            </p>
                          )}
                        </div>
                        {detail.student.avatarUrl && (
                          <button
                            type="button"
                            disabled={uploadingAvatar}
                            onClick={() => void handleRemoveAvatar()}
                            className="no-print mt-0.5 text-[11px] text-sage-700/70 hover:text-red-600 hover:underline cursor-pointer"
                          >
                            Remove photo
                          </button>
                        )}
                        {detail.siblings.length > 0 && (
                          <p className="mt-1 text-xs text-sage-700 flex items-center gap-1.5">
                            <Users className="h-3.5 w-3.5" />
                            Linked sibling{detail.siblings.length === 1 ? "" : "s"}:{" "}
                            {detail.siblings.map((sib, idx) => (
                              <button
                                key={sib.id}
                                type="button"
                                onClick={() => onSelectStudent(sib.id)}
                                className="underline font-medium hover:text-sage-900 cursor-pointer"
                              >
                                {sib.firstName}
                                {idx < detail.siblings.length - 1 ? "," : ""}
                              </button>
                            ))}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 no-print">
                      <button
                        type="button"
                        onClick={() => onAddObservation(detail.student.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#EDD015] px-3 py-1.5 text-xs font-semibold text-[#26133B] hover:bg-[#EBD859] cursor-pointer"
                      >
                        <PenSquare className="h-3.5 w-3.5" />
                        New Observation
                      </button>
                      <button
                        type="button"
                        onClick={() => void openConferenceReport()}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-sage-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sage-700 cursor-pointer"
                      >
                        <FileText className="h-3.5 w-3.5" />
                        Conference Report
                      </button>
                      <a
                        href={`/api/students/${encodeURIComponent(detail.student.id)}/archive.csv`}
                        download
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#5D1694]/25 bg-[#F8F4FC] px-3 py-1.5 text-xs font-semibold text-[#481278] hover:bg-[#5D1694] hover:text-white transition-colors"
                      >
                        <Download className="h-3.5 w-3.5" />
                        CSV
                      </a>
                      <a
                        href={`/api/students/${encodeURIComponent(detail.student.id)}/archive.json`}
                        download
                        className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-sage-800 hover:bg-stone-50"
                      >
                        <Download className="h-3.5 w-3.5" />
                        JSON
                      </a>
                      <button
                        type="button"
                        onClick={startEditStudent}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-medium text-sage-900 hover:bg-sage-100 cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Edit
                      </button>
                      {isAdmin &&
                        (confirmDelete ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => void handleDeleteStudent()}
                              className="rounded-xl bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 cursor-pointer"
                            >
                              Confirm Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDelete(false)}
                              className="rounded-xl border border-stone-200 px-2.5 py-1.5 text-xs cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDelete(true)}
                            className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        ))}
                    </div>
                  </div>

                  {detail.student.allergyMedicalAlerts && (
                    <div className="rounded-xl bg-amber-50 border border-amber-300/70 px-4 py-3 flex items-start gap-2.5 text-amber-950">
                      <AlertTriangle className="h-4 w-4 text-amber-600 mt-0.5 shrink-0" />
                      <div className="text-sm">
                        <span className="font-semibold">Allergy / Medical Alert: </span>
                        {detail.student.allergyMedicalAlerts}
                      </div>
                    </div>
                  )}

                  {(favoriteWorks || comfortNotes || birthdayNotes) && (
                    <div className={`rounded-xl ${theme.accentBgClass} border border-stone-200/80 p-3.5 grid grid-cols-1 sm:grid-cols-3 gap-3`}>
                      {favoriteWorks && (
                        <div>
                          <p className="text-[11px] font-semibold text-sage-800 flex items-center gap-1">
                            <Heart className="h-3 w-3 text-[#5D1694]" />
                            Favorite Works &amp; Interests
                          </p>
                          <p className="text-xs text-sage-900 mt-0.5">{favoriteWorks}</p>
                        </div>
                      )}
                      {comfortNotes && (
                        <div>
                          <p className="text-[11px] font-semibold text-sage-800 flex items-center gap-1">
                            <Sparkles className="h-3 w-3 text-[#5D1694]" />
                            Greeting &amp; Comfort Notes
                          </p>
                          <p className="text-xs text-sage-900 mt-0.5">{comfortNotes}</p>
                        </div>
                      )}
                      {birthdayNotes && (
                        <div>
                          <p className="text-[11px] font-semibold text-sage-800 flex items-center gap-1">
                            <Cake className="h-3 w-3 text-[#5D1694]" />
                            Birthday Celebration Notes
                          </p>
                          <p className="text-xs text-sage-900 mt-0.5">{birthdayNotes}</p>
                        </div>
                      )}
                    </div>
                  )}

                  {otherCustomFields.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                      {otherCustomFields.map(([key, val]) => (
                        <div key={key} className="rounded-xl bg-stone-50 border border-stone-200 px-3 py-2">
                          <p className="text-[11px] font-medium uppercase tracking-wide text-sage-700/75">
                            {key.replace(/_/g, " ")}
                          </p>
                          <p className="text-xs font-medium text-sage-900 mt-0.5">{String(val)}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </section>

            {statusMessage && (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs font-medium text-emerald-800 flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4" />
                {statusMessage}
              </div>
            )}

            {/* AMI Individual Summary Rubric (OC 4) & Work Curve Telemetry (OC 3) */}
            <StudentAmiPanel
              studentId={detail.student.id}
              studentName={detail.student.preferredName}
              classroomId={detail.student.classroomId}
            />

            {/* Scheduled Medications & Alarms (Staff Only) */}
            <section className="rounded-2xl bg-white border border-stone-200 p-5 space-y-3 no-print">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-sage-900 flex items-center gap-2">
                    <Pill className="h-4 w-4 text-[#5D1694]" />
                    Scheduled Medications &amp; Alarms
                  </h2>
                  <p className="text-xs text-sage-700/80">
                    Triggers live classroom iPad banner &amp; optional audible chime. Staff-only (never shown to families).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddMedForm((prev) => !prev)}
                  className="inline-flex items-center gap-1 rounded-xl bg-sage-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sage-700 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {showAddMedForm ? "Cancel" : "Add Medication"}
                </button>
              </div>

              {showAddMedForm && (
                <form
                  onSubmit={(e) => void handleAddMedication(e)}
                  className="rounded-xl bg-[#F8F4FC] border border-[#5D1694]/15 p-4 space-y-3"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <input
                      type="text"
                      required
                      value={medName}
                      onChange={(e) => setMedName(e.target.value)}
                      placeholder="Medication name *"
                      className="rounded-xl bg-white border border-stone-200 px-3 py-2 text-sm"
                    />
                    <input
                      type="text"
                      required
                      value={medDosage}
                      onChange={(e) => setMedDosage(e.target.value)}
                      placeholder="Dosage (e.g. 5 mL) *"
                      className="rounded-xl bg-white border border-stone-200 px-3 py-2 text-sm"
                    />
                    <input
                      type="time"
                      required
                      value={medTime}
                      onChange={(e) => setMedTime(e.target.value)}
                      className="rounded-xl bg-white border border-stone-200 px-3 py-2 text-sm"
                    />
                  </div>
                  <input
                    type="text"
                    value={medInstructions}
                    onChange={(e) => setMedInstructions(e.target.value)}
                    placeholder="Instructions (e.g. Give with lunch water, stored in locked cabinet)"
                    className="w-full rounded-xl bg-white border border-stone-200 px-3 py-2 text-sm"
                  />
                  {medError && (
                    <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-1.5">
                      {medError}
                    </p>
                  )}
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={savingMed}
                      className="rounded-xl bg-[#5D1694] px-4 py-2 text-xs font-semibold text-white hover:bg-[#481278] disabled:opacity-50 cursor-pointer"
                    >
                      {savingMed ? "Saving..." : "Save Alarm Schedule"}
                    </button>
                  </div>
                </form>
              )}

              {medications.length === 0 ? (
                <p className="text-xs text-sage-700/75">
                  No scheduled medications for {detail.student.preferredName}.
                </p>
              ) : (
                <div className="space-y-2">
                  {medications.map((med) => (
                    <div
                      key={med.id}
                      className={`rounded-xl border p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 ${
                        med.active ? "bg-stone-50 border-stone-200" : "bg-stone-100/60 border-stone-200 opacity-70"
                      }`}
                    >
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-md bg-white border border-stone-200 px-2 py-0.5 text-xs font-bold text-[#481278]">
                            {formatTime12h(med.scheduledTime)}
                          </span>
                          <span className="text-sm font-semibold text-sage-900">
                            {med.medicationName}
                          </span>
                          <span className="text-xs text-sage-700">{med.dosage}</span>
                          {!med.active && (
                            <span className="rounded-full bg-stone-200 px-2 py-0.5 text-[10px] font-semibold text-sage-700">
                              Paused
                            </span>
                          )}
                        </div>
                        {med.instructions && (
                          <p className="text-xs text-sage-700/85">{med.instructions}</p>
                        )}
                        {med.log && (
                          <p className="text-[11px] font-medium text-emerald-700">
                            Today: {med.log.status} by {med.log.administeredByName} at{" "}
                            {new Date(med.log.administeredAt).toLocaleTimeString("en-US", {
                              hour: "numeric",
                              minute: "2-digit",
                            })}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleToggleMedActive(med)}
                        className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-medium text-sage-800 hover:bg-stone-100 shrink-0 cursor-pointer"
                      >
                        {med.active ? "Pause / Archive" : "Reactivate"}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Area Progress Bars */}
            <section className="rounded-2xl bg-white border border-stone-200 p-5">
              <h2 className="text-sm font-semibold text-sage-900 mb-3">
                Montessori Area Breakdown
              </h2>
              {areaMap.size === 0 ? (
                <p className="text-sm text-sage-700/70">No lessons assigned yet. Assign one below.</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {Array.from(areaMap.entries()).map(([area, stats]) => {
                    const masteredPct = Math.round((stats.mastered / stats.total) * 100);
                    const inProgressPct = Math.round((stats.inProgress / stats.total) * 100);
                    return (
                      <div key={area} className="rounded-xl bg-stone-50 border border-stone-200 p-3">
                        <div className="flex items-center justify-between text-xs font-medium">
                          <span className="text-sage-900">{area}</span>
                          <span className="text-sage-700">
                            {stats.mastered}/{stats.total} mastered
                          </span>
                        </div>
                        <div className="mt-2 h-2 rounded-full bg-stone-200 overflow-hidden flex">
                          <div className="bg-emerald-600 h-full" style={{ width: `${masteredPct}%` }} />
                          <div className="bg-amber-400 h-full" style={{ width: `${inProgressPct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Student-First Quick-Assign Lesson */}
            <section className="rounded-2xl bg-white border border-stone-200 overflow-hidden">
              <div className="editorial-band-blue bg-sage-100/70 px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-sage-900 flex items-center gap-2">
                    <Plus className="h-4 w-4 text-sage-800" />
                    Quick-Assign Lesson to {detail.student.preferredName}
                  </h2>
                  <p className="text-xs text-sage-700/80">
                    Assign AMI, NAMC, or Forbes Shared Library lessons directly from this student profile.
                  </p>
                </div>
                <div className="relative w-full sm:w-64">
                  <Search className="h-4 w-4 text-sage-700/60 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={lessonSearch}
                    onChange={(e) => setLessonSearch(e.target.value)}
                    placeholder="Search lessons..."
                    className="w-full rounded-xl bg-white border border-stone-200 pl-9 pr-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-sage-800/30"
                  />
                </div>
              </div>
              <div className="p-4 pt-3">

              {availableFiltered.length === 0 ? (
                <p className="text-xs text-sage-700/75">
                  All matching lessons for this program are already assigned.
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
                  {availableFiltered.map((lesson) => (
                    <div
                      key={lesson.id}
                      className="rounded-xl bg-white border border-stone-200 p-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-sage-900 truncate">{lesson.title}</p>
                        <p className="text-[11px] text-sage-700/80 truncate">
                          {lesson.area} ·{" "}
                          {lesson.layer === "FORBES_SHARED"
                            ? "Forbes Shared"
                            : lesson.layer.replace("STANDARD_", "")}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={savingLessonId === lesson.id}
                        onClick={() => void updateProgress(lesson.id, "PRESENTED", lesson.title)}
                        className="shrink-0 rounded-lg bg-sage-800 px-2.5 py-1.5 text-[11px] font-medium text-stone-50 hover:bg-sage-700 disabled:opacity-50 cursor-pointer"
                      >
                        {savingLessonId === lesson.id ? "Adding..." : "+ Present"}
                      </button>
                    </div>
                  ))}
                </div>
              )}
              </div>
            </section>

            {/* Assigned Lessons */}
            <section className="rounded-2xl bg-white border border-stone-200 p-5 space-y-3">
              <h2 className="text-sm font-semibold text-sage-900 flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-sage-800" />
                Lesson Progress ({detail.progress.length})
              </h2>
              <div className="space-y-3">
                {detail.progress.map((item) => (
                  <div
                    key={item.curriculumItemId}
                    className="rounded-xl border border-stone-200 p-4 space-y-2.5"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-sage-900">{item.lesson.title}</p>
                        <p className="text-xs text-sage-700/80">
                          {item.lesson.area} · {item.lesson.album}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {STATUS_OPTIONS.map((opt) => (
                          <button
                            key={opt.value}
                            type="button"
                            disabled={savingLessonId === item.curriculumItemId}
                            onClick={() =>
                              void updateProgress(item.curriculumItemId, opt.value, item.lesson.title)
                            }
                            className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-all cursor-pointer ${
                              item.status === opt.value
                                ? `${opt.style} ring-2 ring-sage-800/20`
                                : "bg-white text-sage-700/60 border-stone-200 hover:bg-stone-50"
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                        <button
                          type="button"
                          disabled={savingLessonId === item.curriculumItemId}
                          onClick={() =>
                            void removeProgress(item.curriculumItemId, item.lesson.title)
                          }
                          title="Remove lesson from student"
                          aria-label={`Remove ${item.lesson.title}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50/70 px-2 py-1 text-[11px] font-medium text-red-700 hover:bg-red-100 disabled:opacity-50 cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" />
                          Remove
                        </button>
                      </div>
                    </div>
                    {item.lesson.teks.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {item.lesson.teks.map((std) => (
                          <span
                            key={std.id}
                            className="rounded-md bg-sage-100 text-sage-800 px-2 py-0.5 text-[11px] font-mono font-medium"
                            title={std.description}
                          >
                            TEKS {std.code}
                          </span>
                        ))}
                      </div>
                    )}
                    {item.guideNotes && (
                      <p className="text-xs text-sage-900/75 bg-stone-50 rounded-lg px-3 py-2">
                        {item.guideNotes}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </section>

            {/* Individualized Texas TEKS Alignment Card */}
            <section className="rounded-2xl bg-white border border-stone-200 p-5 space-y-3">
              <div>
                <h2 className="text-sm font-semibold text-sage-900 flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-terracotta-500" />
                  Texas TEKS Alignment Report (Auto-Generated)
                </h2>
                <p className="text-xs text-sage-700/80 mt-0.5">
                  Translated automatically from {detail.student.preferredName}&apos;s authentic Montessori lesson progress.
                </p>
              </div>
              {detail.teksCoverage.length === 0 ? (
                <p className="text-xs text-sage-700/70">
                  No TEKS-mapped lessons recorded yet for this student.
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {detail.teksCoverage.map((std) => (
                    <div key={std.id} className="rounded-xl bg-stone-50 border border-stone-200 p-3 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-mono font-semibold text-sage-900">
                          {std.code} · {std.subject} ({std.gradeBand})
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            std.status === "MASTERED"
                              ? "bg-emerald-100 text-emerald-800"
                              : std.status === "IN_PROGRESS"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-stone-200 text-sage-700"
                          }`}
                        >
                          {std.status === "MASTERED"
                            ? "Mastered"
                            : std.status === "IN_PROGRESS"
                            ? "In Progress"
                            : "Planned"}
                        </span>
                      </div>
                      <p className="text-xs text-sage-900/80">{std.description}</p>
                      <p className="text-[11px] text-sage-700/75">
                        Via: {std.lessons.map((l) => l.title).join(", ")}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* School-Year Enrollment History & Lifecycle Archiving */}
            <section className="rounded-2xl bg-white border border-stone-200 overflow-hidden no-print">
              <div className="editorial-band-gold px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <GraduationCap className="h-4 w-4 text-[#5D1694]" />
                  <div>
                    <h2 className="text-sm font-semibold text-sage-900">
                      School-Year Enrollment History &amp; Archiving
                    </h2>
                    <p className="text-xs text-sage-700/75">
                      Promote between classrooms across years or archive safely — 100% of records stay preserved forever.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setPromoteClassroomId(detail.student.classroomId ?? classrooms[0]?.id ?? "");
                    setShowPromoteForm((v) => !v);
                    setEnrollmentError(null);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#5D1694] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#481278] cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Promote / Add School Year
                </button>
              </div>
              <div className="p-5 space-y-4">

              {showPromoteForm && (
                <form
                  onSubmit={(e) => void handleAddEnrollment(e)}
                  className="rounded-xl bg-[#F8F4FC] border border-[#5D1694]/20 p-4 space-y-3"
                >
                  {enrollmentError && (
                    <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                      {enrollmentError}
                    </p>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-sage-800 mb-1">
                        School Year
                      </label>
                      <input
                        type="text"
                        required
                        value={promoteYear}
                        onChange={(e) => setPromoteYear(e.target.value)}
                        placeholder="2026-2027"
                        className="w-full rounded-xl bg-white border border-stone-200 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-sage-800 mb-1">
                        Classroom
                      </label>
                      <select
                        value={promoteClassroomId}
                        onChange={(e) => setPromoteClassroomId(e.target.value)}
                        className="w-full rounded-xl bg-white border border-stone-200 px-3 py-2 text-sm"
                      >
                        <option value="">Unassigned</option>
                        {classrooms.map((cls) => (
                          <option key={cls.id} value={cls.id}>
                            {cls.name} ({cls.curriculumFramework})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-sage-800 mb-1">
                        Start Date (optional)
                      </label>
                      <input
                        type="date"
                        value={promoteStartDate}
                        onChange={(e) => setPromoteStartDate(e.target.value)}
                        className="w-full rounded-xl bg-white border border-stone-200 px-3 py-2 text-sm"
                      />
                    </div>
                  </div>
                  <input
                    type="text"
                    value={promoteNotes}
                    onChange={(e) => setPromoteNotes(e.target.value)}
                    placeholder="Optional transition notes (e.g. Moving up from Toddler to Primary)"
                    className="w-full rounded-xl bg-white border border-stone-200 px-3 py-2 text-sm"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="inline-flex items-center gap-2 text-xs text-sage-800 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={promoteSetCurrent}
                        onChange={(e) => setPromoteSetCurrent(e.target.checked)}
                        className="rounded border-stone-300"
                      />
                      Move student into this classroom now &amp; mark prior year promoted
                    </label>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowPromoteForm(false)}
                        className="rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-sage-800 cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={savingEnrollment}
                        className="rounded-xl bg-[#5D1694] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#481278] disabled:opacity-50 cursor-pointer"
                      >
                        {savingEnrollment ? "Saving..." : "Save School Year"}
                      </button>
                    </div>
                  </div>
                </form>
              )}

              {enrollments.length === 0 ? (
                <p className="text-xs text-sage-700/75 bg-stone-50 border border-stone-200 rounded-xl px-3.5 py-2.5">
                  No historical school-year records logged yet. Current placement: <strong>{detail.student.classroomName}</strong>.
                </p>
              ) : (
                <div className="divide-y divide-stone-100 border border-stone-200 rounded-xl overflow-hidden">
                  {enrollments.map((enr) => (
                    <div key={enr.id} className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs bg-white">
                      <div>
                        <span className="font-semibold text-sage-900">{enr.schoolYear}</span>
                        <span className="mx-2 text-stone-300">·</span>
                        <span className="text-sage-800">{enr.classroomName}</span>
                        <span className="text-sage-700/70 ml-1">({enr.programName})</span>
                        {enr.notes && <p className="text-[11px] text-sage-700/80 mt-0.5">{enr.notes}</p>}
                      </div>
                      <div className="flex items-center gap-2">
                        {(enr.startDate || enr.endDate) && (
                          <span className="text-[11px] text-sage-700/70">
                            {enr.startDate ?? "—"} → {enr.endDate ?? "Present"}
                          </span>
                        )}
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            enr.status === "ACTIVE"
                              ? "bg-emerald-50 text-emerald-700"
                              : enr.status === "PROMOTED" || enr.status === "COMPLETED"
                              ? "bg-[#F8F4FC] text-[#481278]"
                              : "bg-stone-100 text-sage-700"
                          }`}
                        >
                          {enr.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Non-destructive Lifecycle Actions */}
              <div className="pt-2 border-t border-stone-100 flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] text-sage-700/80 flex items-center gap-1.5">
                  <Archive className="h-3.5 w-3.5 text-sage-700/70" />
                  Lifecycle Status: <strong className="text-sage-900">{detail.student.enrollmentStatus}</strong>
                </p>
                <div className="flex flex-wrap items-center gap-1.5">
                  {detail.student.enrollmentStatus === "ACTIVE" ? (
                    <>
                      <button
                        type="button"
                        disabled={updatingStatus}
                        onClick={() => void handleUpdateStudentStatus("ALUMNI")}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#5D1694]/25 bg-[#F8F4FC] px-2.5 py-1 text-[11px] font-semibold text-[#481278] hover:bg-[#5D1694] hover:text-white transition-colors disabled:opacity-50 cursor-pointer"
                      >
                        <GraduationCap className="h-3 w-3" />
                        Mark Alumni
                      </button>
                      <button
                        type="button"
                        disabled={updatingStatus}
                        onClick={() => void handleUpdateStudentStatus("WITHDRAWN")}
                        className="rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-[11px] font-medium text-sage-800 hover:bg-stone-100 disabled:opacity-50 cursor-pointer"
                      >
                        Mark Withdrawn
                      </button>
                      <button
                        type="button"
                        disabled={updatingStatus}
                        onClick={() => void handleUpdateStudentStatus("ARCHIVED")}
                        className="rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1 text-[11px] font-medium text-sage-800 hover:bg-stone-200 disabled:opacity-50 cursor-pointer"
                      >
                        Archive
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={updatingStatus}
                      onClick={() => void handleUpdateStudentStatus("ACTIVE")}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Reactivate to Active Roster
                    </button>
                  )}
                </div>
              </div>
              </div>
            </section>

            {/* Student Multi-Space Observation Timeline */}
            <section className="rounded-2xl bg-white border border-stone-200 overflow-hidden">
              <div className="editorial-band-purple px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-sage-900">
                  Observations Timeline ({detail.observations.length})
                </h2>
                <button
                  type="button"
                  onClick={() => onAddObservation(detail.student.id)}
                  className="no-print inline-flex items-center gap-1.5 rounded-xl bg-[#5D1694] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#481278] cursor-pointer"
                >
                  <PenSquare className="h-3.5 w-3.5" />
                  New Observation
                </button>
              </div>
              <div className="p-5 space-y-3">
              {detail.observations.length === 0 ? (
                <div className="rounded-xl bg-stone-50 border border-stone-200 p-4 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm text-sage-700/80">No observations logged for this child yet.</p>
                  <button
                    type="button"
                    onClick={() => onAddObservation(detail.student.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#EDD015] px-3 py-1.5 text-xs font-semibold text-[#26133B] hover:bg-[#EBD859] cursor-pointer"
                  >
                    <PenSquare className="h-3.5 w-3.5" />
                    Log First Observation
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {detail.observations.map((obs) => (
                    <div key={obs.id} className="rounded-xl border border-stone-200 p-3.5 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              obs.visibility === "PUBLISHED"
                                ? "bg-emerald-50 text-emerald-700"
                                : obs.visibility === "DRAFT_PARENTS"
                                ? "bg-sky-50 text-sky-700"
                                : "bg-stone-100 text-sage-700"
                            }`}
                          >
                            {obs.visibility === "PUBLISHED"
                              ? "Shared with Parents"
                              : obs.visibility === "DRAFT_PARENTS"
                              ? "Draft for Parents"
                              : "Internal Guide Note"}
                          </span>
                          {obs.lesson ? (
                            <span className="rounded-full bg-sage-100 text-sage-800 px-2 py-0.5 text-[11px]">
                              {obs.lesson.title}
                            </span>
                          ) : (
                            <span className="rounded-full bg-terracotta-100 text-[#481278] px-2 py-0.5 text-[11px] font-medium">
                              General Observation
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          {obs.visibility !== "PUBLISHED" ? (
                            <button
                              type="button"
                              disabled={updatingObsId === obs.id}
                              onClick={() => void handleSetObsVisibility(obs.id, "PUBLISHED")}
                              className="no-print inline-flex items-center gap-1 rounded-full bg-[#5D1694] px-2.5 py-0.5 text-[10px] font-semibold text-white hover:bg-[#481278] disabled:opacity-50 cursor-pointer"
                            >
                              <Send className="h-2.5 w-2.5" />
                              {updatingObsId === obs.id ? "Saving..." : "Publish to Parents"}
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={updatingObsId === obs.id}
                              onClick={() => void handleSetObsVisibility(obs.id, "INTERNAL")}
                              className="no-print inline-flex items-center gap-1 rounded-full border border-stone-200 bg-white px-2.5 py-0.5 text-[10px] font-medium text-sage-700 hover:bg-stone-100 disabled:opacity-50 cursor-pointer"
                            >
                              <Lock className="h-2.5 w-2.5" />
                              Make Internal
                            </button>
                          )}
                          <span className="text-sage-700/70">
                            {new Date(obs.observedAt).toLocaleDateString("en-US", {
                              month: "short",
                              day: "numeric",
                            })}
                          </span>
                        </div>
                      </div>
                      <p className="text-sm text-sage-900/85 leading-relaxed">{obs.body}</p>
                      {(obs.media ?? []).length > 0 && (
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                          {(obs.media ?? []).map((m) =>
                            m.mediaType === "VIDEO" ? (
                              <video
                                key={m.id}
                                src={m.url}
                                controls
                                className="rounded-xl w-full h-36 object-cover bg-black"
                              />
                            ) : (
                              <img
                                key={m.id}
                                src={m.url}
                                alt={m.caption ?? "Classroom observation photo"}
                                className="rounded-xl w-full h-36 object-cover border border-stone-200"
                              />
                            )
                          )}
                        </div>
                      )}
                      <div className="flex flex-wrap gap-1.5">
                        {obs.domains.map((domain) => (
                          <span
                            key={domain}
                            className="rounded-md bg-stone-100 px-2 py-0.5 text-[11px] font-medium text-sage-700"
                          >
                            {domain}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
              </div>
            </section>

            {/* Printable Conference & TEKS Report Builder Modal */}
            {showReportModal && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#26133B]/45 backdrop-blur-xs p-4">
                <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white border border-stone-200 border-t-4 border-t-[#EDD015] p-6 space-y-5 shadow-2xl print-container">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-sage-800">
                        Forbes Academy Montessori · Conference &amp; TEKS Report
                      </p>
                      <h2 className="text-xl font-semibold text-sage-900 mt-0.5">
                        {detail.student.firstName} {detail.student.lastName}
                      </h2>
                      <p className="text-xs text-sage-700">
                        {detail.student.classroomName} · Generated{" "}
                        {new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 no-print">
                      <button
                        type="button"
                        onClick={() => window.print()}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-sage-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sage-700 cursor-pointer"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        Print / PDF
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowReportModal(false)}
                        className="rounded-lg p-1 text-sage-700 hover:bg-stone-100 cursor-pointer"
                      >
                        <X className="h-5 w-5" />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-semibold uppercase tracking-wide text-sage-700">
                        Guide Narrative Draft (Private, On-Server Synthesis — Review &amp; Edit)
                      </label>
                      <button
                        type="button"
                        onClick={() => void openConferenceReport()}
                        className="text-[11px] font-semibold text-sage-800 underline no-print cursor-pointer"
                      >
                        Regenerate Draft
                      </button>
                    </div>
                    {generatingReport ? (
                      <p className="text-xs text-sage-700 py-4">Synthesizing Montessori observations &amp; mastery...</p>
                    ) : (
                      <textarea
                        rows={8}
                        value={reportDraft}
                        onChange={(e) => setReportDraft(e.target.value)}
                        className="w-full rounded-xl bg-stone-50 border border-stone-200 p-3 text-sm leading-relaxed text-sage-900"
                      />
                    )}
                  </div>

                  {detail.teksCoverage.length > 0 && (
                    <div className="space-y-2">
                      <h3 className="text-xs font-semibold uppercase tracking-wide text-sage-700">
                        Texas TEKS Alignment Summary
                      </h3>
                      <div className="border border-stone-200 rounded-xl divide-y divide-stone-100 text-xs">
                        {detail.teksCoverage.map((std) => (
                          <div key={std.id} className="px-3 py-2 flex items-start justify-between gap-3">
                            <div>
                              <span className="font-mono font-semibold text-sage-900">{std.code}</span>
                              <span className="text-sage-700 ml-2">{std.description}</span>
                            </div>
                            <span className="font-semibold text-sage-800 shrink-0">{std.status}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </>
            );
          })()
        ) : null}
      </div>
    );
  }

  // Directory List View
  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-sage-900">Students</h1>
          <p className="text-sm text-sage-700/80">
            Add students &amp; families privately, or click any child for their full Breakdown Page and TEKS report.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative w-full sm:w-64">
            <Search className="h-4 w-4 text-sage-700/60 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search child, family, allergy..."
              className="w-full rounded-xl bg-white border border-stone-200 pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sage-800/30"
            />
          </div>
          <button
            type="button"
            onClick={() => void openAddStudentModal()}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-sage-800 px-4 py-2 text-sm font-medium text-white hover:bg-sage-700 shrink-0 cursor-pointer"
          >
            <UserPlus className="h-4 w-4" />
            Add Student
          </button>
        </div>
      </div>

      {/* Calm Active/Archived Tabs + Inline Sort + Quiet "More" Toggle */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              onClick={() => setRosterFilter("ACTIVE")}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                rosterFilter === "ACTIVE"
                  ? "bg-sage-800 text-stone-50"
                  : "text-sage-700 hover:bg-stone-200/60"
              }`}
            >
              Active ({students.length})
            </button>
            <button
              type="button"
              onClick={() => setRosterFilter("ARCHIVED")}
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                rosterFilter === "ARCHIVED"
                  ? "bg-sage-800 text-stone-50"
                  : "text-sage-700 hover:bg-stone-200/60"
              }`}
            >
              <Archive className="h-3 w-3" />
              Archived
            </button>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={studentSort}
              onChange={(e) => setStudentSort(e.target.value as typeof studentSort)}
              aria-label="Sort students"
              className="rounded-lg bg-white border border-stone-200 px-2.5 py-1.5 text-xs text-sage-800"
            >
              <option value="first_asc">Sort: A–Z</option>
              <option value="last_asc">Sort: Last name</option>
              <option value="age_asc">Sort: Youngest</option>
              <option value="age_desc">Sort: Oldest</option>
              <option value="mastered_desc">Sort: Most mastered</option>
              <option value="classroom">Sort: Classroom</option>
            </select>

            <button
              type="button"
              onClick={() => setShowStudentFilters((prev) => !prev)}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                showStudentFilters || activeStudentFilterCount > 0
                  ? "bg-[#F8F4FC] border-[#5D1694]/30 text-[#481278]"
                  : "bg-white border-stone-200 text-sage-700 hover:bg-stone-50"
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              More
              {activeStudentFilterCount > 0 && (
                <span className="rounded-full bg-[#5D1694] text-white px-1.5 text-[10px] font-bold">
                  {activeStudentFilterCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {showStudentFilters && (
          <section className="rounded-2xl bg-white border border-stone-200 p-3.5 flex flex-wrap items-center gap-3">
            <select
              value={studentClassroomFilter}
              onChange={(e) => setStudentClassroomFilter(e.target.value)}
              aria-label="Filter by classroom"
              className="rounded-xl bg-stone-50 border border-stone-200 px-3 py-1.5 text-xs text-sage-900"
            >
              <option value="">All classrooms</option>
              {classrooms.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {cls.name}
                </option>
              ))}
            </select>

            <label className="inline-flex items-center gap-1.5 text-xs text-sage-800 cursor-pointer">
              <input
                type="checkbox"
                checked={allergyOnly}
                onChange={(e) => setAllergyOnly(e.target.checked)}
                className="rounded border-stone-300 text-[#5D1694]"
              />
              Allergy alerts only
            </label>

            <label className="inline-flex items-center gap-1.5 text-xs text-sage-800 cursor-pointer">
              <input
                type="checkbox"
                checked={needsLessonsOnly}
                onChange={(e) => setNeedsLessonsOnly(e.target.checked)}
                className="rounded border-stone-300 text-[#5D1694]"
              />
              No lessons assigned yet
            </label>

            {(activeStudentFilterCount > 0 || searchQuery.trim() || studentSort !== "first_asc") && (
              <button
                type="button"
                onClick={resetStudentFilters}
                className="ml-auto text-xs font-medium text-[#5D1694] hover:underline cursor-pointer"
              >
                Reset
              </button>
            )}
          </section>
        )}
      </div>

      {loadingArchived && rosterFilter === "ARCHIVED" ? (
        <div className="rounded-2xl bg-white border border-stone-200 p-8 text-center text-sm text-sage-700">
          Loading archived &amp; alumni student records...
        </div>
      ) : filteredStudents.length === 0 ? (
        <div className="rounded-2xl bg-white border border-stone-200 p-10 text-center space-y-3">
          <p className="text-base font-semibold text-sage-900">
            {rosterFilter === "ARCHIVED"
              ? "No archived or alumni students yet"
              : "No students added yet"}
          </p>
          <p className="text-sm text-sage-700/80 max-w-md mx-auto">
            {rosterFilter === "ARCHIVED"
              ? "When a child graduates or withdraws, mark them as Alumni or Archived from their Student Breakdown Page to keep their records safe forever."
              : "Click Add Student to enter your Forbes Academy students and families directly into your private Cloudflare database."}
          </p>
          {rosterFilter === "ACTIVE" && (
            <button
              type="button"
              onClick={() => void openAddStudentModal()}
              className="inline-flex items-center gap-2 rounded-xl bg-sage-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sage-700 cursor-pointer"
            >
              <UserPlus className="h-4 w-4" />
              Add Your First Student
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {rosterFilter === "ACTIVE" && (
            <div className="rounded-xl bg-white border border-stone-200 px-4 py-2.5">
              <button
                type="button"
                onClick={() => {
                  setShowComposition((v) => !v);
                  markCompSeen();
                }}
                className="w-full flex items-center justify-between text-xs font-semibold text-sage-800 cursor-pointer"
              >
                <span className="inline-flex items-center">
                  Class Composition (OE 2) · {students.length} Active
                  {isCompNew && <NewBadge />}
                </span>
                <span className="text-[#5D1694]">{showComposition ? "Hide" : "Show"}</span>
              </button>
              {showComposition && (
                <div className="mt-2.5 pt-2.5 border-t border-stone-100 grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
                  {(() => {
                    const buckets: Record<string, number> = {
                      "< 18m": 0,
                      "18–36m": 0,
                      "3–4 yrs": 0,
                      "4–5 yrs": 0,
                      "5–6+ yrs": 0,
                    };
                    const genders: Record<string, number> = {};
                    const nowMs = Date.now();
                    for (const s of students) {
                      if (s.dateOfBirth) {
                        const months = (nowMs - new Date(`${s.dateOfBirth}T12:00:00`).getTime()) / (1000 * 60 * 60 * 24 * 30.4375);
                        if (months < 18) buckets["< 18m"] += 1;
                        else if (months < 36) buckets["18–36m"] += 1;
                        else if (months < 48) buckets["3–4 yrs"] += 1;
                        else if (months < 60) buckets["4–5 yrs"] += 1;
                        else buckets["5–6+ yrs"] += 1;
                      }
                      const g = s.gender?.trim() || "Unspecified";
                      genders[g] = (genders[g] ?? 0) + 1;
                    }
                    return (
                      <>
                        {Object.entries(buckets).map(([lbl, cnt]) => (
                          <div key={lbl} className="rounded-lg bg-stone-50 px-2.5 py-1.5 text-center">
                            <p className="text-[10px] text-sage-700">{lbl}</p>
                            <p className="font-bold text-sage-900">{cnt}</p>
                          </div>
                        ))}
                        <div className="col-span-2 sm:col-span-5 text-[11px] text-sage-700 pt-1">
                          <strong>Gender breakdown:</strong>{" "}
                          {Object.entries(genders)
                            .map(([k, v]) => `${k}: ${v}`)
                            .join(" · ")}
                        </div>
                      </>
                    );
                  })()}
                </div>
              )}
            </div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filteredStudents.map((stu) => {
            const total =
              stu.progressCounts.planned +
              stu.progressCounts.presented +
              stu.progressCounts.practiced +
              stu.progressCounts.mastered +
              stu.progressCounts.review;
            const stuTheme = getProfileTheme(stu.customFields.profile_theme);
            const stuBday = getStudentBirthdayInfo(stu.dateOfBirth);
            return (
              <button
                key={stu.id}
                type="button"
                onClick={() => onSelectStudent(stu.id)}
                className="text-left rounded-2xl bg-white border border-stone-200 p-4 hover:border-sage-800/40 hover:shadow-xs transition-all space-y-3 cursor-pointer"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {stu.avatarUrl ? (
                      <img
                        src={stu.avatarUrl}
                        alt={`${stu.preferredName} portrait`}
                        className={`h-11 w-11 rounded-full object-cover shrink-0 ${stuTheme.ringClass}`}
                      />
                    ) : (
                      <div
                        className={`h-11 w-11 rounded-full ${stuTheme.avatarBgClass} ${stuTheme.avatarTextClass} ${stuTheme.ringClass} font-semibold flex items-center justify-center shrink-0`}
                      >
                        {stu.firstName[0]}
                        {stu.lastName[0]}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1">
                        {stu.enrollmentStatus !== "ACTIVE" && (
                          <span className="inline-block mb-0.5 rounded-full bg-[#EDD015]/35 text-[#26133B] px-2 py-0.5 text-[10px] font-semibold">
                            {stu.enrollmentStatus}
                          </span>
                        )}
                        {stuBday && (
                          <span className="inline-flex items-center gap-1 mb-0.5 rounded-full bg-[#FDF7CC] border border-[#EDD015] text-[#481278] px-2 py-0.5 text-[10px] font-semibold">
                            <Cake className="h-2.5 w-2.5" />
                            {stuBday.isToday ? `Turns ${stuBday.turningAge} today!` : `${stuBday.label}`}
                          </span>
                        )}
                      </div>
                      <p className="font-semibold text-sage-900 truncate">
                        {stu.firstName} {stu.lastName}
                      </p>
                      <p className="text-xs text-sage-700/80 truncate">
                        {stu.classroomName} · {stu.curriculumFramework}
                        {stu.dateOfBirth ? ` · ${calculateAge(stu.dateOfBirth)}` : ""}
                      </p>
                    </div>
                  </div>
                  {stu.allergyMedicalAlerts && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 text-amber-900 px-2 py-0.5 text-[10px] font-semibold shrink-0">
                      <AlertTriangle className="h-3 w-3" />
                      Alert
                    </span>
                  )}
                </div>

                {stu.allergyMedicalAlerts && (
                  <p className="text-xs text-amber-900 bg-amber-50 rounded-lg px-2.5 py-1.5 border border-amber-200/70">
                    {stu.allergyMedicalAlerts}
                  </p>
                )}

                <div className="flex items-center justify-between text-xs text-sage-700">
                  <span>{stu.householdName}</span>
                  <span className="font-medium text-sage-800">
                    {stu.progressCounts.mastered} mastered / {total} tracked →
                  </span>
                </div>
              </button>
            );
          })}
        </div>
        </div>
      )}

      {/* Add Student Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#26133B]/45 backdrop-blur-xs p-4">
          <form
            onSubmit={(e) => void handleCreateStudent(e)}
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-white border border-stone-200 border-t-4 border-t-[#EDD015] p-5 sm:p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-sage-900">Add Student &amp; Family</h2>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="rounded-lg p-1 text-sage-700 hover:bg-stone-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                value={newFirstName}
                onChange={(e) => setNewFirstName(e.target.value)}
                placeholder="First name *"
                className="rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-sm"
              />
              <input
                type="text"
                required
                value={newLastName}
                onChange={(e) => setNewLastName(e.target.value)}
                placeholder="Last name *"
                className="rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-sm"
              />
              <input
                type="text"
                value={newPreferredName}
                onChange={(e) => setNewPreferredName(e.target.value)}
                placeholder="Preferred name (optional)"
                className="rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-sm"
              />
              <input
                type="date"
                value={newDob}
                onChange={(e) => setNewDob(e.target.value)}
                className="rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-sm"
              />
              <select
                value={newGender}
                onChange={(e) => setNewGender(e.target.value)}
                aria-label="Gender"
                className="sm:col-span-2 rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-sm"
              >
                <option value="">Gender (optional — for Class Composition OE 2)</option>
                <option value="Female">Female</option>
                <option value="Male">Male</option>
                <option value="Other / Unspecified">Other / Unspecified</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wide text-sage-700 mb-1">
                Classroom
              </label>
              <select
                value={newClassroomId}
                onChange={(e) => setNewClassroomId(e.target.value)}
                className="w-full rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-sm"
              >
                <option value="">Unassigned</option>
                {classrooms.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    {cls.name} ({cls.curriculumFramework})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2 border-t border-stone-200 pt-3">
              <div className="flex items-center gap-3 text-xs font-semibold text-sage-800">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    checked={householdMode === "new"}
                    onChange={() => setHouseholdMode("new")}
                  />
                  New Family Household
                </label>
                {households.length > 0 && (
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      checked={householdMode === "existing"}
                      onChange={() => setHouseholdMode("existing")}
                    />
                    Link to Existing Family (Sibling)
                  </label>
                )}
              </div>

              {householdMode === "new" ? (
                <div className="space-y-3">
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wide text-sage-700 mb-1">
                      Household / Family Label
                    </label>
                    <input
                      type="text"
                      value={newFamilyName}
                      onChange={(e) => setNewFamilyName(e.target.value)}
                      placeholder="e.g., Garcia / Chen Family (auto-filled from parent last names if blank)"
                      className="w-full rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-sm"
                    />
                    <p className="mt-1 text-[11px] text-sage-700/80">
                      Parents and children can have different last names — both parents link to this household.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-2 rounded-xl bg-stone-50/70 border border-stone-200 p-3">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-sage-800">
                        Parent / Guardian 1
                      </p>
                      <input
                        type="text"
                        value={newParent1Name}
                        onChange={(e) => setNewParent1Name(e.target.value)}
                        placeholder="Full name (First & Last)"
                        className="w-full rounded-lg bg-white border border-stone-200 px-3 py-2 text-sm"
                      />
                      <input
                        type="email"
                        value={newFamilyEmail}
                        onChange={(e) => setNewFamilyEmail(e.target.value)}
                        placeholder="Email address"
                        className="w-full rounded-lg bg-white border border-stone-200 px-3 py-2 text-sm"
                      />
                      <input
                        type="tel"
                        value={newFamilyPhone}
                        onChange={(e) => setNewFamilyPhone(e.target.value)}
                        placeholder="Phone number"
                        className="w-full rounded-lg bg-white border border-stone-200 px-3 py-2 text-sm"
                      />
                    </div>
                    <div className="space-y-2 rounded-xl bg-stone-50/70 border border-stone-200 p-3">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-sage-800">
                        Parent / Guardian 2 (Optional)
                      </p>
                      <input
                        type="text"
                        value={newParent2Name}
                        onChange={(e) => setNewParent2Name(e.target.value)}
                        placeholder="Full name (First & Last)"
                        className="w-full rounded-lg bg-white border border-stone-200 px-3 py-2 text-sm"
                      />
                      <input
                        type="email"
                        value={newParent2Email}
                        onChange={(e) => setNewParent2Email(e.target.value)}
                        placeholder="Email address"
                        className="w-full rounded-lg bg-white border border-stone-200 px-3 py-2 text-sm"
                      />
                      <input
                        type="tel"
                        value={newParent2Phone}
                        onChange={(e) => setNewParent2Phone(e.target.value)}
                        placeholder="Phone number"
                        className="w-full rounded-lg bg-white border border-stone-200 px-3 py-2 text-sm"
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <select
                  value={existingHouseholdId}
                  onChange={(e) => setExistingHouseholdId(e.target.value)}
                  className="w-full rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-sm"
                >
                  {households.map((hh) => {
                    const guardians = [hh.primaryGuardianName, hh.secondaryGuardianName]
                      .filter(Boolean)
                      .join(" & ");
                    return (
                      <option key={hh.id} value={hh.id}>
                        {hh.familyName}
                        {guardians ? ` — ${guardians}` : ""}
                        {hh.primaryEmail ? ` (${hh.primaryEmail})` : ""}
                      </option>
                    );
                  })}
                </select>
              )}
            </div>

            <div className="space-y-2.5 border-t border-stone-200 pt-3">
              <input
                type="text"
                value={newAllergy}
                onChange={(e) => setNewAllergy(e.target.value)}
                placeholder="Allergy / Medical Alert (optional — shown prominently)"
                className="w-full rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-sm"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={newExtendedDay}
                  onChange={(e) => setNewExtendedDay(e.target.value)}
                  placeholder="Extended Day schedule (optional)"
                  className="rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  value={newPickup}
                  onChange={(e) => setNewPickup(e.target.value)}
                  placeholder="Authorized pickups (optional)"
                  className="rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-sm"
                />
              </div>
            </div>

            {addError && (
              <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
                {addError}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="rounded-xl border border-stone-200 px-4 py-2 text-sm text-sage-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creatingStudent}
                className="rounded-xl bg-sage-800 px-4 py-2 text-sm font-semibold text-white hover:bg-sage-700 disabled:opacity-50 cursor-pointer"
              >
                {creatingStudent ? "Adding..." : "Save Student"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
