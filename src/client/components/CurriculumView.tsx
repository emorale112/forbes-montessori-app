import { useEffect, useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Columns3,
  FolderOpen,
  GripVertical,
  LayoutGrid,
  ListChecks,
  Pencil,
  Plus,
  Save,
  Search,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
  Users,
  X,
} from "lucide-react";
import { AmiPlannerView } from "./AmiPlannerView.tsx";
import { CurriculumReviewView } from "./CurriculumReviewView.tsx";
import { NewBadge, useNewFeatureBadge } from "../newFeatures.ts";
import type {
  Classroom,
  CurriculumDetailResponse,
  CurriculumItem,
  LessonStatus,
  Program,
} from "../types.ts";

interface CurriculumViewProps {
  items: CurriculumItem[];
  areas: string[];
  programs: Program[];
  classrooms: Classroom[];
  selectedClassroomId: string;
  isAdmin?: boolean;
  currentUserId?: string;
  onOpenStudent: (studentId: string) => void;
  onCreated: () => void;
}

const LAYER_TABS = [
  { key: "", label: "All Layers" },
  { key: "STANDARD_AMI", label: "AMI" },
  { key: "STANDARD_NAMC", label: "NAMC" },
  { key: "FORBES_SHARED", label: "Forbes Shared Library" },
  { key: "CUSTOM_STUDENT", label: "Custom" },
];

const BATCH_STATUS_ACTIONS: Array<{ status: LessonStatus; label: string; style: string }> = [
  { status: "PLANNED", label: "Planned", style: "bg-stone-100 text-sage-800 hover:bg-stone-200" },
  { status: "PRESENTED", label: "Presented", style: "bg-sky-100 text-sky-900 hover:bg-sky-200" },
  { status: "PRACTICED", label: "Practiced", style: "bg-amber-100 text-amber-900 hover:bg-amber-200" },
  { status: "MASTERED", label: "Mastered", style: "bg-emerald-100 text-emerald-900 hover:bg-emerald-200" },
];

function layerBadge(layer: string): { label: string; style: string } {
  if (layer === "STANDARD_AMI") {
    return { label: "AMI Album", style: "bg-sage-100 text-sage-800" };
  }
  if (layer === "STANDARD_NAMC") {
    return { label: "NAMC Album", style: "bg-sky-50 text-sky-800" };
  }
  if (layer === "FORBES_SHARED") {
    return { label: "Forbes Shared", style: "bg-[#FDF7CC] text-[#481278]" };
  }
  return { label: "Custom", style: "bg-stone-100 text-sage-700" };
}

function statusPill(status: LessonStatus | "NOT_STARTED"): { label: string; style: string } {
  if (status === "MASTERED") return { label: "Mastered", style: "bg-emerald-100 text-emerald-800" };
  if (status === "PRACTICED") return { label: "Practiced", style: "bg-amber-100 text-amber-800" };
  if (status === "PRESENTED") return { label: "Presented", style: "bg-sky-100 text-sky-800" };
  if (status === "PLANNED") return { label: "Planned", style: "bg-stone-200 text-sage-800" };
  if (status === "REVIEW") return { label: "Review", style: "bg-purple-100 text-purple-800" };
  return { label: "Not Started", style: "bg-stone-100 text-sage-700/70" };
}

