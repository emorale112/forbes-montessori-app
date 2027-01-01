import { useEffect, useState } from "react";
import {
  Activity,
  CheckCircle2,
  Copy,
  Database,
  Download,
  Mail,
  Pencil,
  Plus,
  Save,
  Settings,
  Shield,
  Sparkles,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import type {
  AuthUser,
  Classroom,
  HouseholdSummary,
  ManagedUser,
  Program,
  UserRole,
} from "../types.ts";

interface SettingsViewProps {
  currentUser: AuthUser;
  classrooms: Classroom[];
  programs: Program[];
  uiTheme?: "editorial" | "classic";
  onToggleUiTheme?: (theme: "editorial" | "classic") => void;
  onUpdated: () => void;
  onOpenActivity?: () => void;
}

const FRAMEWORKS = ["AMI", "NAMC", "HYBRID"] as const;

export function SettingsView({
  currentUser,
  classrooms,
  programs,
  uiTheme = "editorial",
  onToggleUiTheme,
  onUpdated,
  onOpenActivity,
}: SettingsViewProps) {
  const isAdmin = currentUser.role === "ADMIN";

  // Classroom state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editProgramId, setEditProgramId] = useState("");
  const [editFramework, setEditFramework] = useState("AMI");
  const [editCapacity, setEditCapacity] = useState("");
  const [editRatio, setEditRatio] = useState("");

  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState("");
  const [newProgramId, setNewProgramId] = useState(programs[0]?.id ?? "");
  const [newFramework, setNewFramework] = useState("AMI");
  const [newCapacity, setNewCapacity] = useState("");
  const [newRatio, setNewRatio] = useState("");

  const [saving, setSaving] = useState(false);
  const [confirmDeleteClassroomId, setConfirmDeleteClassroomId] = useState<string | null>(null);
  const [deletingClassroomId, setDeletingClassroomId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "ok" | "error"; text: string } | null>(null);

  // User management state (ADMIN only)
  const [managedUsers, setManagedUsers] = useState<ManagedUser[]>([]);
  const [households, setHouseholds] = useState<HouseholdSummary[]>([]);
  const [showAddUser, setShowAddUser] = useState(false);
  const [userFullName, setUserFullName] = useState("");
  const [userEmail, setUserEmail] = useState("");
  const [userRole, setUserRole] = useState<UserRole>("GUIDE");
  const [userHouseholdId, setUserHouseholdId] = useState("");
  const [userDefaultClassroomId, setUserDefaultClassroomId] = useState("");
  const [userFeedback, setUserFeedback] = useState<{ type: "ok" | "error"; text: string } | null>(
    null
  );
  const [userSaving, setUserSaving] = useState(false);
  const [latestInvite, setLatestInvite] = useState<{
    email: string;
    inviteUrl: string;
    emailSent: boolean;
    emailReason?: string;
  } | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [resendingId, setResendingId] = useState<string | null>(null);
  const [confirmClearDemo, setConfirmClearDemo] = useState(false);
  const [clearingDemo, setClearingDemo] = useState(false);
  const [demoFeedback, setDemoFeedback] = useState<{ type: "ok" | "error"; text: string } | null>(
    null
  );

  const programMap = new Map(programs.map((p) => [p.id, p]));
  const householdMap = new Map(households.map((h) => [h.id, h]));

  async function loadUsers() {
    if (!isAdmin) return;
    const res = await fetch("/api/users");
    if (!res.ok) return;
    const data = (await res.json()) as {
      users: ManagedUser[];
      households: HouseholdSummary[];
    };
    setManagedUsers(data.users);
    setHouseholds(data.households);
    if (!userHouseholdId && data.households[0]) {
      setUserHouseholdId(data.households[0].id);
    }
  }

  useEffect(() => {
    void loadUsers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin]);

  function startEdit(cls: Classroom) {
    setEditingId(cls.id);
    setEditName(cls.name);
    setEditProgramId(cls.programId);
    setEditFramework(cls.curriculumFramework);
    setEditCapacity(cls.capacity !== null ? String(cls.capacity) : "");
    setEditRatio(cls.ratioTarget !== null ? String(cls.ratioTarget) : "");
    setFeedback(null);
  }

  async function saveEdit(id: string) {
    if (!editName.trim()) {
      setFeedback({ type: "error", text: "Classroom name cannot be empty." });
      return;
    }
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/classrooms/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editName.trim(),
          programId: editProgramId,
          curriculumFramework: editFramework,
          capacity: editCapacity.trim() ? Number(editCapacity) : null,
          ratioTarget: editRatio.trim() ? Number(editRatio) : null,
        }),
      });
      if (!res.ok) {
        const err = (await res.json()) as { error?: string };
        throw new Error(err.error ?? "Failed to update classroom");
      }
      setEditingId(null);
      setFeedback({ type: "ok", text: `Updated classroom "${editName.trim()}".` });
      onUpdated();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Could not save changes",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleAddClassroom(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim() || !newProgramId) {
      setFeedback({ type: "error", text: "Please provide a classroom name and program." });
      return;
    }
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/classrooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName.trim(),
          programId: newProgramId,
          curriculumFramework: newFramework,
          capacity: newCapacity.trim() ? Number(newCapacity) : null,
          ratioTarget: newRatio.trim() ? Number(newRatio) : null,
        }),
      });
      if (!res.ok) {
        const err = (await res.json()) as { error?: string };
        throw new Error(err.error ?? "Failed to add classroom");
      }
      setFeedback({ type: "ok", text: `Added classroom "${newName.trim()}".` });
      setNewName("");
      setNewCapacity("");
      setNewRatio("");
      setShowAddForm(false);
      onUpdated();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Could not add classroom",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteClassroom(cls: Classroom) {
    setDeletingClassroomId(cls.id);
    setFeedback(null);
    try {
      const res = await fetch(`/api/classrooms/${encodeURIComponent(cls.id)}`, {
        method: "DELETE",
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error ?? "Could not delete classroom.");
      }
      setConfirmDeleteClassroomId(null);
      setFeedback({
        type: "ok",
        text: `Deleted "${cls.name}". Any assigned students are now marked Unassigned and remain safely preserved.`,
      });
      onUpdated();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Could not delete classroom.",
      });
    } finally {
      setDeletingClassroomId(null);
    }
  }

  async function handleAddUser(e: React.FormEvent) {
    e.preventDefault();
    setUserFeedback(null);
    setLatestInvite(null);
    setCopiedInvite(false);
    setUserSaving(true);
    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: userFullName.trim(),
          email: userEmail.trim(),
          role: userRole,
          householdId: userRole === "PARENT" ? userHouseholdId : null,
          defaultClassroomId: userRole === "PARENT" ? null : userDefaultClassroomId || null,
          sendInvite: true,
        }),
      });
      const data = (await res.json()) as {
        inviteUrl?: string | null;
        emailSent?: boolean;
        emailReason?: string;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error ?? "Could not create user.");
      }
      if (data.inviteUrl) {
        setLatestInvite({
          email: userEmail.trim(),
          inviteUrl: data.inviteUrl,
          emailSent: Boolean(data.emailSent),
          emailReason: data.emailReason,
        });
      }
      setUserFeedback({
        type: "ok",
        text: data.emailSent
          ? `Account created and branded invite email sent to ${userEmail.trim()}!`
          : `Account created for ${userEmail.trim()}. Copy the one-time invite link below to share.`,
      });
      setUserFullName("");
      setUserEmail("");
      setUserDefaultClassroomId("");
      setShowAddUser(false);
      await loadUsers();
    } catch (err) {
      setUserFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Could not create user.",
      });
    } finally {
      setUserSaving(false);
    }
  }

  async function handleResendInvite(target: ManagedUser) {
    setUserFeedback(null);
    setLatestInvite(null);
    setCopiedInvite(false);
    setResendingId(target.id);
    try {
      const res = await fetch(`/api/users/${encodeURIComponent(target.id)}/resend-invite`, {
        method: "POST",
      });
      const data = (await res.json()) as {
        inviteUrl?: string;
        emailSent?: boolean;
        emailReason?: string;
        error?: string;
      };
      if (!res.ok || !data.inviteUrl) {
        throw new Error(data.error ?? "Could not generate a new invite link.");
      }
      setLatestInvite({
        email: target.email,
        inviteUrl: data.inviteUrl,
        emailSent: Boolean(data.emailSent),
        emailReason: data.emailReason,
      });
      setUserFeedback({
        type: "ok",
        text: data.emailSent
          ? `Fresh invite email sent to ${target.email}!`
          : `Fresh 48-hour invite link generated for ${target.email}.`,
      });
    } catch (err) {
      setUserFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Resend failed",
      });
    } finally {
      setResendingId(null);
    }
  }

  async function copyInviteLink(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedInvite(true);
    } catch {
      setCopiedInvite(false);
    }
  }

  async function handleClearDemoData() {
    setClearingDemo(true);
    setDemoFeedback(null);
    try {
      const res = await fetch("/api/admin/clear-demo-data", { method: "POST" });
      const data = (await res.json()) as {
        cleared?: { students: number; observations: number; households: number };
        error?: string;
      };
      if (!res.ok) throw new Error(data.error ?? "Failed to clear demo data");
      setConfirmClearDemo(false);
      setDemoFeedback({
        type: "ok",
        text: `Cleared ${data.cleared?.students ?? 0} demo students, ${data.cleared?.observations ?? 0} demo observations, and ${data.cleared?.households ?? 0} unused demo families. Classrooms, curriculum, TEKS, and real records were kept intact.`,
      });
      await loadUsers();
      onUpdated();
    } catch (err) {
      setDemoFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Could not clear demo data",
      });
    } finally {
      setClearingDemo(false);
    }
  }

  async function updateUserHomeClassroom(target: ManagedUser, nextClassroomId: string) {
    setUserFeedback(null);
    const res = await fetch(`/api/users/${encodeURIComponent(target.id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ defaultClassroomId: nextClassroomId || null }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      setUserFeedback({ type: "error", text: data.error ?? "Could not update Home Classroom." });
      return;
    }
    const clsName = nextClassroomId
      ? classrooms.find((c) => c.id === nextClassroomId)?.name ?? "Selected room"
      : "All Classrooms";
    setUserFeedback({
      type: "ok",
      text: `${target.fullName}'s Home Classroom is now ${clsName}.`,
    });
    await loadUsers();
  }

  async function toggleUserActive(target: ManagedUser) {
    setUserFeedback(null);
    const res = await fetch(`/api/users/${encodeURIComponent(target.id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: !target.active }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      setUserFeedback({ type: "error", text: data.error ?? "Update failed" });
      return;
    }
    setUserFeedback({
      type: "ok",
      text: `${target.fullName} is now ${!target.active ? "active" : "disabled"}.`,
    });
    await loadUsers();
  }

  return (
    <div className="space-y-8">
      {/* Appearance & Layout Theme Toggle */}
      {onToggleUiTheme && (
        <section className="editorial-band-purple rounded-2xl bg-white border border-stone-200 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-sage-900 flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#5D1694]" />
              Appearance: Editorial Studio Design
            </h2>
            <p className="text-xs text-sage-700/85 max-w-2xl">
              {uiTheme === "editorial"
                ? "ON — Crisp white canvas, serif editorial greetings, and the 3-column Daily Overview dashboard with weekly activity chart, timeline, and tinted checklist cards."
                : "OFF — Classic Forbes Academy soft lavender canvas and compact 3-tab Classroom Hub."}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={uiTheme === "editorial"}
            onClick={() => onToggleUiTheme(uiTheme === "editorial" ? "classic" : "editorial")}
            className="inline-flex items-center gap-2.5 shrink-0 cursor-pointer"
          >
            <span className="text-xs font-semibold text-sage-800">
              {uiTheme === "editorial" ? "ON" : "OFF"}
            </span>
            <span
              className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors ${
                uiTheme === "editorial" ? "bg-[#5D1694]" : "bg-stone-300"
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition-transform ${
                  uiTheme === "editorial" ? "translate-x-6" : "translate-x-1"
                }`}
              />
            </span>
          </button>
        </section>
      )}

      {/* Classrooms Section */}
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold text-sage-900 flex items-center gap-2">
              <Settings className="h-5 w-5 text-sage-800" />
              Settings &amp; Classrooms
            </h1>
            <p className="text-sm text-sage-700/80">
              Rename, configure, or add Forbes Academy classrooms, programs, curriculum frameworks, and ratios.
            </p>
          </div>
          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                if (!newProgramId && programs[0]) setNewProgramId(programs[0].id);
                setShowAddForm((prev) => !prev);
                setFeedback(null);
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-sage-800 px-4 py-2.5 text-sm font-medium text-stone-50 hover:bg-sage-700 shrink-0 cursor-pointer"
            >
              {showAddForm ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              {showAddForm ? "Close" : "Add Classroom"}
            </button>
          )}
        </div>

        {feedback && (
          <div
            className={`rounded-xl px-4 py-2.5 text-xs font-medium flex items-center gap-2 ${
              feedback.type === "ok"
                ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                : "bg-red-50 text-red-700 border border-red-200"
            }`}
          >
            {feedback.type === "ok" && <CheckCircle2 className="h-4 w-4 shrink-0" />}
            {feedback.text}
          </div>
        )}

        {isAdmin && showAddForm && (
          <form
            onSubmit={(e) => void handleAddClassroom(e)}
            className="rounded-2xl bg-white border border-stone-200 p-5 space-y-4 shadow-xs"
          >
            <h2 className="text-sm font-semibold text-sage-900">New Classroom</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wide text-sage-700 mb-1">
                  Classroom Name
                </label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g., Willow Primary"
                  className="w-full rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wide text-sage-700 mb-1">
                  Program
                </label>
                <select
                  value={newProgramId}
                  onChange={(e) => setNewProgramId(e.target.value)}
                  className="w-full rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-sm"
                >
                  {programs.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.ageRange})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wide text-sage-700 mb-1">
                  Curriculum Framework
                </label>
                <select
                  value={newFramework}
                  onChange={(e) => setNewFramework(e.target.value)}
                  className="w-full rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-sm"
                >
                  {FRAMEWORKS.map((fw) => (
                    <option key={fw} value={fw}>
                      {fw}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wide text-sage-700 mb-1">
                  Capacity (optional)
                </label>
                <input
                  type="number"
                  min={1}
                  value={newCapacity}
                  onChange={(e) => setNewCapacity(e.target.value)}
                  placeholder="e.g., 24"
                  className="w-full rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wide text-sage-700 mb-1">
                  Ratio Target (optional)
                </label>
                <input
                  type="number"
                  min={1}
                  value={newRatio}
                  onChange={(e) => setNewRatio(e.target.value)}
                  placeholder="e.g., 12"
                  className="w-full rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-xl bg-sage-800 px-4 py-2 text-sm font-medium text-stone-50 hover:bg-sage-700 disabled:opacity-50 cursor-pointer"
              >
                <Save className="h-4 w-4" />
                {saving ? "Adding..." : "Create Classroom"}
              </button>
            </div>
          </form>
        )}

        <section className="space-y-3">
          {classrooms.map((cls) => {
            const isEditing = isAdmin && editingId === cls.id;
            const program = programMap.get(cls.programId);

            if (isEditing) {
              return (
                <div
                  key={cls.id}
                  className="rounded-2xl bg-white border-2 border-sage-800/30 p-5 space-y-4 shadow-xs"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold uppercase tracking-wide text-sage-700 mb-1">
                        Classroom Name
                      </label>
                      <input
                        type="text"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="w-full rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold uppercase tracking-wide text-sage-700 mb-1">
                        Program
                      </label>
                      <select
                        value={editProgramId}
                        onChange={(e) => setEditProgramId(e.target.value)}
                        className="w-full rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-sm"
                      >
                        {programs.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} ({p.ageRange})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold uppercase tracking-wide text-sage-700 mb-1">
                        Curriculum Framework
                      </label>
                      <select
                        value={editFramework}
                        onChange={(e) => setEditFramework(e.target.value)}
                        className="w-full rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-sm"
                      >
                        {FRAMEWORKS.map((fw) => (
                          <option key={fw} value={fw}>
                            {fw}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold uppercase tracking-wide text-sage-700 mb-1">
                        Capacity
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={editCapacity}
                        onChange={(e) => setEditCapacity(e.target.value)}
                        placeholder="Optional"
                        className="w-full rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold uppercase tracking-wide text-sage-700 mb-1">
                        Ratio Target (students/guide)
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={editRatio}
                        onChange={(e) => setEditRatio(e.target.value)}
                        placeholder="Optional"
                        className="w-full rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-sm"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="rounded-xl border border-stone-200 px-3.5 py-2 text-xs font-medium text-sage-800 hover:bg-stone-50 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void saveEdit(cls.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-sage-800 px-4 py-2 text-xs font-medium text-stone-50 hover:bg-sage-700 disabled:opacity-50 cursor-pointer"
                    >
                      <Save className="h-3.5 w-3.5" />
                      {saving ? "Saving..." : "Save"}
                    </button>
                  </div>
                </div>
              );
            }

            return (
              <div
                key={cls.id}
                className="rounded-2xl bg-white border border-stone-200 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-semibold text-sage-900">{cls.name}</h3>
                    <span className="rounded-full bg-sage-100 text-sage-800 px-2.5 py-0.5 text-[11px] font-semibold">
                      {cls.curriculumFramework}
                    </span>
                  </div>
                  <p className="text-xs text-sage-700/85">
                    {program ? `${program.name} (${program.ageRange})` : cls.programId}
                    {cls.capacity !== null ? ` · Capacity: ${cls.capacity}` : ""}
                    {cls.ratioTarget !== null ? ` · Target Ratio: 1:${cls.ratioTarget}` : ""}
                  </p>
                </div>
                {isAdmin && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmDeleteClassroomId(null);
                        startEdit(cls);
                      }}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs font-medium text-sage-900 hover:bg-sage-100 transition-colors cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit
                    </button>
                    {confirmDeleteClassroomId === cls.id ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={deletingClassroomId === cls.id}
                          onClick={() => void handleDeleteClassroom(cls)}
                          className="rounded-xl bg-red-600 px-3 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50 cursor-pointer"
                        >
                          {deletingClassroomId === cls.id ? "Deleting..." : "Confirm Delete"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteClassroomId(null)}
                          className="rounded-xl border border-stone-200 bg-white px-2.5 py-2 text-xs font-medium text-sage-800 cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteClassroomId(cls.id)}
                        aria-label={`Delete ${cls.name}`}
                        title="Delete classroom"
                        className="inline-flex items-center justify-center rounded-xl border border-red-200 bg-red-50 p-2 text-red-700 hover:bg-red-100 transition-colors cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </section>
      </div>

      {/* Team & Parent Accounts (ADMIN ONLY) */}
      {isAdmin && (
        <section className="space-y-4 pt-4 border-t border-stone-200">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold text-sage-900 flex items-center gap-2">
                <Shield className="h-5 w-5 text-sage-800" />
                Team &amp; Parent Accounts
              </h2>
              <p className="text-sm text-sage-700/80">
                Invite-only access. Create Lead Guide, Admin, or family-scoped Parent logins here.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setShowAddUser((prev) => !prev);
                setUserFeedback(null);
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-terracotta-500 px-4 py-2.5 text-sm font-medium text-white hover:opacity-90 shrink-0 cursor-pointer"
            >
              {showAddUser ? <X className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
              {showAddUser ? "Close" : "Add User"}
            </button>
          </div>

          {userFeedback && (
            <div
              className={`rounded-xl px-4 py-2.5 text-xs font-medium flex items-center gap-2 ${
                userFeedback.type === "ok"
                  ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                  : "bg-red-50 text-red-700 border border-red-200"
              }`}
            >
              {userFeedback.type === "ok" && <CheckCircle2 className="h-4 w-4 shrink-0" />}
              {userFeedback.text}
            </div>
          )}

          {latestInvite && (
            <div className="rounded-2xl bg-[#FDF7CC] border border-[#E0C304]/50 p-4 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-[#481278]">
                    {latestInvite.emailSent
                      ? `Invite emailed to ${latestInvite.email} (expires in 48 hrs)`
                      : `One-Time Invite Link for ${latestInvite.email} (expires in 48 hrs)`}
                  </p>
                  {!latestInvite.emailSent && latestInvite.emailReason && (
                    <p className="text-[11px] text-[#481278]/85 mt-0.5">{latestInvite.emailReason}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setLatestInvite(null)}
                  className="text-[#481278]/70 hover:text-[#481278] cursor-pointer"
                  aria-label="Dismiss invite link"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  readOnly
                  value={latestInvite.inviteUrl}
                  className="flex-1 rounded-xl bg-white border border-[#E0C304]/60 px-3 py-2 text-xs font-mono text-sage-900"
                />
                <button
                  type="button"
                  onClick={() => void copyInviteLink(latestInvite.inviteUrl)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-sage-800 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sage-700 shrink-0 cursor-pointer"
                >
                  <Copy className="h-3.5 w-3.5" />
                  {copiedInvite ? "Copied!" : "Copy Invite Link"}
                </button>
              </div>
            </div>
          )}

          {showAddUser && (
            <form
              onSubmit={(e) => void handleAddUser(e)}
              className="rounded-2xl bg-white border border-stone-200 p-5 space-y-3 shadow-xs"
            >
              <div>
                <h3 className="text-sm font-semibold text-sage-900">Invite Team Member or Parent</h3>
                <p className="text-xs text-sage-700/80 mt-0.5">
                  No password needed—they receive a secure 48-hour link to set their own password.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  value={userFullName}
                  onChange={(e) => setUserFullName(e.target.value)}
                  placeholder="Full name"
                  className="rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-sm"
                />
                <input
                  type="email"
                  required
                  value={userEmail}
                  onChange={(e) => setUserEmail(e.target.value)}
                  placeholder="Email address"
                  className="rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-sm"
                />
                <select
                  value={userRole}
                  onChange={(e) => setUserRole(e.target.value as UserRole)}
                  className="rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-sm"
                >
                  <option value="GUIDE">Lead / Assistant Guide</option>
                  <option value="PARENT">Parent / Guardian (Family-Scoped)</option>
                  <option value="ADMIN">Administrator</option>
                </select>
              </div>
              {(userRole === "GUIDE" || userRole === "ADMIN") && (
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wide text-sage-700 mb-1">
                    Home Classroom (Auto-selected on login)
                  </label>
                  <select
                    value={userDefaultClassroomId}
                    onChange={(e) => setUserDefaultClassroomId(e.target.value)}
                    className="w-full rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-sm"
                  >
                    <option value="">All Classrooms (no default)</option>
                    {classrooms.map((cls) => (
                      <option key={cls.id} value={cls.id}>
                        {cls.name} ({cls.curriculumFramework})
                      </option>
                    ))}
                  </select>
                </div>
              )}
              {userRole === "PARENT" && (
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wide text-sage-700 mb-1">
                    Linked Family Household (Parent sees ONLY this family)
                  </label>
                  <select
                    value={userHouseholdId}
                    onChange={(e) => setUserHouseholdId(e.target.value)}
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
                </div>
              )}
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={userSaving}
                  className="inline-flex items-center gap-2 rounded-xl bg-sage-800 px-4 py-2 text-sm font-medium text-stone-50 hover:bg-sage-700 disabled:opacity-50 cursor-pointer"
                >
                  <Mail className="h-4 w-4" />
                  {userSaving ? "Creating & Inviting..." : "Create & Send Invite"}
                </button>
              </div>
            </form>
          )}

          <div className="space-y-2.5">
            {managedUsers.map((u) => {
              const hh = u.householdId ? householdMap.get(u.householdId) : null;
              return (
                <div
                  key={u.id}
                  className="rounded-2xl bg-white border border-stone-200 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                >
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-sage-900">{u.fullName}</p>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          u.role === "ADMIN"
                            ? "bg-sage-800 text-stone-50"
                            : u.role === "GUIDE"
                            ? "bg-sage-100 text-sage-800"
                            : "bg-terracotta-100 text-terracotta-500"
                        }`}
                      >
                        {u.role}
                      </span>
                      {!u.active && (
                        <span className="rounded-full bg-red-50 text-red-700 px-2 py-0.5 text-[10px] font-semibold">
                          Disabled
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-sage-700/80">
                      {u.email}
                      {hh ? ` · Household: ${hh.familyName}` : ""}
                      {u.role === "GUIDE" ? " · Daily sign-in required (resets midnight CT)" : ""}
                    </p>
                    {(u.role === "GUIDE" || u.role === "ADMIN") && (
                      <div className="pt-1 flex items-center gap-2">
                        <label
                          htmlFor={`home-cls-${u.id}`}
                          className="text-[11px] font-medium text-sage-700"
                        >
                          Home Classroom:
                        </label>
                        <select
                          id={`home-cls-${u.id}`}
                          value={u.defaultClassroomId ?? ""}
                          onChange={(e) => void updateUserHomeClassroom(u, e.target.value)}
                          className="rounded-lg bg-stone-50 border border-stone-200 px-2 py-1 text-xs font-medium text-sage-900"
                        >
                          <option value="">All Classrooms</option>
                          {classrooms.map((cls) => (
                            <option key={cls.id} value={cls.id}>
                              {cls.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                  {u.id !== currentUser.id && (
                    <div className="flex items-center gap-2 shrink-0">
                      {u.active && (
                        <button
                          type="button"
                          disabled={resendingId === u.id}
                          onClick={() => void handleResendInvite(u)}
                          className="inline-flex items-center gap-1 rounded-xl border border-stone-200 bg-sage-100 px-3 py-1.5 text-xs font-medium text-sage-800 hover:bg-sage-800 hover:text-white disabled:opacity-50 transition-colors cursor-pointer"
                        >
                          <Mail className="h-3 w-3" />
                          {resendingId === u.id ? "Sending..." : "Resend Invite"}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void toggleUserActive(u)}
                        className="rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-medium text-sage-900 hover:bg-stone-100 cursor-pointer"
                      >
                        {u.active ? "Disable" : "Re-enable"}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}
      {/* Live Lead Activity Dashboard Shortcut (ADMIN ONLY) */}
      {isAdmin && onOpenActivity && (
        <section className="rounded-2xl bg-[#F8F4FC] border border-[#5D1694]/25 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#26133B] flex items-center gap-2">
              <Activity className="h-4 w-4 text-[#5D1694]" />
              Live Lead Activity Dashboard
            </h2>
            <p className="text-xs text-sage-700/85 mt-0.5">
              See real-time sign-ins, observations, lessons, attendance, care logs, medications, and parent messages across every classroom.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenActivity}
            className="rounded-xl bg-[#5D1694] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#481278] shrink-0 cursor-pointer"
          >
            Open Live Dashboard →
          </button>
        </section>
      )}

      {/* School Data Backup & Archiving (ADMIN ONLY) */}
      {isAdmin && (
        <section className="editorial-band-blue rounded-2xl bg-white border border-stone-200 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-sage-900 flex items-center gap-2">
              <Database className="h-4 w-4 text-[#5D1694]" />
              School Data Backup &amp; Archiving
            </h2>
            <p className="text-xs text-sage-700/85 mt-0.5 max-w-2xl">
              Download a full JSON snapshot of all programs, classrooms, families, students, enrollment history, lessons, TEKS alignments, observations, attendance, care logs, medications, newsletters, and messages. (Password hashes and session tokens are excluded.) Cloudflare D1 also retains automatic 30-day point-in-time Time Travel backups.
            </p>
          </div>
          <a
            href="/api/admin/backup.json"
            download
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#5D1694] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#481278] shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            Download Full School Backup (JSON)
          </a>
        </section>
      )}

      {/* Demo Data Cleanup (ADMIN ONLY) */}
      {isAdmin && (
        <section className="rounded-2xl bg-white border border-red-200/80 p-5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-sage-900 flex items-center gap-2">
                <Trash2 className="h-4 w-4 text-red-600" />
                Clear Synthetic Demo Data
              </h2>
              <p className="text-xs text-sage-700/85 mt-0.5 max-w-2xl">
                Removes the 8 pretend demo students, 6 demo observations, and unused demo families so you can enter your real students cleanly. <strong>Your classrooms, Montessori curriculum, TEKS catalog, user accounts, and any real students you added stay untouched.</strong>
              </p>
            </div>
            {confirmClearDemo ? (
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={clearingDemo}
                  onClick={() => void handleClearDemoData()}
                  className="rounded-xl bg-red-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50 cursor-pointer"
                >
                  {clearingDemo ? "Clearing..." : "Yes, Clear Demo Data"}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClearDemo(false)}
                  className="rounded-xl border border-stone-200 px-3 py-2 text-xs font-medium cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClearDemo(true)}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 shrink-0 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear Demo Data
              </button>
            )}
          </div>
          {demoFeedback && (
            <div
              className={`rounded-xl px-3.5 py-2 text-xs font-medium ${
                demoFeedback.type === "ok"
                  ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                  : "bg-red-50 text-red-700 border border-red-200"
              }`}
            >
              {demoFeedback.text}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
