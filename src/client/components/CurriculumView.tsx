import { useMemo, useState } from "react";
import { BookOpen, CheckCircle2, Plus, Search, X } from "lucide-react";
import type { CurriculumItem, Program } from "../types.ts";

interface CurriculumViewProps {
  items: CurriculumItem[];
  areas: string[];
  programs: Program[];
  onCreated: () => void;
}

const LAYER_TABS = [
  { key: "", label: "All Layers" },
  { key: "STANDARD_AMI", label: "AMI" },
  { key: "STANDARD_NAMC", label: "NAMC" },
  { key: "FORBES_SHARED", label: "Forbes Shared Library" },
  { key: "CUSTOM_STUDENT", label: "Custom" },
];

function layerBadge(layer: string): { label: string; style: string } {
  if (layer === "STANDARD_AMI") {
    return { label: "AMI Album", style: "bg-sage-100 text-sage-800" };
  }
  if (layer === "STANDARD_NAMC") {
    return { label: "NAMC Album", style: "bg-sky-50 text-sky-800" };
  }
  if (layer === "FORBES_SHARED") {
    return { label: "Forbes Shared", style: "bg-terracotta-100 text-terracotta-500" };
  }
  return { label: "Custom", style: "bg-stone-100 text-sage-700" };
}

export function CurriculumView({ items, areas, programs, onCreated }: CurriculumViewProps) {
  const [layerFilter, setLayerFilter] = useState("");
  const [areaFilter, setAreaFilter] = useState("");
  const [query, setQuery] = useState("");
  const [showAddForm, setShowAddForm] = useState(false);

  const [title, setTitle] = useState("");
  const [area, setArea] = useState("Practical Life");
  const [programId, setProgramId] = useState(programs[1]?.id ?? "");
  const [album, setAlbum] = useState("");
  const [description, setDescription] = useState("");
  const [parentSummary, setParentSummary] = useState("");
  const [shareToLibrary, setShareToLibrary] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (layerFilter && item.layer !== layerFilter) return false;
      if (areaFilter && item.area !== areaFilter) return false;
      if (q) {
        const teksText = item.teks.map((t) => t.code).join(" ");
        return `${item.title} ${item.area} ${item.album ?? ""} ${item.description ?? ""} ${teksText}`
          .toLowerCase()
          .includes(q);
      }
      return true;
    });
  }, [items, layerFilter, areaFilter, query]);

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

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-sage-900">Curriculum &amp; TEKS Library</h1>
          <p className="text-sm text-sage-700/80">
            3-layer Montessori engine: preloaded AMI + NAMC albums plus supplemental lessons shared across Forbes Academy.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAddForm((prev) => !prev)}
          className="inline-flex items-center gap-2 rounded-xl bg-sage-800 px-4 py-2.5 text-sm font-medium text-stone-50 hover:bg-sage-700 shrink-0 cursor-pointer"
        >
          {showAddForm ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          {showAddForm ? "Close" : "Add Supplemental Lesson"}
        </button>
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

      {/* Filters */}
      <div className="space-y-3">
        <div className="flex flex-wrap gap-1.5">
          {LAYER_TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setLayerFilter(tab.key)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium border transition-colors cursor-pointer ${
                layerFilter === tab.key
                  ? "bg-sage-800 text-stone-50 border-sage-800"
                  : "bg-white text-sage-800 border-stone-200 hover:bg-stone-50"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-sage-700/60 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search lesson title, album, or TEKS code..."
              className="w-full rounded-xl bg-white border border-stone-200 pl-9 pr-3 py-2 text-sm"
            />
          </div>
          <select
            value={areaFilter}
            onChange={(e) => setAreaFilter(e.target.value)}
            className="rounded-xl bg-white border border-stone-200 px-3 py-2 text-sm"
          >
            <option value="">All Areas</option>
            {areas.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Curriculum Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {filtered.map((item) => {
          const badge = layerBadge(item.layer);
          return (
            <article
              key={item.id}
              className="rounded-2xl bg-white border border-stone-200 p-4 space-y-2.5 flex flex-col justify-between"
            >
              <div className="space-y-2">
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
                  <p className="text-xs text-sage-900/80 leading-relaxed">{item.description}</p>
                )}
                {item.parentFriendlySummary && (
                  <p className="text-xs text-sage-800 bg-sage-100/60 rounded-lg px-2.5 py-1.5">
                    <span className="font-semibold">For parents: </span>
                    {item.parentFriendlySummary}
                  </p>
                )}
              </div>

              {item.teks.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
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
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