export function CurriculumView({
  items,
  areas,
  programs,
  classrooms,
  selectedClassroomId,
  isAdmin = true,
  currentUserId,
  onOpenStudent,
  onCreated,
}: CurriculumViewProps) {
  const activeClassroom = classrooms.find((c) => c.id === selectedClassroomId) ?? null;
  const [layerFilter, setLayerFilter] = useState("");
  const [areaFilter, setAreaFilter] = useState("");
  const [programFilter, setProgramFilter] = useState<string>(activeClassroom?.programId ?? "");
  const [query, setQuery] = useState("");
  const [sortBy, setSortBy] = useState<"sequence" | "title_asc" | "title_desc" | "area" | "teks_first">("sequence");
  const [teksFilter, setTeksFilter] = useState<"ALL" | "HAS_TEKS" | "NO_TEKS">("ALL");
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [groupByAlbum, setGroupByAlbum] = useState(true);
  const [matrixMode, setMatrixMode] = useState(false);
  const [plannerMode, setPlannerMode] = useState(false);
  const [reviewMode, setReviewMode] = useState(false);
  const [isGridNew, markGridSeen] = useNewFeatureBadge("curriculum_progress_grid");
  const [isPlannerNew, markPlannerSeen] = useNewFeatureBadge("curriculum_ami_planner");
  const [isReviewNew, markReviewSeen] = useNewFeatureBadge("curriculum_review_temp");
  const [matrixStudents, setMatrixStudents] = useState<
    Array<{ id: string; firstName: string; lastName: string; preferredName: string; classroomId: string | null }>
  >([]);
  const [matrixProgress, setMatrixProgress] = useState<Map<string, LessonStatus>>(new Map());
  const [matrixLoading, setMatrixLoading] = useState(false);
  const [matrixLimit, setMatrixLimit] = useState(60);
  const [matrixBusyKey, setMatrixBusyKey] = useState<string | null>(null);
  const [expandedAlbums, setExpandedAlbums] = useState<Record<string, boolean>>({});
  const [showAddForm, setShowAddForm] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [importText, setImportText] = useState("");
  const [importProgramId, setImportProgramId] = useState(programs[1]?.id ?? "");
  const [importLayer, setImportLayer] = useState("STANDARD_AMI");
  const [importDefaultArea, setImportDefaultArea] = useState("Practical Life");
  const [importDefaultAlbum, setImportDefaultAlbum] = useState("");
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [excludedImportIndices, setExcludedImportIndices] = useState<Set<number>>(new Set());
  const [importPreviewSearch, setImportPreviewSearch] = useState("");

  // Curriculum Organizer (Bulk Edit + Kanban + Sequence Reorder)
  const [organizeMode, setOrganizeMode] = useState(false);
  const [organizeTab, setOrganizeTab] = useState<"bulk" | "kanban">("bulk");
  const [bulkSelectedIds, setBulkSelectedIds] = useState<Set<string>>(new Set());
  const [bulkLayer, setBulkLayer] = useState("STANDARD_AMI");
  const [bulkArea, setBulkArea] = useState("Practical Life");
  const [bulkAlbum, setBulkAlbum] = useState("");
  const [bulkProgramId, setBulkProgramId] = useState("");
  const [bulkBusy, setBulkBusy] = useState(false);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
  const [activeBulkAction, setActiveBulkAction] = useState<
    null | "layer" | "area" | "album" | "level" | "delete"
  >(null);
  const [onlyMine, setOnlyMine] = useState(false);
  const [confirmDeleteSingle, setConfirmDeleteSingle] = useState(false);
  const [renamingAlbum, setRenamingAlbum] = useState<string | null>(null);
  const [renameAlbumDraft, setRenameAlbumDraft] = useState("");
  const [draggingLessonId, setDraggingLessonId] = useState<string | null>(null);
  const [dropTargetKey, setDropTargetKey] = useState<string | null>(null);

  // Add supplemental lesson state
  const [title, setTitle] = useState("");
  const [area, setArea] = useState("Practical Life");
  const [programId, setProgramId] = useState(programs[1]?.id ?? "");
  const [album, setAlbum] = useState("");
  const [description, setDescription] = useState("");
  const [parentSummary, setParentSummary] = useState("");
  const [shareToLibrary, setShareToLibrary] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  // Lesson Detail Drawer state
  const [activeLessonId, setActiveLessonId] = useState<string | null>(null);
  const [drawerTab, setDrawerTab] = useState<"roster" | "edit" | "teks">("roster");
  const [detail, setDetail] = useState<CurriculumDetailResponse | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailMessage, setDetailMessage] = useState<{ type: "ok" | "error"; text: string } | null>(
    null
  );

  // Roster batch state
  const [selectedRosterIds, setSelectedRosterIds] = useState<string[]>([]);
  const [batchSaving, setBatchSaving] = useState(false);

  // Edit lesson state
  const [editTitle, setEditTitle] = useState("");
  const [editArea, setEditArea] = useState("");
  const [editAlbum, setEditAlbum] = useState("");
  const [editProgramId, setEditProgramId] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editParentSummary, setEditParentSummary] = useState("");
  const [editLayer, setEditLayer] = useState("STANDARD_AMI");
  const [editSaving, setEditSaving] = useState(false);

  // TEKS editor state
  const [teksSearch, setTeksSearch] = useState("");
  const [selectedTeksIds, setSelectedTeksIds] = useState<string[]>([]);
  const [teksSaving, setTeksSaving] = useState(false);

  // Keep curriculum level in sync with the active classroom dropdown (user can override anytime)
  useEffect(() => {
    setProgramFilter(activeClassroom?.programId ?? "");
  }, [activeClassroom?.id, activeClassroom?.programId]);

  // Live counts per Subject Area within current level/layer filter (for friendly quick-pills)
  const areaCounts = useMemo(() => {
    const map = new Map<string, number>();
    let total = 0;
    for (const item of items) {
      if (programFilter && item.programId && item.programId !== programFilter) continue;
      if (layerFilter && item.layer !== layerFilter) continue;
      total += 1;
      map.set(item.area, (map.get(item.area) ?? 0) + 1);
    }
    return { total, map };
  }, [items, programFilter, layerFilter]);

  const activeAdvancedCount = useMemo(() => {
    let n = 0;
    if (sortBy !== "sequence") n += 1;
    if (layerFilter) n += 1;
    if (teksFilter !== "ALL") n += 1;
    if (!groupByAlbum || matrixMode) n += 1;
    if (programFilter && programFilter !== (activeClassroom?.programId ?? "")) n += 1;
    return n;
  }, [sortBy, layerFilter, teksFilter, groupByAlbum, matrixMode, programFilter, activeClassroom?.programId]);

  useEffect(() => {
    if (!matrixMode) return;
    let cancelled = false;
    setMatrixLoading(true);
    const qs = selectedClassroomId
      ? `?classroomId=${encodeURIComponent(selectedClassroomId)}`
      : "";
    fetch(`/api/curriculum/progress-grid${qs}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((raw) => {
        if (cancelled || !raw) return;
        const data = raw as {
          students: Array<{
            id: string;
            firstName: string;
            lastName: string;
            preferredName: string;
            classroomId: string | null;
          }>;
          progress: Array<{ studentId: string; curriculumItemId: string; status: LessonStatus }>;
        };
        setMatrixStudents(data.students);
        const nextMap = new Map<string, LessonStatus>();
        for (const p of data.progress) {
          nextMap.set(`${p.studentId}::${p.curriculumItemId}`, p.status);
        }
        setMatrixProgress(nextMap);
      })
      .finally(() => {
        if (!cancelled) setMatrixLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [matrixMode, selectedClassroomId]);

  async function cycleMatrixCell(studentId: string, curriculumItemId: string) {
    const key = `${studentId}::${curriculumItemId}`;
    if (matrixBusyKey === key) return;
    const current = matrixProgress.get(key) ?? null;
    const order: Array<LessonStatus | null> = ["PLANNED", "PRESENTED", "PRACTICED", "MASTERED", null];
    const currIdx = current ? order.indexOf(current) : -1;
    const next = current === null ? "PLANNED" : order[(currIdx + 1) % order.length];

    setMatrixBusyKey(key);
    setMatrixProgress((prev) => {
      const copy = new Map(prev);
      if (next) copy.set(key, next);
      else copy.delete(key);
      return copy;
    });

    try {
      const res = next
        ? await fetch(`/api/students/${encodeURIComponent(studentId)}/progress`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ curriculumItemId, status: next }),
          })
        : await fetch(
            `/api/students/${encodeURIComponent(studentId)}/progress/${encodeURIComponent(curriculumItemId)}`,
            { method: "DELETE" }
          );
      if (!res.ok) {
        setMatrixProgress((prev) => {
          const copy = new Map(prev);
          if (current) copy.set(key, current);
          else copy.delete(key);
          return copy;
        });
      }
    } finally {
      setMatrixBusyKey(null);
    }
  }

  const hasAnyCurriculumFilters = Boolean(
    query.trim() || areaFilter || layerFilter || teksFilter !== "ALL" || sortBy !== "sequence" || programFilter !== (activeClassroom?.programId ?? "")
  );

  function resetCurriculumFilters() {
    setQuery("");
    setAreaFilter("");
    setLayerFilter("");
    setTeksFilter("ALL");
    setSortBy("sequence");
    setProgramFilter(activeClassroom?.programId ?? "");
  }

  function sortLessons(list: CurriculumItem[]): CurriculumItem[] {
    if (sortBy === "sequence") return list;
    const copy = [...list];
    if (sortBy === "title_asc") return copy.sort((a, b) => a.title.localeCompare(b.title));
    if (sortBy === "title_desc") return copy.sort((a, b) => b.title.localeCompare(a.title));
    if (sortBy === "area") {
      return copy.sort((a, b) => a.area.localeCompare(b.area) || a.title.localeCompare(b.title));
    }
    if (sortBy === "teks_first") {
      return copy.sort((a, b) => b.teks.length - a.teks.length || a.title.localeCompare(b.title));
    }
    return copy;
  }

  const myLessonsCount = useMemo(
    () => (currentUserId ? items.filter((i) => i.createdBy === currentUserId).length : 0),
    [items, currentUserId]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matched = items.filter((item) => {
      if (onlyMine && currentUserId && item.createdBy !== currentUserId) return false;
      if (programFilter && item.programId && item.programId !== programFilter) return false;
      if (layerFilter && item.layer !== layerFilter) return false;
      if (areaFilter && item.area !== areaFilter) return false;
      if (teksFilter === "HAS_TEKS" && item.teks.length === 0) return false;
      if (teksFilter === "NO_TEKS" && item.teks.length > 0) return false;
      if (q) {
        const teksText = item.teks.map((t) => t.code).join(" ");
        return `${item.title} ${item.area} ${item.album ?? ""} ${item.description ?? ""} ${teksText}`
          .toLowerCase()
          .includes(q);
      }
      return true;
    });
    return sortLessons(matched);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, onlyMine, currentUserId, programFilter, layerFilter, areaFilter, teksFilter, sortBy, query]);

  const groupedAlbums = useMemo(() => {
    const map = new Map<string, CurriculumItem[]>();
    for (const item of filtered) {
      const key = item.album || `${item.area} — General`;
      const list = map.get(key) ?? [];
      list.push(item);
      map.set(key, list);
    }
    const entries = Array.from(map.entries()).map(([albumName, albumItems]) => [
      albumName,
      sortLessons(albumItems),
    ] as [string, CurriculumItem[]]);

    if (sortBy === "title_desc") {
      return entries.sort(([a], [b]) => b.localeCompare(a));
    }
    if (sortBy === "area") {
      return entries.sort(([aName, aList], [bName, bList]) => {
        const areaDiff = (aList[0]?.area ?? "").localeCompare(bList[0]?.area ?? "");
        return areaDiff !== 0 ? areaDiff : aName.localeCompare(bName);
      });
    }
    if (sortBy === "teks_first") {
      return entries.sort(([, aList], [, bList]) => {
        const aTeks = aList.filter((i) => i.teks.length > 0).length;
        const bTeks = bList.filter((i) => i.teks.length > 0).length;
        return bTeks - aTeks;
      });
    }
    return entries.sort(([a], [b]) => a.localeCompare(b));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtered, sortBy]);

  // Default to expanded if <= 3 albums, collapsed when more so the list stays uncluttered
  const isAlbumOpen = (albumName: string) => {
    if (query.trim()) return true;
    if (expandedAlbums[albumName] !== undefined) return expandedAlbums[albumName];
    return groupedAlbums.length <= 3;
  };

  function toggleAlbum(albumName: string) {
    setExpandedAlbums((prev) => ({ ...prev, [albumName]: !isAlbumOpen(albumName) }));
  }

  function setAllAlbums(open: boolean) {
    const next: Record<string, boolean> = {};
    for (const [albumName] of groupedAlbums) next[albumName] = open;
    setExpandedAlbums(next);
  }

  function toggleBulkLesson(id: string) {
    setBulkSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleBulkAlbum(albumItems: CurriculumItem[]) {
    const allChecked = albumItems.every((i) => bulkSelectedIds.has(i.id));
    setBulkSelectedIds((prev) => {
      const next = new Set(prev);
      for (const i of albumItems) {
        if (allChecked) next.delete(i.id);
        else next.add(i.id);
      }
      return next;
    });
  }

  async function runBulkUpdate(
    payload: {
      action?: "UPDATE" | "DELETE" | "REORDER";
      ids?: string[];
      orderedIds?: string[];
      layer?: string;
      area?: string;
      album?: string | null;
      programId?: string | null;
    },
    successText: string,
    clearSelection = false
  ) {
    setBulkBusy(true);
    try {
      const res = await fetch("/api/curriculum/bulk-update", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { error?: string; affectedCount?: number };
      if (!res.ok) throw new Error(data.error ?? "Bulk update failed");
      if (clearSelection) {
        setBulkSelectedIds(new Set());
        setConfirmBulkDelete(false);
      }
      setMessage(successText);
      onCreated();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Bulk update failed");
    } finally {
      setBulkBusy(false);
    }
  }

  async function moveLessonInAlbum(albumItems: CurriculumItem[], fromIdx: number, toIdx: number) {
    if (toIdx < 0 || toIdx >= albumItems.length || fromIdx === toIdx) return;
    const nextOrder = [...albumItems];
    const [moved] = nextOrder.splice(fromIdx, 1);
    nextOrder.splice(toIdx, 0, moved);
    await runBulkUpdate(
      { action: "REORDER", orderedIds: nextOrder.map((i) => i.id) },
      `Updated lesson order in "${moved.album ?? moved.area}".`
    );
  }

  async function handleRenameAlbumSubmit(albumItems: CurriculumItem[]) {
    const clean = renameAlbumDraft.trim();
    if (!clean) return;
    await runBulkUpdate(
      { action: "UPDATE", ids: albumItems.map((i) => i.id), album: clean },
      `Renamed album to "${clean}" (${albumItems.length} lessons).`
    );
    setRenamingAlbum(null);
    setRenameAlbumDraft("");
  }

  const kanbanAreas = useMemo(() => {
    const defaults = ["Practical Life", "Sensorial", "Mathematics", "Language", "Culture"];
    const merged = new Set([...defaults, ...areas]);
    return Array.from(merged);
  }, [areas]);

  function areaBandClass(areaName: string): string {
    const lower = areaName.toLowerCase();
    if (lower.includes("practical")) return "editorial-band-purple";
    if (lower.includes("sensorial")) return "editorial-band-blue";
    if (lower.includes("math")) return "editorial-band-gold";
    if (lower.includes("lang")) return "editorial-band-berry";
    if (lower.includes("cult") || lower.includes("science") || lower.includes("geo")) return "editorial-band-sage";
    return "editorial-band-purple";
  }

  async function loadLessonDetail(lessonId: string) {
    setDetailLoading(true);
    setDetailMessage(null);
    const qs = selectedClassroomId
      ? `?classroomId=${encodeURIComponent(selectedClassroomId)}`
      : "";
    try {
      const res = await fetch(`/api/curriculum/${encodeURIComponent(lessonId)}${qs}`);
      if (!res.ok) throw new Error("Failed to load lesson details");
      const data = (await res.json()) as CurriculumDetailResponse;
      setDetail(data);
      setEditTitle(data.item.title);
      setEditArea(data.item.area);
      setEditAlbum(data.item.album ?? "");
      setEditProgramId(data.item.programId ?? "");
      setEditDescription(data.item.description ?? "");
      setEditParentSummary(data.item.parentFriendlySummary ?? "");
      setEditLayer(data.item.layer);
      setSelectedTeksIds(data.teks.map((t) => t.id));
    } catch (err) {
      setDetailMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Could not load lesson details",
      });
    } finally {
      setDetailLoading(false);
    }
  }

  useEffect(() => {
    if (!activeLessonId) {
      setDetail(null);
      setSelectedRosterIds([]);
      return;
    }
    void loadLessonDetail(activeLessonId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeLessonId, selectedClassroomId]);

  function openLesson(id: string) {
    setActiveLessonId(id);
    setDrawerTab("roster");
    setSelectedRosterIds([]);
    setDetailMessage(null);
    setConfirmDeleteSingle(false);
  }

  function closeDrawer() {
    setActiveLessonId(null);
    setDetail(null);
    setSelectedRosterIds([]);
    setDetailMessage(null);
    setConfirmDeleteSingle(false);
  }

  function toggleRosterStudent(id: string) {
    setSelectedRosterIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  async function applyBatchStatus(status: LessonStatus) {
    if (!activeLessonId || selectedRosterIds.length === 0) return;
    setBatchSaving(true);
    setDetailMessage(null);
    try {
      const res = await fetch(
        `/api/curriculum/${encodeURIComponent(activeLessonId)}/batch-progress`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ studentIds: selectedRosterIds, status }),
        }
      );
      const data = (await res.json()) as { updatedCount?: number; error?: string };
      if (!res.ok) throw new Error(data.error ?? "Batch update failed");
      setDetailMessage({
        type: "ok",
        text: `Marked ${data.updatedCount ?? selectedRosterIds.length} student(s) as ${status}.`,
      });
      setSelectedRosterIds([]);
      await loadLessonDetail(activeLessonId);
      onCreated();
    } catch (err) {
      setDetailMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Could not update progress",
      });
    } finally {
      setBatchSaving(false);
    }
  }

  async function handleSaveLessonEdits(e: React.FormEvent) {
    e.preventDefault();
    if (!activeLessonId || !editTitle.trim()) return;
    setEditSaving(true);
    setDetailMessage(null);
    try {
      const res = await fetch(`/api/curriculum/${encodeURIComponent(activeLessonId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: editTitle.trim(),
          area: editArea.trim(),
          album: editAlbum.trim() || null,
          programId: editProgramId || null,
          description: editDescription.trim() || null,
          parentFriendlySummary: editParentSummary.trim() || null,
          layer: editLayer,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Could not save lesson");
      setDetailMessage({ type: "ok", text: "Lesson details saved!" });
      await loadLessonDetail(activeLessonId);
      onCreated();
    } catch (err) {
      setDetailMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Could not save lesson",
      });
    } finally {
      setEditSaving(false);
    }
  }

  async function handleSaveTeks() {
    if (!activeLessonId) return;
    setTeksSaving(true);
    setDetailMessage(null);
    try {
      const res = await fetch(`/api/curriculum/${encodeURIComponent(activeLessonId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ teksStandardIds: selectedTeksIds }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Could not save TEKS alignment");
      setDetailMessage({
        type: "ok",
        text: `Saved ${selectedTeksIds.length} Texas TEKS link(s).`,
      });
      await loadLessonDetail(activeLessonId);
      onCreated();
    } catch (err) {
      setDetailMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Could not update TEKS links",
      });
    } finally {
      setTeksSaving(false);
    }
  }

  async function handleAddLesson(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch("/api/curriculum", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          programId: programId || null,
          area,
          album: album.trim() || undefined,
          title: title.trim(),
          description: description.trim() || undefined,
          parentFriendlySummary: parentSummary.trim() || undefined,
          shareToForbesLibrary: shareToLibrary,
        }),
      });
      if (!res.ok) throw new Error("Could not add supplemental lesson");
      setTitle("");
      setAlbum("");
      setDescription("");
      setParentSummary("");
      setShowAddForm(false);
      setMessage(
        shareToLibrary
          ? "Added to the Forbes Shared Curriculum Library!"
          : "Added as a custom supplemental lesson."
      );
      onCreated();
    } finally {
      setSaving(false);
    }
  }

  function parseCsvRow(line: string, delimiter: string): string[] {
    const out: string[] = [];
    let current = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i += 1;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === delimiter && !inQuotes) {
        out.push(current.trim());
        current = "";
      } else {
        current += ch;
      }
    }
    out.push(current.trim());
    return out;
  }

  function matchProgramIdFromCell(rawValue: string): string | null {
    const val = rawValue.trim().toLowerCase();
    if (!val) return null;

    // Direct match against existing program name or age range
    for (const p of programs) {
      const pName = p.name.toLowerCase();
      const pAge = p.ageRange.toLowerCase();
      if (val === pName || val.includes(pName) || pName.includes(val) || (pAge && val.includes(pAge))) {
        return p.id;
      }
    }

    // Common Montessori developmental level aliases
    const findBy = (terms: string[]) =>
      programs.find((p) => {
        const hay = `${p.name} ${p.ageRange}`.toLowerCase();
        return terms.some((t) => hay.includes(t));
      })?.id ?? null;

    if (/toddler|infant|nido|0\s*[-–]\s*3|18\s*m|young child/.test(val)) {
      return findBy(["toddler", "infant", "0-3"]);
    }
    if (/primary|children'?s house|casa|preschool|pre-?k|early childhood|3\s*[-–]\s*6/.test(val)) {
      return findBy(["primary", "children", "3-6"]);
    }
    if (/lower\s*el|e1\b|6\s*[-–]\s*9|grade[s]?\s*1\s*[-–]\s*3/.test(val)) {
      return findBy(["lower", "6-9"]);
    }
    if (/upper\s*el|e2\b|9\s*[-–]\s*12|grade[s]?\s*4\s*[-–]\s*6/.test(val)) {
      return findBy(["upper", "9-12"]);
    }
    return null;
  }

  const existingLibraryKeys = useMemo(() => {
    const set = new Set<string>();
    for (const item of items) {
      set.add(`${item.title.trim().toLowerCase()}|${item.area.trim().toLowerCase()}|${item.programId ?? ""}`);
    }
    return set;
  }, [items]);

  const parsedImportItems = useMemo(() => {
    const raw = importText.trim();
    if (!raw) return [];
    const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (lines.length === 0) return [];

    const sample = lines[0];
    const hasTabs = sample.includes("\t");
    const hasCommas = sample.includes(",");
    const delimiter = hasTabs ? "\t" : hasCommas ? "," : "";

    const programNameMap = new Map(programs.map((p) => [p.id, p.name]));
    const buildRow = (row: {
      title: string;
      area: string;
      album?: string;
      description?: string;
      parentFriendlySummary?: string;
      rawLevel?: string;
    }) => {
      const detectedProgramId = row.rawLevel ? matchProgramIdFromCell(row.rawLevel) : null;
      const resolvedProgramId = detectedProgramId ?? (importProgramId || null);
      const programLabel = resolvedProgramId
        ? programNameMap.get(resolvedProgramId) ?? "Unassigned"
        : "All Programs";
      const key = `${row.title.trim().toLowerCase()}|${row.area.trim().toLowerCase()}|${resolvedProgramId ?? ""}`;
      return {
        title: row.title,
        area: row.area,
        album: row.album,
        description: row.description,
        parentFriendlySummary: row.parentFriendlySummary,
        programId: resolvedProgramId,
        programLabel,
        levelAutoDetected: Boolean(detectedProgramId),
        isDuplicate: existingLibraryKeys.has(key),
      };
    };

    if (!delimiter) {
      // Plain list: 1 lesson title per line
      return lines
        .map((line) => line.replace(/^[-*•\d.)\s]+/, "").trim())
        .filter(Boolean)
        .map((t) =>
          buildRow({
            title: t,
            area: importDefaultArea,
            album: importDefaultAlbum.trim() || undefined,
          })
        );
    }

    const firstRow = parseCsvRow(lines[0], delimiter).map((h) => h.toLowerCase());
    const looksLikeHeader = firstRow.some((h) =>
      ["title", "lesson", "work", "material", "name", "area", "subject", "album", "sequence", "level", "program"].some((kw) =>
        h.includes(kw)
      )
    );

    let titleIdx = 0;
    let areaIdx = -1;
    let albumIdx = -1;
    let descIdx = -1;
    let parentIdx = -1;
    let levelIdx = -1;
    let startRow = 0;

    if (looksLikeHeader) {
      startRow = 1;
      titleIdx = firstRow.findIndex((h) => ["title", "lesson", "work", "material", "name"].some((kw) => h.includes(kw)));
      if (titleIdx === -1) titleIdx = 0;
      areaIdx = firstRow.findIndex((h) => ["area", "subject", "category"].some((kw) => h.includes(kw)));
      albumIdx = firstRow.findIndex((h) => ["album", "sequence", "unit", "binder"].some((kw) => h.includes(kw)));
      descIdx = firstRow.findIndex((h) => ["description", "notes", "summary", "presentation"].some((kw) => h.includes(kw)));
      parentIdx = firstRow.findIndex((h) => h.includes("parent"));
      levelIdx = firstRow.findIndex((h) => ["program", "level", "age", "cycle", "grade"].some((kw) => h.includes(kw)));
    } else if (firstRow.length >= 2) {
      titleIdx = 0;
      areaIdx = 1;
      albumIdx = firstRow.length >= 3 ? 2 : -1;
    }

    const results: Array<{
      title: string;
      area: string;
      album?: string;
      description?: string;
      parentFriendlySummary?: string;
      programId: string | null;
      programLabel: string;
      levelAutoDetected: boolean;
      isDuplicate: boolean;
    }> = [];

    for (let i = startRow; i < lines.length; i += 1) {
      const cols = parseCsvRow(lines[i], delimiter);
      const t = (cols[titleIdx] ?? "").trim();
      if (!t) continue;
      results.push(
        buildRow({
          title: t,
          area: (areaIdx >= 0 ? cols[areaIdx] : "")?.trim() || importDefaultArea,
          album: (albumIdx >= 0 ? cols[albumIdx] : "")?.trim() || importDefaultAlbum.trim() || undefined,
          description: (descIdx >= 0 ? cols[descIdx] : "")?.trim() || undefined,
          parentFriendlySummary: (parentIdx >= 0 ? cols[parentIdx] : "")?.trim() || undefined,
          rawLevel: levelIdx >= 0 ? (cols[levelIdx] ?? "").trim() : undefined,
        })
      );
    }
    return results;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [importText, importDefaultArea, importDefaultAlbum, importProgramId, programs, existingLibraryKeys]);

  // Whenever pasted/uploaded CSV text changes, auto-uncheck rows already in the library
  useEffect(() => {
    setImportPreviewSearch("");
    const nextExcluded = new Set<number>();
    parsedImportItems.forEach((row, idx) => {
      if (row.isDuplicate) nextExcluded.add(idx);
    });
    setExcludedImportIndices(nextExcluded);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [importText]);

  const selectedImportItems = useMemo(
    () => parsedImportItems.filter((_, idx) => !excludedImportIndices.has(idx)),
    [parsedImportItems, excludedImportIndices]
  );

  const duplicateImportCount = useMemo(
    () => parsedImportItems.filter((r) => r.isDuplicate).length,
    [parsedImportItems]
  );

  const autoDetectedLevelCount = useMemo(
    () => parsedImportItems.filter((r) => r.levelAutoDetected).length,
    [parsedImportItems]
  );

  const filteredPreviewRows = useMemo(() => {
    const q = importPreviewSearch.trim().toLowerCase();
    return parsedImportItems
      .map((row, idx) => ({ row, idx }))
      .filter(({ row }) => {
        if (!q) return true;
        return `${row.title} ${row.area} ${row.album ?? ""} ${row.programLabel}`.toLowerCase().includes(q);
      });
  }, [parsedImportItems, importPreviewSearch]);

  function toggleImportRow(idx: number) {
    setExcludedImportIndices((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  }

  async function handleCsvFilePicked(file: File | null) {
    if (!file) return;
    const text = await file.text();
    setImportText(text);
    setImportError(null);
  }

  async function handleConfirmImport() {
    if (selectedImportItems.length === 0) return;
    setImporting(true);
    setImportError(null);
    try {
      const res = await fetch("/api/curriculum/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: selectedImportItems.map((row) => ({
            title: row.title,
            area: row.area,
            album: row.album,
            description: row.description,
            parentFriendlySummary: row.parentFriendlySummary,
            programId: row.programId,
          })),
          defaults: {
            programId: importProgramId || null,
            layer: importLayer,
            area: importDefaultArea,
            album: importDefaultAlbum.trim() || undefined,
          },
        }),
      });
      const data = (await res.json()) as {
        importedCount?: number;
        skippedDuplicates?: number;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error ?? "Import failed");
      setShowImportModal(false);
      setImportText("");
      setImportPreviewSearch("");
      setExcludedImportIndices(new Set());
      setMessage(
        `Imported ${data.importedCount ?? 0} new lesson(s)` +
          ((data.skippedDuplicates ?? 0) > 0
            ? ` (${data.skippedDuplicates} duplicate(s) skipped).`
            : "!")
      );
      onCreated();
    } catch (err) {
      setImportError(err instanceof Error ? err.message : "Could not import lessons.");
    } finally {
      setImporting(false);
    }
  }

  function renderLessonCard(item: CurriculumItem) {
    const badge = layerBadge(item.layer);
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => openLesson(item.id)}
        className="text-left rounded-2xl bg-white border border-stone-200 p-4 space-y-2.5 flex flex-col justify-between hover:border-sage-800/45 hover:shadow-xs transition-all cursor-pointer"
      >
        <div className="space-y-2 w-full">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${badge.style}`}>
              {badge.label}
            </span>
            <span className="text-[11px] text-sage-700/80 font-medium">{item.area}</span>
          </div>
          <h3 className="text-sm font-semibold text-sage-900 flex items-start gap-1.5">
            <BookOpen className="h-4 w-4 text-sage-700 shrink-0 mt-0.5" />
            <span>{item.title}</span>
          </h3>
          {item.album && <p className="text-[11px] text-sage-700/75">{item.album}</p>}
          {item.description && (
            <p className="text-xs text-sage-900/80 leading-relaxed line-clamp-2">
              {item.description}
            </p>
          )}
          {item.parentFriendlySummary && (
            <p className="text-xs text-sage-800 bg-sage-100/60 rounded-lg px-2.5 py-1.5 line-clamp-2">
              <span className="font-semibold">For parents: </span>
              {item.parentFriendlySummary}
            </p>
          )}
        </div>

        <div className="w-full pt-1 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {item.teks.map((std) => (
              <span
                key={std.id}
                title={std.description}
                className="rounded-md bg-stone-100 text-sage-800 px-2 py-0.5 text-[10px] font-mono font-semibold"
              >
                TEKS {std.code}
              </span>
            ))}
          </div>
          <span className="text-[11px] font-semibold text-sage-800 ml-auto">
            Open &amp; assign →
          </span>
        </div>
      </button>
    );
  }

  const filteredTeks = (detail?.allTeks ?? []).filter((std) => {
    const q = teksSearch.trim().toLowerCase();
    if (!q) return true;
    return `${std.code} ${std.subject} ${std.gradeBand} ${std.description}`
      .toLowerCase()
      .includes(q);
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-sage-900">Curriculum &amp; Albums</h1>
          <p className="text-sm text-sage-700/80">
            Browse your Montessori albums or tap any lesson to assign it to students.
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
          {isAdmin && (
            <>
              <button
                type="button"
                onClick={() => {
                  setOrganizeMode((v) => !v);
                  setConfirmBulkDelete(false);
                  setActiveBulkAction(null);
                  if (organizeMode) setBulkSelectedIds(new Set());
                }}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold border transition-colors cursor-pointer ${
                  organizeMode
                    ? "bg-[#5D1694] text-white border-[#5D1694]"
                    : "bg-white text-[#481278] border-[#5D1694]/30 hover:bg-[#F8F4FC]"
                }`}
              >
                <ListChecks className="h-3.5 w-3.5" />
                {organizeMode ? "Done Organizing" : "Organize"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowImportModal(true);
                  setImportError(null);
                }}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-sage-700 hover:text-[#5D1694] cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" />
                Import CSV
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="inline-flex items-center gap-2 rounded-xl bg-sage-800 px-4 py-2 text-sm font-medium text-stone-50 hover:bg-sage-700 cursor-pointer"
          >
            {showAddForm ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            {showAddForm ? "Close" : isAdmin ? "Add Lesson" : "Add My Lesson"}
          </button>
        </div>
      </div>

      {message && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs font-medium text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4" />
          {message}
        </div>
      )}

      {showAddForm && (
        <form
          onSubmit={(e) => void handleAddLesson(e)}
          className="rounded-2xl bg-white border border-stone-200 p-5 space-y-3 shadow-xs"
        >
          <h2 className="text-sm font-semibold text-sage-900">New Supplemental Montessori Lesson</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Lesson title (e.g., Leaf Rubbing Study)"
              className="sm:col-span-2 rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-sm"
            />
            <select
              value={area}
              onChange={(e) => setArea(e.target.value)}
              className="rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-sm"
            >
              <option>Practical Life</option>
              <option>Sensorial</option>
              <option>Mathematics</option>
              <option>Language</option>
              <option>Culture</option>
              <option>Grace &amp; Courtesy</option>
              <option>Motor &amp; Movement</option>
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <select
              value={programId}
              onChange={(e) => setProgramId(e.target.value)}
              className="rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-sm"
            >
              <option value="">All Programs</option>
              {programs.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.ageRange})
                </option>
              ))}
            </select>
            <input
              type="text"
              value={album}
              onChange={(e) => setAlbum(e.target.value)}
              placeholder="Album / sequence (optional)"
              className="rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-sm"
            />
          </div>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Guide presentation notes / description"
            className="w-full rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-sm"
          />
          <input
            type="text"
            value={parentSummary}
            onChange={(e) => setParentSummary(e.target.value)}
            placeholder="Parent-friendly explanation (shown in Parent Portal)"
            className="w-full rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-sm"
          />
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-1">
            <label className="inline-flex items-center gap-2 text-sm text-sage-900 cursor-pointer">
              <input
                type="checkbox"
                checked={shareToLibrary}
                onChange={(e) => setShareToLibrary(e.target.checked)}
                className="rounded border-stone-300 text-sage-800"
              />
              Share to Forbes Shared Curriculum Library for all guides
            </label>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-sage-800 px-4 py-2 text-sm font-medium text-stone-50 hover:bg-sage-700 disabled:opacity-50 cursor-pointer"
            >
              {saving ? "Saving..." : "Save Lesson"}
            </button>
          </div>
        </form>
      )}

      {/* Calm Search + Simple Subject Tabs + Quiet "More" Toggle */}
      <div className="space-y-3">
        {/* Main View Switcher (Albums | Progress Grid | AMI Planner) */}
        <div className="flex flex-wrap items-center gap-1.5 border-b border-stone-200 pb-2">
          <button
            type="button"
            onClick={() => {
              setReviewMode(false);
              setPlannerMode(false);
              setMatrixMode(false);
            }}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              !reviewMode && !plannerMode && !matrixMode
                ? "bg-[#5D1694] text-white shadow-xs"
                : "bg-white border border-stone-200 text-sage-800 hover:bg-stone-50"
            }`}
          >
            <FolderOpen className="h-3.5 w-3.5" />
            Albums &amp; Lessons
          </button>
          <button
            type="button"
            onClick={() => {
              setOrganizeMode(false);
              setReviewMode(false);
              setPlannerMode(false);
              setMatrixMode(true);
              markGridSeen();
            }}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              matrixMode
                ? "bg-[#5D1694] text-white shadow-xs"
                : "bg-white border border-stone-200 text-sage-800 hover:bg-stone-50"
            }`}
          >
            <Columns3 className="h-3.5 w-3.5" />
            Progress Grid
            {isGridNew && <NewBadge />}
          </button>
          <button
            type="button"
            onClick={() => {
              setOrganizeMode(false);
              setReviewMode(false);
              setMatrixMode(false);
              setPlannerMode(true);
              markPlannerSeen();
            }}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              plannerMode
                ? "bg-[#5D1694] text-white shadow-xs"
                : "bg-white border border-stone-200 text-sage-800 hover:bg-stone-50"
            }`}
          >
            <ListChecks className="h-3.5 w-3.5" />
            AMI Planner
            {isPlannerNew && <NewBadge />}
          </button>
          <button
            type="button"
            onClick={() => {
              setOrganizeMode(false);
              setMatrixMode(false);
              setPlannerMode(false);
              setReviewMode(true);
              markReviewSeen();
            }}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              reviewMode
                ? "bg-[#5D1694] text-white shadow-xs"
                : "bg-white border border-stone-200 text-sage-800 hover:bg-stone-50"
            }`}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            Curriculum Review (Temp)
            {isReviewNew && <NewBadge />}
          </button>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-sage-700/50 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search lessons..."
              className="w-full rounded-xl bg-white border border-stone-200 pl-10 pr-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#5D1694]/20"
            />
          </div>

          <button
            type="button"
            onClick={() => setShowAdvancedFilters((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-medium transition-colors cursor-pointer shrink-0 ${
              showAdvancedFilters || activeAdvancedCount > 0
                ? "bg-[#F8F4FC] border-[#5D1694]/30 text-[#481278]"
                : "bg-white border-stone-200 text-sage-700 hover:bg-stone-50"
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>More</span>
            {activeAdvancedCount > 0 && (
              <span className="rounded-full bg-[#5D1694] text-white px-1.5 text-[10px] font-bold">
                {activeAdvancedCount}
              </span>
            )}
          </button>
        </div>

        {/* Calm Subject Tabs + My Lessons */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setAreaFilter("");
              setOnlyMine(false);
            }}
            className={`rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
              areaFilter === "" && !onlyMine
                ? "bg-sage-800 text-stone-50"
                : "text-sage-700 hover:bg-stone-200/60"
            }`}
          >
            All
          </button>
          {myLessonsCount > 0 && (
            <button
              type="button"
              onClick={() => setOnlyMine((v) => !v)}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                onlyMine
                  ? "bg-[#EDD015] text-[#26133B]"
                  : "bg-[#FEF9E7] text-[#7A5900] border border-[#FDE68A] hover:bg-[#FDF3CC]"
              }`}
            >
              My Lessons ({myLessonsCount})
            </button>
          )}
          {areas.map((a) => {
            const count = areaCounts.map.get(a) ?? 0;
            if (count === 0 && areaFilter !== a) return null;
            return (
              <button
                key={a}
                type="button"
                onClick={() => setAreaFilter(areaFilter === a ? "" : a)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  areaFilter === a
                    ? "bg-sage-800 text-stone-50"
                    : "text-sage-700 hover:bg-stone-200/60"
                }`}
              >
                {a}
              </button>
            );
          })}
        </div>

        {/* Subtle Classroom Level Line */}
        {activeClassroom && programFilter === activeClassroom.programId && (
          <p className="text-xs text-sage-700/80 px-1">
            Showing <strong className="text-sage-900">{activeClassroom.name}</strong> ({filtered.length} lessons) ·{" "}
            <button
              type="button"
              onClick={() => setProgramFilter("")}
              className="underline font-medium text-[#5D1694] hover:text-[#26133B] cursor-pointer"
            >
              Show all levels
            </button>
          </p>
        )}

        {/* Quiet Collapsible "More" Panel */}
        {showAdvancedFilters && (
          <section className="rounded-2xl bg-white border border-stone-200 p-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-sage-700 mb-1">Sort</label>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                  className="w-full rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-xs text-sage-900"
                >
                  <option value="sequence">Album order</option>
                  <option value="title_asc">A to Z</option>
                  <option value="title_desc">Z to A</option>
                  <option value="area">By subject</option>
                  <option value="teks_first">TEKS aligned first</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-sage-700 mb-1">Age level</label>
                <select
                  value={programFilter}
                  onChange={(e) => setProgramFilter(e.target.value)}
                  className="w-full rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-xs text-sage-900"
                >
                  <option value="">All levels</option>
                  {programs.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.ageRange})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-sage-700 mb-1">Source</label>
                <select
                  value={layerFilter}
                  onChange={(e) => setLayerFilter(e.target.value)}
                  className="w-full rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-xs text-sage-900"
                >
                  {LAYER_TABS.map((tab) => (
                    <option key={tab.key || "all"} value={tab.key}>
                      {tab.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-sage-700 mb-1">Texas TEKS</label>
                <select
                  value={teksFilter}
                  onChange={(e) => setTeksFilter(e.target.value as typeof teksFilter)}
                  className="w-full rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-xs text-sage-900"
                >
                  <option value="ALL">All lessons</option>
                  <option value="HAS_TEKS">With TEKS only</option>
                  <option value="NO_TEKS">Without TEKS yet</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-stone-100">
              <div className="inline-flex rounded-lg bg-stone-100 p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setPlannerMode(false);
                    setMatrixMode(false);
                    setGroupByAlbum(true);
                  }}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium cursor-pointer ${
                    !plannerMode && !matrixMode && groupByAlbum ? "bg-white text-sage-900 shadow-xs" : "text-sage-700"
                  }`}
                >
                  <FolderOpen className="h-3.5 w-3.5" />
                  Albums
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPlannerMode(false);
                    setMatrixMode(false);
                    setGroupByAlbum(false);
                  }}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium cursor-pointer ${
                    !plannerMode && !matrixMode && !groupByAlbum ? "bg-white text-sage-900 shadow-xs" : "text-sage-700"
                  }`}
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                  Cards
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOrganizeMode(false);
                    setPlannerMode(false);
                    setMatrixMode(true);
                  }}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium cursor-pointer ${
                    matrixMode ? "bg-white text-[#5D1694] shadow-xs font-semibold" : "text-sage-700"
                  }`}
                >
                  <Columns3 className="h-3.5 w-3.5" />
                  Progress Grid
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOrganizeMode(false);
                    setMatrixMode(false);
                    setPlannerMode(true);
                  }}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium cursor-pointer ${
                    plannerMode ? "bg-white text-[#5D1694] shadow-xs font-semibold" : "text-sage-700"
                  }`}
                >
                  <ListChecks className="h-3.5 w-3.5" />
                  AMI Planner
                </button>
              </div>

              {hasAnyCurriculumFilters && (
                <button
                  type="button"
                  onClick={resetCurriculumFilters}
                  className="text-xs font-medium text-[#5D1694] hover:underline cursor-pointer"
                >
                  Reset
                </button>
              )}
            </div>
          </section>
        )}
      </div>

      {/* Clear 2-Step Organize Mode Toolbar (ADMIN ONLY) */}
      {isAdmin && organizeMode && (
        <section className="rounded-2xl bg-[#F8F4FC] border border-[#5D1694]/25 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-xl bg-white border border-stone-200 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setOrganizeTab("bulk")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold cursor-pointer ${
                  organizeTab === "bulk" ? "bg-[#5D1694] text-white" : "text-sage-700"
                }`}
              >
                <ListChecks className="h-3.5 w-3.5" />
                Albums &amp; Checklists
              </button>
              <button
                type="button"
                onClick={() => setOrganizeTab("kanban")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold cursor-pointer ${
                  organizeTab === "kanban" ? "bg-[#5D1694] text-white" : "text-sage-700"
                }`}
              >
                <Columns3 className="h-3.5 w-3.5" />
                Drag Board (by Subject)
              </button>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => setBulkSelectedIds(new Set(filtered.map((i) => i.id)))}
                className="font-semibold text-[#5D1694] hover:underline cursor-pointer"
              >
                Select All ({filtered.length})
              </button>
              {bulkSelectedIds.size > 0 && (
                <>
                  <span className="text-stone-300">|</span>
                  <button
                    type="button"
                    onClick={() => {
                      setBulkSelectedIds(new Set());
                      setActiveBulkAction(null);
                      setConfirmBulkDelete(false);
                    }}
                    className="font-medium text-sage-700 hover:underline cursor-pointer"
                  >
                    Clear Selection
                  </button>
                </>
              )}
            </div>
          </div>

          {organizeTab === "kanban" ? (
            <p className="text-xs font-medium text-[#481278]">
              Drag any lesson card into another Subject column to move it there immediately.
            </p>
          ) : bulkSelectedIds.size === 0 ? (
            <div className="rounded-xl bg-white border border-dashed border-[#5D1694]/35 px-4 py-3 text-xs text-[#26133B]">
              <strong>Step 1:</strong> Check an <strong>album box</strong> (selects the whole album) or individual lessons below, or tap <strong>Select All</strong> above. Then choose what you want to change.
            </div>
          ) : (
            <div className="rounded-xl bg-white border border-[#5D1694]/30 p-3.5 space-y-3 shadow-xs">
              <p className="text-xs font-semibold text-[#26133B]">
                <strong>Step 2:</strong> {bulkSelectedIds.size} lesson{bulkSelectedIds.size === 1 ? "" : "s"} selected — what would you like to do?
              </p>

              {/* Simple 1-Action Buttons */}
              <div className="flex flex-wrap gap-2">
                {[
                  { key: "layer" as const, label: "Switch Source (AMI / NAMC / Forbes)" },
                  { key: "area" as const, label: "Move to Subject" },
                  { key: "album" as const, label: "Move / Rename Album" },
                  { key: "level" as const, label: "Change Age Level" },
                ].map((btn) => (
                  <button
                    key={btn.key}
                    type="button"
                    onClick={() => {
                      setActiveBulkAction(activeBulkAction === btn.key ? null : btn.key);
                      setConfirmBulkDelete(false);
                    }}
                    className={`rounded-xl px-3 py-1.5 text-xs font-semibold border transition-colors cursor-pointer ${
                      activeBulkAction === btn.key
                        ? "bg-[#5D1694] text-white border-[#5D1694]"
                        : "bg-[#F8F4FC] text-[#481278] border-[#5D1694]/25 hover:bg-[#EDE9FE]"
                    }`}
                  >
                    {btn.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setActiveBulkAction("delete");
                    setConfirmBulkDelete(true);
                  }}
                  className="inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </button>
              </div>

              {/* Single Focused Action Picker */}
              {activeBulkAction === "layer" && (
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-stone-100">
                  <span className="text-xs text-sage-700">Move selected lessons to:</span>
                  <select
                    value={bulkLayer}
                    onChange={(e) => setBulkLayer(e.target.value)}
                    className="rounded-xl bg-stone-50 border border-stone-200 px-3 py-1.5 text-xs font-medium"
                  >
                    <option value="STANDARD_AMI">AMI Album</option>
                    <option value="STANDARD_NAMC">NAMC Album</option>
                    <option value="FORBES_SHARED">Forbes Shared Library</option>
                    <option value="CUSTOM_STUDENT">Custom Supplemental</option>
                  </select>
                  <button
                    type="button"
                    disabled={bulkBusy}
                    onClick={() =>
                      void runBulkUpdate(
                        { action: "UPDATE", ids: Array.from(bulkSelectedIds), layer: bulkLayer },
                        `Moved ${bulkSelectedIds.size} lesson(s) to ${layerBadge(bulkLayer).label}.`,
                        true
                      )
                    }
                    className="rounded-xl bg-[#5D1694] px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
                  >
                    Apply to {bulkSelectedIds.size} Lesson{bulkSelectedIds.size === 1 ? "" : "s"}
                  </button>
                </div>
              )}

              {activeBulkAction === "area" && (
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-stone-100">
                  <span className="text-xs text-sage-700">Move selected lessons to Subject:</span>
                  <select
                    value={bulkArea}
                    onChange={(e) => setBulkArea(e.target.value)}
                    className="rounded-xl bg-stone-50 border border-stone-200 px-3 py-1.5 text-xs font-medium"
                  >
                    {kanbanAreas.map((a) => (
                      <option key={a} value={a}>
                        {a}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={bulkBusy}
                    onClick={() =>
                      void runBulkUpdate(
                        { action: "UPDATE", ids: Array.from(bulkSelectedIds), area: bulkArea },
                        `Moved ${bulkSelectedIds.size} lesson(s) to ${bulkArea}.`,
                        true
                      )
                    }
                    className="rounded-xl bg-[#5D1694] px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
                  >
                    Apply to {bulkSelectedIds.size} Lesson{bulkSelectedIds.size === 1 ? "" : "s"}
                  </button>
                </div>
              )}

              {activeBulkAction === "album" && (
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-stone-100">
                  <span className="text-xs text-sage-700">Put selected lessons in album:</span>
                  <input
                    type="text"
                    value={bulkAlbum}
                    onChange={(e) => setBulkAlbum(e.target.value)}
                    placeholder="e.g., Primary Care of Self"
                    className="rounded-xl bg-stone-50 border border-stone-200 px-3 py-1.5 text-xs w-56"
                  />
                  <button
                    type="button"
                    disabled={bulkBusy || !bulkAlbum.trim()}
                    onClick={() =>
                      void runBulkUpdate(
                        { action: "UPDATE", ids: Array.from(bulkSelectedIds), album: bulkAlbum.trim() },
                        `Moved ${bulkSelectedIds.size} lesson(s) into "${bulkAlbum.trim()}".`,
                        true
                      )
                    }
                    className="rounded-xl bg-[#5D1694] px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
                  >
                    Apply to {bulkSelectedIds.size} Lesson{bulkSelectedIds.size === 1 ? "" : "s"}
                  </button>
                </div>
              )}

              {activeBulkAction === "level" && (
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-stone-100">
                  <span className="text-xs text-sage-700">Assign selected lessons to level:</span>
                  <select
                    value={bulkProgramId}
                    onChange={(e) => setBulkProgramId(e.target.value)}
                    className="rounded-xl bg-stone-50 border border-stone-200 px-3 py-1.5 text-xs font-medium"
                  >
                    <option value="">All Levels</option>
                    {programs.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={bulkBusy}
                    onClick={() =>
                      void runBulkUpdate(
                        {
                          action: "UPDATE",
                          ids: Array.from(bulkSelectedIds),
                          programId: bulkProgramId || null,
                        },
                        `Updated age level for ${bulkSelectedIds.size} lesson(s).`,
                        true
                      )
                    }
                    className="rounded-xl bg-[#5D1694] px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
                  >
                    Apply to {bulkSelectedIds.size} Lesson{bulkSelectedIds.size === 1 ? "" : "s"}
                  </button>
                </div>
              )}

              {activeBulkAction === "delete" && confirmBulkDelete && (
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-red-100">
                  <span className="text-xs text-red-700 font-medium">
                    Permanently delete {bulkSelectedIds.size} selected lesson{bulkSelectedIds.size === 1 ? "" : "s"}?
                  </span>
                  <button
                    type="button"
                    disabled={bulkBusy}
                    onClick={() =>
                      void runBulkUpdate(
                        { action: "DELETE", ids: Array.from(bulkSelectedIds) },
                        `Deleted ${bulkSelectedIds.size} lesson(s).`,
                        true
                      )
                    }
                    className="rounded-xl bg-red-600 px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer"
                  >
                    Yes, Delete Permanently
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmBulkDelete(false);
                      setActiveBulkAction(null);
                    }}
                    className="rounded-xl border border-stone-200 px-3 py-1.5 text-xs cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* Kanban Board View (when Organize Mode -> Kanban Board is active) */}
      {organizeMode && organizeTab === "kanban" ? (
        <div className="flex gap-3 overflow-x-auto pb-4">
          {kanbanAreas.map((colArea) => {
            const colItems = filtered.filter((i) => i.area === colArea);
            const isOver = dropTargetKey === `col:${colArea}`;
            return (
              <div
                key={colArea}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDropTargetKey(`col:${colArea}`);
                }}
                onDragLeave={() => setDropTargetKey(null)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDropTargetKey(null);
                  const id = e.dataTransfer.getData("text/plain") || draggingLessonId;
                  setDraggingLessonId(null);
                  if (!id) return;
                  const existing = items.find((i) => i.id === id);
                  if (!existing || existing.area === colArea) return;
                  void runBulkUpdate(
                    { action: "UPDATE", ids: [id], area: colArea },
                    `Moved "${existing.title}" → ${colArea}.`
                  );
                }}
                className={`w-72 shrink-0 rounded-2xl border p-3 space-y-2.5 transition-colors ${
                  isOver
                    ? "bg-[#F8F4FC] border-[#5D1694]"
                    : "bg-stone-100/70 border-stone-200"
                }`}
              >
                <div className="flex items-center justify-between px-1">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-sage-900">
                    {colArea}
                  </h3>
                  <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-sage-800 border border-stone-200">
                    {colItems.length}
                  </span>
                </div>
                <div className="space-y-2 max-h-[60vh] overflow-y-auto pr-0.5">
                  {colItems.map((item) => {
                    const checked = bulkSelectedIds.has(item.id);
                    const badge = layerBadge(item.layer);
                    return (
                      <div
                        key={item.id}
                        draggable
                        onDragStart={(e) => {
                          e.dataTransfer.setData("text/plain", item.id);
                          setDraggingLessonId(item.id);
                        }}
                        onDragEnd={() => {
                          setDraggingLessonId(null);
                          setDropTargetKey(null);
                        }}
                        className={`rounded-xl bg-white border p-2.5 space-y-1 cursor-grab active:cursor-grabbing transition-shadow ${
                          checked ? "border-[#5D1694] ring-1 ring-[#5D1694]/30" : "border-stone-200 hover:shadow-xs"
                        }`}
                      >
                        <div className="flex items-start gap-2">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleBulkLesson(item.id)}
                            className="mt-0.5 rounded border-stone-300 text-[#5D1694]"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold text-sage-900 leading-snug">
                              {item.title}
                            </p>
                            {item.album && (
                              <p className="text-[10px] text-sage-700/75 truncate mt-0.5">
                                {item.album}
                              </p>
                            )}
                          </div>
                          <GripVertical className="h-3.5 w-3.5 text-stone-300 shrink-0 mt-0.5" />
                        </div>
                        <span className={`inline-block rounded-full px-2 py-0.2 text-[9px] font-semibold ${badge.style}`}>
                          {badge.label}
                        </span>
                      </div>
                    );
                  })}
                  {colItems.length === 0 && (
                    <div className="rounded-xl border border-dashed border-stone-300 p-4 text-center text-[11px] text-sage-700/70">
                      Drop lessons here
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : reviewMode ? (
        <CurriculumReviewView
          items={items}
          programs={programs}
          isAdmin={isAdmin}
          onApplied={onCreated}
        />
      ) : plannerMode ? (
        <AmiPlannerView selectedClassroomId={selectedClassroomId} isAdmin={isAdmin} />
      ) : matrixMode ? (
        /* Interactive Classroom Progress Grid (Students × Lessons Matrix) */
        <section className="rounded-2xl bg-white border border-stone-200 overflow-hidden space-y-0">
          <div className="px-4 py-3 border-b border-stone-200 flex flex-wrap items-center justify-between gap-2 bg-stone-50/70">
            <div className="text-xs text-sage-700">
              <strong className="text-sage-900">Progress Grid:</strong> Tap any cell to cycle status (Planned → Presented → Practiced → Mastered → Clear).
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-semibold">
              <span className="rounded-md bg-amber-100 text-amber-900 px-2 py-0.5">P · Planned</span>
              <span className="rounded-md bg-sky-100 text-sky-800 px-2 py-0.5">Pr · Presented</span>
              <span className="rounded-md bg-purple-100 text-[#5D1694] px-2 py-0.5">Pc · Practiced</span>
              <span className="rounded-md bg-emerald-100 text-emerald-800 px-2 py-0.5">M · Mastered</span>
            </div>
          </div>

          {matrixLoading ? (
            <div className="p-8 text-center text-sm text-sage-700">Loading classroom progress grid...</div>
          ) : matrixStudents.length === 0 ? (
            <div className="p-8 text-center text-sm text-sage-700">
              No active students found in this classroom yet.
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-8 text-center text-sm text-sage-700">
              No lessons match your current filters.
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="min-w-full border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-stone-200 bg-stone-50">
                      <th className="sticky left-0 z-10 bg-stone-50 text-left px-3 py-2.5 font-semibold text-sage-900 min-w-[210px] max-w-[260px] border-r border-stone-200">
                        Lesson ({filtered.length})
                      </th>
                      {matrixStudents.map((stu) => (
                        <th
                          key={stu.id}
                          className="px-2 py-2.5 text-center font-semibold text-sage-800 min-w-[68px]"
                        >
                          <button
                            type="button"
                            onClick={() => onOpenStudent(stu.id)}
                            className="flex flex-col items-center gap-0.5 mx-auto hover:text-[#5D1694] cursor-pointer"
                          >
                            <span className="h-6 w-6 rounded-full bg-sage-100 text-sage-800 text-[10px] font-bold flex items-center justify-center">
                              {stu.firstName[0]}
                              {stu.lastName[0]}
                            </span>
                            <span className="text-[10px] leading-tight truncate max-w-[64px]">
                              {stu.preferredName}
                            </span>
                          </button>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {filtered.slice(0, matrixLimit).map((item) => (
                      <tr key={item.id} className="hover:bg-stone-50/50">
                        <td className="sticky left-0 z-10 bg-white px-3 py-2 border-r border-stone-200">
                          <button
                            type="button"
                            onClick={() => openLesson(item.id)}
                            className="text-left hover:text-[#5D1694] cursor-pointer block w-full"
                          >
                            <p className="font-medium text-sage-900 truncate max-w-[230px]">{item.title}</p>
                            <p className="text-[10px] text-sage-700 truncate max-w-[230px]">
                              {item.area}
                              {item.album ? ` · ${item.album}` : ""}
                            </p>
                          </button>
                        </td>
                        {matrixStudents.map((stu) => {
                          const key = `${stu.id}::${item.id}`;
                          const st = matrixProgress.get(key) ?? null;
                          const badge =
                            st === "PLANNED"
                              ? { label: "P", cls: "bg-amber-100 text-amber-900 border-amber-200" }
                              : st === "PRESENTED"
                              ? { label: "Pr", cls: "bg-sky-100 text-sky-800 border-sky-200" }
                              : st === "PRACTICED"
                              ? { label: "Pc", cls: "bg-purple-100 text-[#5D1694] border-purple-200" }
                              : st === "MASTERED"
                              ? { label: "M", cls: "bg-emerald-100 text-emerald-800 border-emerald-200" }
                              : st === "REVIEW"
                              ? { label: "R", cls: "bg-rose-100 text-rose-800 border-rose-200" }
                              : { label: "—", cls: "bg-white text-stone-300 border-stone-200 hover:border-stone-300" };
                          return (
                            <td key={stu.id} className="px-1.5 py-1.5 text-center">
                              <button
                                type="button"
                                disabled={matrixBusyKey === key}
                                title={`${stu.preferredName} — ${item.title}: ${st ?? "Not started"} (tap to cycle)`}
                                onClick={() => void cycleMatrixCell(stu.id, item.id)}
                                className={`h-8 w-11 rounded-lg border text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-50 ${badge.cls}`}
                              >
                                {badge.label}
                              </button>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {filtered.length > matrixLimit && (
                <div className="px-4 py-3 border-t border-stone-100 text-center">
                  <button
                    type="button"
                    onClick={() => setMatrixLimit((n) => n + 60)}
                    className="rounded-xl border border-stone-200 bg-white px-4 py-1.5 text-xs font-semibold text-[#5D1694] hover:bg-stone-50 cursor-pointer"
                  >
                    Show 60 more lessons ({filtered.length - matrixLimit} remaining)
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      ) : /* Collapsible Albums OR Flat Grid */
      filtered.length === 0 ? (
        <div className="rounded-2xl bg-white border border-stone-200 p-8 text-center text-sm text-sage-700/80">
          No lessons match your current filters. Try switching to <strong>All Levels</strong> or clearing your search.
        </div>
      ) : groupByAlbum || organizeMode ? (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-sage-700 px-1">
            <span>
              <strong>{groupedAlbums.length}</strong> album{groupedAlbums.length === 1 ? "" : "s"} ·{" "}
              <strong>{filtered.length}</strong> lesson{filtered.length === 1 ? "" : "s"}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setAllAlbums(true)}
                className="font-semibold text-[#5D1694] hover:underline cursor-pointer"
              >
                Expand All
              </button>
              <span className="text-stone-300">|</span>
              <button
                type="button"
                onClick={() => setAllAlbums(false)}
                className="font-semibold text-[#5D1694] hover:underline cursor-pointer"
              >
                Collapse All
              </button>
            </div>
          </div>

          {groupedAlbums.map(([albumName, albumItems]) => {
            const open = isAlbumOpen(albumName);
            const firstArea = albumItems[0]?.area ?? "";
            const firstBadge = layerBadge(albumItems[0]?.layer ?? "STANDARD_AMI");
            const allAlbumChecked = albumItems.every((i) => bulkSelectedIds.has(i.id));
            const isDropAlbum = dropTargetKey === `album:${albumName}`;
            return (
              <section
                key={albumName}
                onDragOver={(e) => {
                  if (!organizeMode) return;
                  e.preventDefault();
                  setDropTargetKey(`album:${albumName}`);
                }}
                onDragLeave={() => setDropTargetKey(null)}
                onDrop={(e) => {
                  if (!organizeMode) return;
                  e.preventDefault();
                  setDropTargetKey(null);
                  const id = e.dataTransfer.getData("text/plain") || draggingLessonId;
                  setDraggingLessonId(null);
                  if (!id) return;
                  const existing = items.find((i) => i.id === id);
                  if (!existing || existing.album === albumName) return;
                  void runBulkUpdate(
                    { action: "UPDATE", ids: [id], album: albumName, area: firstArea || existing.area },
                    `Moved "${existing.title}" → "${albumName}".`
                  );
                }}
                className={`rounded-2xl bg-white border overflow-hidden transition-colors ${
                  isDropAlbum ? "border-[#5D1694] ring-1 ring-[#5D1694]/30" : "border-stone-200"
                }`}
              >
                <div className={`px-4 py-3.5 flex items-center justify-between gap-2 transition-colors ${areaBandClass(firstArea)}`}>
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    {organizeMode && (
                      <input
                        type="checkbox"
                        checked={allAlbumChecked}
                        onChange={() => toggleBulkAlbum(albumItems)}
                        title="Select all lessons in this album"
                        className="rounded border-stone-300 text-[#5D1694] shrink-0"
                      />
                    )}
                    <button
                      type="button"
                      onClick={() => toggleAlbum(albumName)}
                      aria-expanded={open}
                      className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
                    >
                      {open ? (
                        <ChevronDown className="h-4 w-4 text-[#5D1694] shrink-0" />
                      ) : (
                        <ChevronRight className="h-4 w-4 text-sage-700 shrink-0" />
                      )}
                      <FolderOpen className="h-4 w-4 text-sage-800 shrink-0" />
                      {renamingAlbum === albumName ? (
                        <span
                          className="flex items-center gap-1.5"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <input
                            type="text"
                            value={renameAlbumDraft}
                            onChange={(e) => setRenameAlbumDraft(e.target.value)}
                            className="rounded-lg border border-[#5D1694] bg-white px-2 py-0.5 text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => void handleRenameAlbumSubmit(albumItems)}
                            className="rounded-md bg-[#5D1694] px-2 py-0.5 text-[10px] font-semibold text-white cursor-pointer"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setRenamingAlbum(null)}
                            className="text-[10px] text-sage-700 cursor-pointer"
                          >
                            Cancel
                          </button>
                        </span>
                      ) : (
                        <span className="text-sm font-semibold text-sage-900 truncate">
                          {albumName}
                        </span>
                      )}
                      <span className={`hidden sm:inline rounded-full px-2 py-0.5 text-[10px] font-semibold ${firstBadge.style}`}>
                        {firstBadge.label}
                      </span>
                    </button>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 text-xs text-sage-700">
                    {organizeMode && renamingAlbum !== albumName && (
                      <button
                        type="button"
                        onClick={() => {
                          setRenamingAlbum(albumName);
                          setRenameAlbumDraft(albumName);
                        }}
                        className="inline-flex items-center gap-1 rounded-md border border-stone-200 bg-white px-2 py-1 text-[11px] font-medium text-sage-800 hover:text-[#5D1694] cursor-pointer"
                      >
                        <Pencil className="h-3 w-3" />
                        Rename Album
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => toggleAlbum(albumName)}
                      aria-label={open ? `Collapse ${albumName}` : `Expand ${albumName}`}
                      className="flex items-center gap-2 cursor-pointer"
                    >
                      {firstArea && <span className="hidden md:inline">{firstArea}</span>}
                      <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-[11px] font-semibold text-sage-900">
                        {albumItems.length}
                      </span>
                    </button>
                  </div>
                </div>

                {open && (
                  <div className="border-t border-stone-100 divide-y divide-stone-100">
                    {albumItems.map((item, idx) => (
                      <div
                        key={item.id}
                        draggable={organizeMode}
                        onClick={() => {
                          if (!organizeMode) openLesson(item.id);
                        }}
                        onDragStart={(e) => {
                          if (!organizeMode) return;
                          e.dataTransfer.setData("text/plain", item.id);
                          setDraggingLessonId(item.id);
                        }}
                        onDragEnd={() => {
                          setDraggingLessonId(null);
                          setDropTargetKey(null);
                        }}
                        className={`px-4 py-3 flex items-center justify-between gap-2 transition-colors ${
                          !organizeMode ? "cursor-pointer hover:bg-[#F8F4FC]/60" : ""
                        } ${
                          organizeMode && bulkSelectedIds.has(item.id)
                            ? "bg-[#F8F4FC]/80"
                            : organizeMode
                            ? "hover:bg-[#F8F4FC]/40"
                            : ""
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          {organizeMode && (
                            <>
                              <GripVertical className="h-3.5 w-3.5 text-stone-300 shrink-0 cursor-grab" />
                              <input
                                type="checkbox"
                                checked={bulkSelectedIds.has(item.id)}
                                onChange={() => toggleBulkLesson(item.id)}
                                className="rounded border-stone-300 text-[#5D1694] shrink-0"
                              />
                            </>
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (organizeMode) {
                                toggleBulkLesson(item.id);
                              } else {
                                openLesson(item.id);
                              }
                            }}
                            className="text-left min-w-0 flex-1 space-y-0.5 cursor-pointer"
                          >
                            <p className="text-sm font-medium text-sage-900 truncate">{item.title}</p>
                            {item.description && (
                              <p className="text-xs text-sage-700/80 line-clamp-1">
                                {item.description}
                              </p>
                            )}
                          </button>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          {organizeMode ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                disabled={idx === 0 || bulkBusy}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void moveLessonInAlbum(albumItems, idx, idx - 1);
                                }}
                                title="Move up in sequence"
                                className="rounded-md border border-stone-200 bg-white p-1 text-sage-700 hover:bg-stone-100 disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowUp className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === albumItems.length - 1 || bulkBusy}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void moveLessonInAlbum(albumItems, idx, idx + 1);
                                }}
                                title="Move down in sequence"
                                className="rounded-md border border-stone-200 bg-white p-1 text-sage-700 hover:bg-stone-100 disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowDown className="h-3 w-3" />
                              </button>
                            </div>
                          ) : (
                            <>
                              {item.teks.map((std) => (
                                <span
                                  key={std.id}
                                  className="rounded-md bg-stone-100 text-sage-800 px-2 py-0.5 text-[10px] font-mono font-semibold"
                                >
                                  {std.code}
                                </span>
                              ))}
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openLesson(item.id);
                                }}
                                className="text-xs font-semibold text-[#5D1694] hover:underline ml-1 cursor-pointer"
                              >
                                Open →
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filtered.map(renderLessonCard)}
        </div>
      )}

      {/* Bulk Scope & Sequence Importer Modal */}
      {showImportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#26133B]/45 backdrop-blur-xs p-4">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white border border-stone-200 border-t-4 border-t-[#EDD015] p-5 sm:p-6 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-sage-900">
                  Import Scope &amp; Sequence
                </h2>
                <p className="text-xs text-sage-700/85 mt-0.5">
                  Upload a CSV file or paste directly from Excel, Google Sheets, or a plain bullet list. Duplicates are skipped automatically.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                className="rounded-lg p-1 text-sage-700 hover:bg-stone-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              <div>
                <label className="block text-[10px] font-semibold uppercase text-sage-700 mb-1">
                  Default Program
                </label>
                <select
                  value={importProgramId}
                  onChange={(e) => setImportProgramId(e.target.value)}
                  className="w-full rounded-xl bg-stone-50 border border-stone-200 px-2.5 py-2 text-xs"
                >
                  <option value="">All Programs</option>
                  {programs.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-semibold uppercase text-sage-700 mb-1">
                  Library Layer
                </label>
                <select
                  value={importLayer}
                  onChange={(e) => setImportLayer(e.target.value)}
                  className="w-full rounded-xl bg-stone-50 border border-stone-200 px-2.5 py-2 text-xs"
                >
                  <option value="FORBES_SHARED">Forbes Shared Library</option>
                  <option value="STANDARD_AMI">AMI Album</option>
                  <option value="STANDARD_NAMC">NAMC Album</option>
                  <option value="CUSTOM_STUDENT">Custom Supplemental</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-semibold uppercase text-sage-700 mb-1">
                  Default Area
                </label>
                <select
                  value={importDefaultArea}
                  onChange={(e) => setImportDefaultArea(e.target.value)}
                  className="w-full rounded-xl bg-stone-50 border border-stone-200 px-2.5 py-2 text-xs"
                >
                  <option>Practical Life</option>
                  <option>Sensorial</option>
                  <option>Mathematics</option>
                  <option>Language</option>
                  <option>Culture</option>
                  <option>Grace &amp; Courtesy</option>
                  <option>Motor &amp; Movement</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-semibold uppercase text-sage-700 mb-1">
                  Default Album
                </label>
                <input
                  type="text"
                  value={importDefaultAlbum}
                  onChange={(e) => setImportDefaultAlbum(e.target.value)}
                  placeholder="Optional binder name"
                  className="w-full rounded-xl bg-stone-50 border border-stone-200 px-2.5 py-2 text-xs"
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-semibold text-sage-800">
                  Upload .CSV File or Paste Below
                </label>
                <label className="inline-flex items-center gap-1.5 rounded-lg bg-sage-100 px-3 py-1.5 text-xs font-semibold text-sage-800 hover:bg-sage-800 hover:text-white transition-colors cursor-pointer">
                  <Upload className="h-3.5 w-3.5" />
                  Choose CSV File
                  <input
                    type="file"
                    accept=".csv,text/csv,text/plain"
                    className="hidden"
                    onChange={(e) => void handleCsvFilePicked(e.target.files?.[0] ?? null)}
                  />
                </label>
              </div>
              <textarea
                rows={7}
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                placeholder={`Paste CSV, Excel/Sheets rows, or 1 lesson per line:\n\nTitle,Area,Album\nRed Rods,Sensorial,Primary Visual\nNumber Rods,Mathematics,Primary Numbers 1-10`}
                className="w-full rounded-xl bg-stone-50 border border-stone-200 p-3 text-xs font-mono"
              />
            </div>

            {parsedImportItems.length > 0 && (
              <div className="rounded-xl bg-stone-50 border border-stone-200 p-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-sage-900">
                      Preview Checklist: {selectedImportItems.length} of {parsedImportItems.length} selected
                    </p>
                    <p className="text-[11px] text-sage-700/80">
                      {autoDetectedLevelCount > 0 && (
                        <span>{autoDetectedLevelCount} level(s) auto-detected · </span>
                      )}
                      {duplicateImportCount > 0 && (
                        <span>{duplicateImportCount} already in library (unchecked)</span>
                      )}
                      {autoDetectedLevelCount === 0 && duplicateImportCount === 0 && (
                        <span>Uncheck any rows you want to skip before importing.</span>
                      )}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setExcludedImportIndices(new Set())}
                      className="rounded-lg border border-stone-200 bg-white px-2 py-1 text-[10px] font-semibold text-sage-800 hover:bg-stone-100 cursor-pointer"
                    >
                      Select All
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setExcludedImportIndices(new Set(parsedImportItems.map((_, i) => i)))
                      }
                      className="rounded-lg border border-stone-200 bg-white px-2 py-1 text-[10px] font-semibold text-sage-800 hover:bg-stone-100 cursor-pointer"
                    >
                      Select None
                    </button>
                    {duplicateImportCount > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          const next = new Set<number>();
                          parsedImportItems.forEach((r, i) => {
                            if (r.isDuplicate) next.add(i);
                          });
                          setExcludedImportIndices(next);
                        }}
                        className="rounded-lg border border-[#5D1694]/25 bg-[#F8F4FC] px-2 py-1 text-[10px] font-semibold text-[#481278] hover:bg-[#5D1694] hover:text-white cursor-pointer"
                      >
                        Skip Duplicates
                      </button>
                    )}
                  </div>
                </div>

                <div className="relative">
                  <Search className="h-3.5 w-3.5 text-sage-700/60 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={importPreviewSearch}
                    onChange={(e) => setImportPreviewSearch(e.target.value)}
                    placeholder="Filter preview rows by lesson, area, album, or level..."
                    className="w-full rounded-lg bg-white border border-stone-200 pl-8 pr-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-[#5D1694]/20"
                  />
                </div>

                <div className="max-h-56 overflow-y-auto divide-y divide-stone-200/70 rounded-lg border border-stone-200 bg-white text-xs">
                  {filteredPreviewRows.slice(0, 200).map(({ row, idx }) => {
                    const checked = !excludedImportIndices.has(idx);
                    return (
                      <label
                        key={idx}
                        className={`px-2.5 py-2 flex items-start gap-2.5 cursor-pointer hover:bg-[#F8F4FC]/60 ${
                          !checked ? "opacity-60" : ""
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleImportRow(idx)}
                          className="mt-0.5 rounded border-stone-300 text-[#5D1694]"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-medium text-sage-900 truncate">{row.title}</span>
                            {row.isDuplicate && (
                              <span className="rounded-full bg-amber-50 border border-amber-200 text-amber-800 px-1.5 py-0.2 text-[9px] font-semibold">
                                Already in library
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[11px] text-sage-700/85">
                            <span>
                              {row.area}
                              {row.album ? ` · ${row.album}` : ""}
                            </span>
                            <span
                              className={`rounded-full px-1.5 py-0.2 text-[9px] font-semibold ${
                                row.levelAutoDetected
                                  ? "bg-[#F8F4FC] text-[#481278] border border-[#5D1694]/20"
                                  : "bg-stone-100 text-sage-700"
                              }`}
                            >
                              {row.programLabel}
                              {row.levelAutoDetected ? " (auto)" : ""}
                            </span>
                          </div>
                        </div>
                      </label>
                    );
                  })}
                  {filteredPreviewRows.length > 200 && (
                    <p className="px-3 py-2 text-[11px] text-sage-700/80 bg-stone-50">
                      Showing first 200 of {filteredPreviewRows.length} matching rows. Use the filter above to inspect more.
                    </p>
                  )}
                </div>
              </div>
            )}

            {importError && (
              <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
                {importError}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                className="rounded-xl border border-stone-200 px-4 py-2 text-xs font-semibold text-sage-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={selectedImportItems.length === 0 || importing}
                onClick={() => void handleConfirmImport()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-sage-800 px-4 py-2 text-xs font-semibold text-white hover:bg-sage-700 disabled:opacity-40 cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" />
                {importing
                  ? "Importing..."
                  : `Import ${selectedImportItems.length} Lesson${selectedImportItems.length === 1 ? "" : "s"}`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Lesson Detail Slide-Over Drawer */}
      {activeLessonId && (
        <div className="fixed inset-0 z-50 flex justify-end bg-[#26133B]/40 backdrop-blur-xs">
          <div className="w-full max-w-xl bg-stone-50 h-full shadow-2xl flex flex-col border-l border-stone-200">
            {/* Drawer Header */}
            <div className="bg-[#5D1694] text-white px-5 py-4 border-b-4 border-b-[#EDD015] flex items-start justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-[#FDF7CC] uppercase tracking-wider">
                  {detail?.item.area ?? "Loading..."}
                  {detail?.item.album ? ` · ${detail.item.album}` : ""}
                </p>
                <h2 className="text-lg font-semibold leading-snug mt-0.5 truncate">
                  {detail?.item.title ?? "Opening lesson..."}
                </h2>
              </div>
              <button
                type="button"
                onClick={closeDrawer}
                aria-label="Close lesson drawer"
                className="rounded-lg p-1.5 hover:bg-white/15 shrink-0 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Tabs */}
            <div className="bg-white border-b border-stone-200 px-4 flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setDrawerTab("roster")}
                className={`inline-flex items-center gap-1.5 px-3 py-3 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
                  drawerTab === "roster"
                    ? "border-sage-800 text-sage-800"
                    : "border-transparent text-sage-700/70 hover:text-sage-900"
                }`}
              >
                <Users className="h-3.5 w-3.5" />
                Roster &amp; Group Assign
              </button>
              {detail && (isAdmin || (Boolean(currentUserId) && detail.item.createdBy === currentUserId)) ? (
                <>
                  <button
                    type="button"
                    onClick={() => setDrawerTab("edit")}
                    className={`inline-flex items-center gap-1.5 px-3 py-3 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
                      drawerTab === "edit"
                        ? "border-sage-800 text-sage-800"
                        : "border-transparent text-sage-700/70 hover:text-sage-900"
                    }`}
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    Edit Lesson
                  </button>
                  <button
                    type="button"
                    onClick={() => setDrawerTab("teks")}
                    className={`inline-flex items-center gap-1.5 px-3 py-3 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
                      drawerTab === "teks"
                        ? "border-sage-800 text-sage-800"
                        : "border-transparent text-sage-700/70 hover:text-sage-900"
                    }`}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    TEKS Links ({selectedTeksIds.length})
                  </button>
                </>
              ) : detail ? (
                <span className="ml-auto text-[11px] text-sage-700/75 font-medium">
                  Master album · Admin-managed
                </span>
              ) : null}
            </div>

            {/* Drawer Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {detailMessage && (
                <div
                  className={`rounded-xl px-3.5 py-2.5 text-xs font-medium flex items-center gap-2 ${
                    detailMessage.type === "ok"
                      ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                      : "bg-red-50 text-red-700 border border-red-200"
                  }`}
                >
                  {detailMessage.type === "ok" && <CheckCircle2 className="h-4 w-4 shrink-0" />}
                  {detailMessage.text}
                </div>
              )}

              {detailLoading && !detail ? (
                <p className="text-sm text-sage-700 text-center py-8">Loading lesson details...</p>
              ) : detail && drawerTab === "roster" ? (
                <div className="space-y-4">
                  {/* Batch Action Bar */}
                  <div className="rounded-xl bg-[#FDF7CC] border border-[#E0C304]/45 p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#481278]">
                        {selectedRosterIds.length === 0
                          ? "Check students below to batch-assign a presentation"
                          : `${selectedRosterIds.length} student(s) selected`}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedRosterIds(
                            detail.roster
                              .filter((r) => r.status === "NOT_STARTED")
                              .map((r) => r.studentId)
                          )
                        }
                        className="text-[11px] font-semibold text-[#5D1694] underline cursor-pointer"
                      >
                        Select Not Started
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {BATCH_STATUS_ACTIONS.map((action) => (
                        <button
                          key={action.status}
                          type="button"
                          disabled={selectedRosterIds.length === 0 || batchSaving}
                          onClick={() => void applyBatchStatus(action.status)}
                          className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold disabled:opacity-40 transition-colors cursor-pointer ${action.style}`}
                        >
                          Mark {action.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Roster List */}
                  <div className="space-y-2">
                    {detail.roster.map((row) => {
                      const pill = statusPill(row.status);
                      const checked = selectedRosterIds.includes(row.studentId);
                      return (
                        <div
                          key={row.studentId}
                          className={`rounded-xl bg-white border p-3 flex items-center justify-between gap-3 transition-colors ${
                            checked ? "border-sage-800 bg-sage-100/40" : "border-stone-200"
                          }`}
                        >
                          <label className="flex items-center gap-3 min-w-0 flex-1 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleRosterStudent(row.studentId)}
                              className="rounded border-stone-300 text-sage-800 shrink-0"
                            />
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-sage-900 truncate">
                                {row.firstName} {row.lastName}
                              </p>
                              <p className="text-[11px] text-sage-700/80 truncate">
                                {row.classroomName}
                                {row.masteredAt ? ` · Mastered ${row.masteredAt}` : row.lastPresentedAt ? ` · Presented ${row.lastPresentedAt}` : ""}
                              </p>
                            </div>
                          </label>
                          <div className="flex items-center gap-2 shrink-0">
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${pill.style}`}
                            >
                              {pill.label}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                closeDrawer();
                                onOpenStudent(row.studentId);
                              }}
                              className="text-[11px] font-medium text-sage-800 hover:underline cursor-pointer"
                            >
                              Profile
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : detail && drawerTab === "edit" ? (
                <form onSubmit={(e) => void handleSaveLessonEdits(e)} className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wide text-sage-700 mb-1">
                      Lesson Title
                    </label>
                    <input
                      type="text"
                      required
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="w-full rounded-xl bg-white border border-stone-200 px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wide text-sage-700 mb-1">
                        Area
                      </label>
                      <select
                        value={editArea}
                        onChange={(e) => setEditArea(e.target.value)}
                        className="w-full rounded-xl bg-white border border-stone-200 px-3 py-2 text-sm"
                      >
                        <option>Practical Life</option>
                        <option>Sensorial</option>
                        <option>Mathematics</option>
                        <option>Language</option>
                        <option>Culture</option>
                        <option>Grace &amp; Courtesy</option>
                        <option>Motor &amp; Movement</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wide text-sage-700 mb-1">
                        Library Layer
                      </label>
                      <select
                        value={editLayer}
                        onChange={(e) => setEditLayer(e.target.value)}
                        className="w-full rounded-xl bg-white border border-stone-200 px-3 py-2 text-sm"
                      >
                        <option value="STANDARD_AMI">AMI Album</option>
                        <option value="STANDARD_NAMC">NAMC Album</option>
                        <option value="FORBES_SHARED">Forbes Shared Library</option>
                        <option value="CUSTOM_STUDENT">Custom Supplemental</option>
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wide text-sage-700 mb-1">
                        Album / Binder Name
                      </label>
                      <input
                        type="text"
                        value={editAlbum}
                        onChange={(e) => setEditAlbum(e.target.value)}
                        className="w-full rounded-xl bg-white border border-stone-200 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wide text-sage-700 mb-1">
                        Program Level
                      </label>
                      <select
                        value={editProgramId}
                        onChange={(e) => setEditProgramId(e.target.value)}
                        className="w-full rounded-xl bg-white border border-stone-200 px-3 py-2 text-sm"
                      >
                        <option value="">All Programs</option>
                        {programs.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} ({p.ageRange})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wide text-sage-700 mb-1">
                      Guide Presentation Notes
                    </label>
                    <textarea
                      rows={3}
                      value={editDescription}
                      onChange={(e) => setEditDescription(e.target.value)}
                      className="w-full rounded-xl bg-white border border-stone-200 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wide text-sage-700 mb-1">
                      Parent-Friendly Explanation
                    </label>
                    <textarea
                      rows={2}
                      value={editParentSummary}
                      onChange={(e) => setEditParentSummary(e.target.value)}
                      className="w-full rounded-xl bg-white border border-stone-200 px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                    {confirmDeleteSingle ? (
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={async () => {
                            if (!detail) return;
                            const res = await fetch(
                              `/api/curriculum/${encodeURIComponent(detail.item.id)}`,
                              { method: "DELETE" }
                            );
                            if (res.ok) {
                              setConfirmDeleteSingle(false);
                              closeDrawer();
                              setMessage(`Deleted "${detail.item.title}".`);
                              onCreated();
                            } else {
                              const err = (await res.json().catch(() => ({}))) as { error?: string };
                              setDetailMessage({
                                type: "error",
                                text: err.error ?? "Could not delete lesson.",
                              });
                            }
                          }}
                          className="rounded-xl bg-red-600 px-3 py-2 text-xs font-semibold text-white cursor-pointer"
                        >
                          Confirm Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteSingle(false)}
                          className="rounded-xl border border-stone-200 px-2.5 py-2 text-xs cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteSingle(true)}
                        className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete Lesson
                      </button>
                    )}
                    <button
                      type="submit"
                      disabled={editSaving}
                      className="inline-flex items-center gap-2 rounded-xl bg-sage-800 px-4 py-2 text-sm font-medium text-white hover:bg-sage-700 disabled:opacity-50 cursor-pointer"
                    >
                      <Save className="h-4 w-4" />
                      {editSaving ? "Saving..." : "Save Changes"}
                    </button>
                  </div>
                </form>
              ) : detail && drawerTab === "teks" ? (
                <div className="space-y-4">
                  <div className="relative">
                    <Search className="h-4 w-4 text-sage-700/60 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="search"
                      value={teksSearch}
                      onChange={(e) => setTeksSearch(e.target.value)}
                      placeholder="Filter TEKS codes or descriptions..."
                      className="w-full rounded-xl bg-white border border-stone-200 pl-9 pr-3 py-2 text-sm"
                    />
                  </div>
                  <div className="space-y-2">
                    {filteredTeks.map((std) => {
                      const checked = selectedTeksIds.includes(std.id);
                      return (
                        <label
                          key={std.id}
                          className={`rounded-xl bg-white border p-3 flex items-start gap-3 cursor-pointer ${
                            checked ? "border-sage-800 bg-sage-100/40" : "border-stone-200"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setSelectedTeksIds((prev) =>
                                prev.includes(std.id)
                                  ? prev.filter((id) => id !== std.id)
                                  : [...prev, std.id]
                              )
                            }
                            className="mt-0.5 rounded border-stone-300 text-sage-800"
                          />
                          <div className="space-y-0.5">
                            <p className="text-xs font-mono font-semibold text-sage-900">
                              {std.code} · {std.subject} ({std.gradeBand})
                            </p>
                            <p className="text-xs text-sage-900/80">{std.description}</p>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={teksSaving}
                      onClick={() => void handleSaveTeks()}
                      className="inline-flex items-center gap-2 rounded-xl bg-sage-800 px-4 py-2 text-sm font-medium text-white hover:bg-sage-700 disabled:opacity-50 cursor-pointer"
                    >
                      <Save className="h-4 w-4" />
                      {teksSaving ? "Saving..." : "Save TEKS Alignment"}
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
