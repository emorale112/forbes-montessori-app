import { useState } from "react";
import { CheckCircle2, Pencil, Plus, Save, Settings, X } from "lucide-react";
import type { Classroom, Program } from "../types.ts";

interface SettingsViewProps {
  classrooms: Classroom[];
  programs: Program[];
  onUpdated: () => void;
}

const FRAMEWORKS = ["AMI", "NAMC", "HYBRID"] as const;

export function SettingsView({ classrooms, programs, onUpdated }: SettingsViewProps) {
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
  const [feedback, setFeedback] = useState<{ type: "ok" | "error"; text: string } | null>(null);

  const programMap = new Map(programs.map((p) => [p.id, p]));

  function startEdit(cls: Classroom) {
    setEditingId(cls.id);
    setEditName(cls.name);
    setEditProgramId(cls.programId);
    setEditFramework(cls.curriculumFramework);
    setEditCapacity(cls.capacity !== null ? String(cls.capacity) : "");
    setEditRatio(cls.ratioTarget !== null ? String(cls.ratioTarget) : "");
    setFeedback(null);
  }

  function cancelEdit() {
    setEditingId(null);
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

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-sage-900 flex items-center gap-2">
            <Settings className="h-5 w-5 text-sage-800" />
            Settings &amp; Classrooms
          </h1>
          <p className="text-sm text-sage-700/80">
            Rename, configure, or add Forbes Academy classrooms, programs, curriculum frameworks, and licensing ratios right inside the app.
          </p>
        </div>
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

      {showAddForm && (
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

      {/* Existing Classrooms */}
      <section className="space-y-3">
        {classrooms.map((cls) => {
          const isEditing = editingId === cls.id;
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
                    onClick={cancelEdit}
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
              <button
                type="button"
                onClick={() => startEdit(cls)}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs font-medium text-sage-900 hover:bg-sage-100 transition-colors shrink-0 cursor-pointer"
              >
                <Pencil className="h-3.5 w-3.5" />
                Edit
              </button>
            </div>
          );
        })}
      </section>
    </div>
  );
}
