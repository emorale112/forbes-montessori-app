import { useEffect, useMemo, useState } from "react";
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  FolderOpen,
  LayoutGrid,
  Plus,
  Save,
  Search,
  SlidersHorizontal,
  Sparkles,
  Upload,
  Users,
  X,
} from "lucide-react";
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
  const [expandedAlbums, setExpandedAlbums] = useState<Record<string, boolean>>({});
  const [showAddForm, setShowAddForm] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [importText, setImportText] = useState("");
  const [importProgramId, setImportProgramId] = useState(programs[1]?.id ?? "");
  const [importLayer, setImportLayer] = useState("FORBES_SHARED");
  const [importDefaultArea, setImportDefaultArea] = useState("Practical Life");
  const [importDefaultAlbum, setImportDefaultAlbum] = useState("");
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [excludedImportIndices, setExcludedImportIndices] = useState<Set<number>>(new Set());
  const [importPreviewSearch, setImportPreviewSearch] = useState("");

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
    if (programFilter && programFilter !== (activeClassroom?.programId ?? "")) n += 1;
    return n;
  }, [sortBy, layerFilter, teksFilter, programFilter, activeClassroom?.programId]);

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

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matched = items.filter((item) => {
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
  }, [items, programFilter, layerFilter, areaFilter, teksFilter, sortBy, query]);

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
  }

  function closeDrawer() {
    setActiveLessonId(null);
    setDetail(null);
    setSelectedRosterIds([]);
    setDetailMessage(null);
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
            Click any lesson to view classroom mastery, batch-assign a group presentation, edit notes, or link Texas TEKS standards.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setShowImportModal(true);
              setImportError(null);
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-white border border-stone-200 px-3.5 py-2.5 text-sm font-medium text-sage-900 hover:bg-sage-100 cursor-pointer"
          >
            <Upload className="h-4 w-4 text-sage-800" />
            Import Scope &amp; Sequence
          </button>
          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="inline-flex items-center gap-2 rounded-xl bg-sage-800 px-4 py-2.5 text-sm font-medium text-stone-50 hover:bg-sage-700 cursor-pointer"
          >
            {showAddForm ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            {showAddForm ? "Close" : "Add Lesson"}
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

      {/* Beginner-Friendly Search + Quick Subject Pills + Collapsible Advanced Filters */}
      <div className="space-y-3">
        {/* Top Row: Search + Filters & Sort Toggle + View Toggle */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="h-4 w-4 text-sage-700/60 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by lesson, album, or topic..."
              className="w-full rounded-xl bg-white border border-stone-200 pl-9 pr-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#5D1694]/25"
            />
          </div>

          <button
            type="button"
            onClick={() => setShowAdvancedFilters((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
              showAdvancedFilters || activeAdvancedCount > 0
                ? "bg-[#F8F4FC] border-[#5D1694]/40 text-[#481278]"
                : "bg-white border-stone-200 text-sage-800 hover:bg-stone-50"
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Filters &amp; Sort
            {activeAdvancedCount > 0 && (
              <span className="rounded-full bg-[#5D1694] text-white px-1.5 py-0.2 text-[10px] font-bold">
                {activeAdvancedCount}
              </span>
            )}
          </button>

          <div className="inline-flex rounded-xl bg-white border border-stone-200 p-1">
            <button
              type="button"
              onClick={() => setGroupByAlbum(true)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
                groupByAlbum ? "bg-sage-100 text-sage-800" : "text-sage-700/70"
              }`}
            >
              <FolderOpen className="h-3.5 w-3.5" />
              By Album
            </button>
            <button
              type="button"
              onClick={() => setGroupByAlbum(false)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
                !groupByAlbum ? "bg-sage-100 text-sage-800" : "text-sage-700/70"
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Grid
            </button>
          </div>
        </div>

        {/* Friendly Subject Area Quick-Pills with Live Counts */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setAreaFilter("")}
            className={`rounded-full px-3 py-1.5 text-xs font-medium border transition-colors cursor-pointer ${
              areaFilter === ""
                ? "bg-sage-800 text-stone-50 border-sage-800"
                : "bg-white text-sage-800 border-stone-200 hover:bg-stone-50"
            }`}
          >
            All Areas ({areaCounts.total})
          </button>
          {areas.map((a) => {
            const count = areaCounts.map.get(a) ?? 0;
            if (count === 0 && areaFilter !== a) return null;
            return (
              <button
                key={a}
                type="button"
                onClick={() => setAreaFilter(areaFilter === a ? "" : a)}
                className={`rounded-full px-3 py-1.5 text-xs font-medium border transition-colors cursor-pointer ${
                  areaFilter === a
                    ? "bg-sage-800 text-stone-50 border-sage-800"
                    : "bg-white text-sage-800 border-stone-200 hover:bg-stone-50"
                }`}
              >
                {a} ({count})
              </button>
            );
          })}
        </div>

        {/* Classroom Auto-Level Banner */}
        {activeClassroom && programFilter === activeClassroom.programId && (
          <div className="rounded-xl bg-[#F8F4FC] border border-[#5D1694]/20 px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#481278]">
            <span>
              Showing <strong>{activeClassroom.name}</strong>&apos;s level (
              <strong>{programs.find((p) => p.id === activeClassroom.programId)?.name ?? "Matched Program"}</strong>
              ) — {filtered.length} lesson{filtered.length === 1 ? "" : "s"}
            </span>
            <button
              type="button"
              onClick={() => setProgramFilter("")}
              className="font-semibold underline hover:text-[#26133B] cursor-pointer"
            >
              Show All Levels
            </button>
          </div>
        )}

        {/* Collapsible Advanced Filters & Sort Panel */}
        {showAdvancedFilters && (
          <section className="rounded-2xl bg-white border border-stone-200 p-4 space-y-4 shadow-xs">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-sage-700 mb-1">
                  Sort By
                </label>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                  className="w-full rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-xs font-medium text-sage-900"
                >
                  <option value="sequence">Album Sequence (Default)</option>
                  <option value="title_asc">Lesson Title (A → Z)</option>
                  <option value="title_desc">Lesson Title (Z → A)</option>
                  <option value="area">Subject Area (A → Z)</option>
                  <option value="teks_first">Texas TEKS Aligned First</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-sage-700 mb-1">
                  Developmental Level
                </label>
                <select
                  value={programFilter}
                  onChange={(e) => setProgramFilter(e.target.value)}
                  className="w-full rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-xs font-medium text-sage-900"
                >
                  <option value="">All Levels ({items.length})</option>
                  {programs.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.ageRange})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-sage-700 mb-1">
                  Texas TEKS Alignment
                </label>
                <select
                  value={teksFilter}
                  onChange={(e) => setTeksFilter(e.target.value as typeof teksFilter)}
                  className="w-full rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-xs font-medium text-sage-900"
                >
                  <option value="ALL">Show All Lessons</option>
                  <option value="HAS_TEKS">With TEKS Standards Only</option>
                  <option value="NO_TEKS">Without TEKS Links Yet</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-stone-100">
              <div className="space-y-1">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-sage-700">
                  Library Layer
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {LAYER_TABS.map((tab) => (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setLayerFilter(tab.key)}
                      className={`rounded-full px-3 py-1 text-xs font-medium border transition-colors cursor-pointer ${
                        layerFilter === tab.key
                          ? "bg-[#5D1694] text-white border-[#5D1694]"
                          : "bg-stone-50 text-sage-800 border-stone-200 hover:bg-stone-100"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {hasAnyCurriculumFilters && (
                <button
                  type="button"
                  onClick={resetCurriculumFilters}
                  className="inline-flex items-center gap-1 rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs font-semibold text-sage-800 hover:bg-stone-100 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                  Reset All Filters
                </button>
              )}
            </div>
          </section>
        )}
      </div>

      {/* Collapsible Albums OR Flat Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-white border border-stone-200 p-8 text-center text-sm text-sage-700/80">
          No lessons match your current filters. Try switching to <strong>All Levels</strong> or clearing your search.
        </div>
      ) : groupByAlbum ? (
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
            return (
              <section
                key={albumName}
                className="rounded-2xl bg-white border border-stone-200 overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => toggleAlbum(albumName)}
                  aria-expanded={open}
                  className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-[#F8F4FC]/60 transition-colors cursor-pointer text-left"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {open ? (
                      <ChevronDown className="h-4 w-4 text-[#5D1694] shrink-0" />
                    ) : (
                      <ChevronRight className="h-4 w-4 text-sage-700 shrink-0" />
                    )}
                    <FolderOpen className="h-4 w-4 text-sage-800 shrink-0" />
                    <span className="text-sm font-semibold text-sage-900 truncate">
                      {albumName}
                    </span>
                    <span className={`hidden sm:inline rounded-full px-2 py-0.5 text-[10px] font-semibold ${firstBadge.style}`}>
                      {firstBadge.label}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 text-xs text-sage-700">
                    {firstArea && <span className="hidden md:inline">{firstArea}</span>}
                    <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-[11px] font-semibold text-sage-900">
                      {albumItems.length}
                    </span>
                  </div>
                </button>

                {open && (
                  <div className="border-t border-stone-100 divide-y divide-stone-100">
                    {albumItems.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => openLesson(item.id)}
                        className="w-full px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-left hover:bg-[#F8F4FC]/40 transition-colors cursor-pointer"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <p className="text-sm font-medium text-sage-900">{item.title}</p>
                          {item.description && (
                            <p className="text-xs text-sage-700/80 line-clamp-1">
                              {item.description}
                            </p>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          {item.teks.map((std) => (
                            <span
                              key={std.id}
                              className="rounded-md bg-stone-100 text-sage-800 px-2 py-0.5 text-[10px] font-mono font-semibold"
                            >
                              {std.code}
                            </span>
                          ))}
                          <span className="text-xs font-semibold text-[#5D1694] ml-1">
                            Open →
                          </span>
                        </div>
                      </button>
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
            <div className="bg-white border-b border-stone-200 px-4 flex gap-1 shrink-0">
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
                  <div className="flex justify-end pt-2">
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
