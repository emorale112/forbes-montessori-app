import { useEffect, useRef, useState } from "react";
import { Eraser, ImagePlus, PenTool, Sparkles, Undo2 } from "lucide-react";

interface HandwritingPadProps {
  onTranscribed: (text: string) => void;
  onAttachImage: (file: File) => void;
}

interface Point {
  x: number;
  y: number;
}

interface Stroke {
  points: Point[];
  width: number;
}

export function HandwritingPad({ onTranscribed, onAttachImage }: HandwritingPadProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const strokesRef = useRef<Stroke[]>([]);
  const currentStrokeRef = useRef<Stroke | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const [strokeCount, setStrokeCount] = useState(0);
  const [penWidth, setPenWidth] = useState<number>(3);
  const [penOnly, setPenOnly] = useState<boolean>(false);
  const [converting, setConverting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function redrawCanvas() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const { width, height } = canvas;
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, width, height);

    // Light notebook ruled lines for comfortable handwriting
    ctx.strokeStyle = "#EFE9F7";
    ctx.lineWidth = 1;
    for (let y = 44; y < height; y += 38) {
      ctx.beginPath();
      ctx.moveTo(16, y);
      ctx.lineTo(width - 16, y);
      ctx.stroke();
    }

    // Draw saved strokes in high-contrast dark plum ink
    ctx.strokeStyle = "#26133B";
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    const allStrokes = currentStrokeRef.current
      ? [...strokesRef.current, currentStrokeRef.current]
      : strokesRef.current;

    for (const stroke of allStrokes) {
      if (stroke.points.length === 0) continue;
      ctx.lineWidth = stroke.width;
      ctx.beginPath();
      ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
      if (stroke.points.length === 1) {
        ctx.lineTo(stroke.points[0].x + 0.5, stroke.points[0].y + 0.5);
      } else {
        for (let i = 1; i < stroke.points.length; i += 1) {
          ctx.lineTo(stroke.points[i].x, stroke.points[i].y);
        }
      }
      ctx.stroke();
    }
  }

  useEffect(() => {
    redrawCanvas();
  }, []);

  function getPoint(e: React.PointerEvent<HTMLCanvasElement>): Point {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  }

  function handlePointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    // Only allow a single active drawing pointer at once (stops palm creating straight jump lines)
    if (activePointerIdRef.current !== null && activePointerIdRef.current !== e.pointerId) {
      return;
    }

    // Automatically lock into Apple Pencil / stylus-only mode on the first pen contact
    if (e.pointerType === "pen") {
      if (!penOnly) setPenOnly(true);
    } else {
      if (penOnly) return;
      // Reject wide palm contacts even when still in finger mode
      if (e.pointerType === "touch" && (e.width > 24 || e.height > 24)) {
        return;
      }
    }

    e.preventDefault();
    setError(null);
    activePointerIdRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    currentStrokeRef.current = {
      points: [getPoint(e)],
      width: penWidth,
    };
    redrawCanvas();
  }

  function handlePointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (activePointerIdRef.current !== e.pointerId) return;
    if (penOnly && e.pointerType !== "pen") return;
    if (!currentStrokeRef.current) return;
    e.preventDefault();
    currentStrokeRef.current.points.push(getPoint(e));
    redrawCanvas();
  }

  function handlePointerUp(e: React.PointerEvent<HTMLCanvasElement>) {
    if (activePointerIdRef.current !== e.pointerId) return;
    activePointerIdRef.current = null;
    if (!currentStrokeRef.current) return;
    strokesRef.current.push(currentStrokeRef.current);
    currentStrokeRef.current = null;
    setStrokeCount(strokesRef.current.length);
    redrawCanvas();
  }

  function handleUndo() {
    strokesRef.current.pop();
    setStrokeCount(strokesRef.current.length);
    redrawCanvas();
  }

  function handleClear() {
    strokesRef.current = [];
    currentStrokeRef.current = null;
    setStrokeCount(0);
    setError(null);
    redrawCanvas();
  }

  async function handleConvertToText() {
    const canvas = canvasRef.current;
    if (!canvas || strokesRef.current.length === 0) {
      setError("Write a quick note on the pad first.");
      return;
    }

    setConverting(true);
    setError(null);
    try {
      const imageDataUrl = canvas.toDataURL("image/jpeg", 0.92);
      const res = await fetch("/api/ocr/handwriting", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageDataUrl }),
      });
      const data = (await res.json()) as { text?: string; error?: string };
      if (!res.ok || !data.text) {
        throw new Error(data.error ?? "Could not convert handwriting.");
      }
      onTranscribed(data.text);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Conversion failed.");
    } finally {
      setConverting(false);
    }
  }

  function handleAttachAsImage() {
    const canvas = canvasRef.current;
    if (!canvas || strokesRef.current.length === 0) {
      setError("Write or sketch something first.");
      return;
    }
    canvas.toBlob((blob) => {
      if (!blob) return;
      const stamp = new Date().toISOString().slice(11, 19).replace(/:/g, "");
      const file = new File([blob], `handwritten-note-${stamp}.png`, { type: "image/png" });
      onAttachImage(file);
    }, "image/png");
  }

  return (
    <div className="rounded-2xl bg-sage-100/50 border border-sage-800/15 p-3.5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-sage-900">
          <PenTool className="h-3.5 w-3.5 text-sage-800" />
          Stylus / Apple Pencil Pad
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setPenOnly((prev) => !prev)}
            className={`rounded-lg px-2 py-1 text-[11px] font-medium border cursor-pointer ${
              penOnly
                ? "bg-[#5D1694] text-white border-[#5D1694]"
                : "bg-white text-sage-800 border-stone-200"
            }`}
            title="Ignore finger/palm touches and draw only with Apple Pencil or stylus"
          >
            {penOnly ? "Pencil Only ✓" : "Palm Reject"}
          </button>
          <button
            type="button"
            onClick={() => setPenWidth(2.5)}
            className={`rounded-lg px-2 py-1 text-[11px] font-medium border cursor-pointer ${
              penWidth === 2.5
                ? "bg-sage-800 text-white border-sage-800"
                : "bg-white text-sage-800 border-stone-200"
            }`}
          >
            Fine
          </button>
          <button
            type="button"
            onClick={() => setPenWidth(4.5)}
            className={`rounded-lg px-2 py-1 text-[11px] font-medium border cursor-pointer ${
              penWidth === 4.5
                ? "bg-sage-800 text-white border-sage-800"
                : "bg-white text-sage-800 border-stone-200"
            }`}
          >
            Medium
          </button>
          <button
            type="button"
            disabled={strokeCount === 0}
            onClick={handleUndo}
            className="inline-flex items-center gap-1 rounded-lg bg-white border border-stone-200 px-2 py-1 text-[11px] font-medium text-sage-800 disabled:opacity-40 cursor-pointer"
          >
            <Undo2 className="h-3 w-3" />
            Undo
          </button>
          <button
            type="button"
            disabled={strokeCount === 0}
            onClick={handleClear}
            className="inline-flex items-center gap-1 rounded-lg bg-white border border-stone-200 px-2 py-1 text-[11px] font-medium text-sage-800 disabled:opacity-40 cursor-pointer"
          >
            <Eraser className="h-3 w-3" />
            Clear
          </button>
        </div>
      </div>

      <div
        className="rounded-xl overflow-hidden border border-stone-200 bg-white shadow-inner select-none"
        style={{ WebkitUserSelect: "none", WebkitTouchCallout: "none", touchAction: "none" }}
      >
        <canvas
          ref={canvasRef}
          width={900}
          height={260}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          style={{ touchAction: "none", WebkitUserSelect: "none", WebkitTouchCallout: "none" }}
          className="w-full h-48 sm:h-56 cursor-crosshair block select-none"
        />
      </div>

      {error && (
        <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] text-sage-700/80">
          {penOnly
            ? "Apple Pencil Only is active — resting your hand won't draw stray marks."
            : "Tip: Writing with Apple Pencil automatically locks on palm rejection."}
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={strokeCount === 0}
            onClick={handleAttachAsImage}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-stone-200 px-3 py-1.5 text-xs font-semibold text-sage-900 hover:bg-stone-50 disabled:opacity-40 cursor-pointer"
          >
            <ImagePlus className="h-3.5 w-3.5" />
            Attach as Image
          </button>
          <button
            type="button"
            disabled={strokeCount === 0 || converting}
            onClick={() => void handleConvertToText()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-sage-800 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-sage-700 disabled:opacity-40 cursor-pointer"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#EDD015]" />
            {converting ? "Converting..." : "Convert to Text"}
          </button>
        </div>
      </div>
    </div>
  );
}
