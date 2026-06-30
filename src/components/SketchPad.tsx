import React, { useRef, useState, useEffect } from "react";
import { Point, Stroke } from "../types";
import { Trash2, RotateCcw, Paintbrush, Eraser } from "lucide-react";

interface SketchPadProps {
  initialDrawing?: string;
  onSave: (drawingJson: string) => void;
  strokeColor?: string;
  onClose: () => void;
}

export default function SketchPad({
  initialDrawing,
  onSave,
  strokeColor = "#1e293b",
  onClose,
}: SketchPadProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [currentStroke, setCurrentStroke] = useState<Point[]>([]);
  const [brushColor, setBrushColor] = useState(strokeColor);
  const [brushWidth, setBrushWidth] = useState(3);
  const [mode, setMode] = useState<"draw" | "erase">("draw");

  // Load initial drawing strokes
  useEffect(() => {
    if (initialDrawing) {
      try {
        const parsed = JSON.parse(initialDrawing);
        if (Array.isArray(parsed)) {
          setStrokes(parsed);
        }
      } catch (e) {
        console.error("Failed to parse initial drawing:", e);
      }
    }
  }, [initialDrawing]);

  // Redraw strokes whenever strokes list changes
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Clear and match device pixel ratio for smooth drawing
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // Draw all completed strokes
    strokes.forEach((stroke) => {
      if (stroke.points.length < 1) return;
      ctx.beginPath();
      ctx.strokeStyle = stroke.color;
      ctx.lineWidth = stroke.width;

      ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
      for (let i = 1; i < stroke.points.length; i++) {
        ctx.lineTo(stroke.points[i].x, stroke.points[i].y);
      }
      ctx.stroke();
    });

    // Draw current active stroke
    if (currentStroke.length > 0) {
      ctx.beginPath();
      ctx.strokeStyle = mode === "erase" ? "#fef08a" : brushColor; // Use sticky color or brush color
      ctx.lineWidth = brushWidth;
      ctx.moveTo(currentStroke[0].x, currentStroke[0].y);
      for (let i = 1; i < currentStroke.length; i++) {
        ctx.lineTo(currentStroke[i].x, currentStroke[i].y);
      }
      ctx.stroke();
    }
  }, [strokes, currentStroke, brushColor, brushWidth, mode]);

  const getCoordinates = (e: React.MouseEvent | React.TouchEvent): Point | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();

    let clientX = 0;
    let clientY = 0;

    if ("touches" in e) {
      if (e.touches.length === 0) return null;
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
    } else {
      clientX = e.clientX;
      clientY = e.clientY;
    }

    // Map client coordinates back to our 200x200 design canvas dimensions
    const x = ((clientX - rect.left) / rect.width) * canvas.width;
    const y = ((clientY - rect.top) / rect.height) * canvas.height;

    return { x, y };
  };

  const handleStart = (e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    const coords = getCoordinates(e);
    if (!coords) return;

    setIsDrawing(true);
    setCurrentStroke([coords]);
  };

  const handleMove = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isDrawing) return;
    e.preventDefault();
    const coords = getCoordinates(e);
    if (!coords) return;

    setCurrentStroke((prev) => [...prev, coords]);
  };

  const handleEnd = () => {
    if (!isDrawing) return;
    setIsDrawing(false);

    if (currentStroke.length > 0) {
      const newStroke: Stroke = {
        points: currentStroke,
        color: mode === "erase" ? "transparent" : brushColor, // Treat transparent as erasure, or filter out
        width: brushWidth,
      };

      let updatedStrokes = [...strokes];
      if (mode === "erase") {
        // Simple erasure: remove points close to eraser line, or just push a "white/background color" stroke.
        // For simple SVG rendering, pushing a "matching background" path works wonderfully or deleting intersecting lines.
        // Let's implement background-color stroke as "eraser" (which works beautifully on post-its!)
        // However, let's use actual post-it colored stroke for eraser, or filter out strokes close to eraser coordinates.
        // Let's push stroke with "#00000000" color or background color of current post-it.
        // Wait, pushing standard eraser stroke is simplest. Let's make the color "transparent" and handle it as background color,
        // or just let user undo or clear. Better yet, let's make eraser have a specific color of "eraser" (e.g. matching parent post-it color).
        // Let's pass the actual background color or just draw in the post-it's color!
        newStroke.color = "eraser"; // we will resolve this to parent background color in rendering
      }

      updatedStrokes.push(newStroke);
      setStrokes(updatedStrokes);
      onSave(JSON.stringify(updatedStrokes));
    }
    setCurrentStroke([]);
  };

  const handleUndo = () => {
    const updated = strokes.slice(0, -1);
    setStrokes(updated);
    onSave(JSON.stringify(updated));
  };

  const handleClear = () => {
    setStrokes([]);
    onSave(JSON.stringify([]));
  };

  return (
    <div className="flex flex-col h-full bg-white rounded-lg shadow-xl overflow-hidden border border-slate-200">
      <div className="flex justify-between items-center bg-slate-50 px-3 py-2 border-b border-slate-100">
        <span className="text-xs font-semibold text-slate-700 flex items-center gap-1">
          <Paintbrush className="w-3.5 h-3.5" /> 그림 그리기 패드
        </span>
        <button
          onClick={onClose}
          className="text-xs text-slate-500 hover:text-slate-700 font-medium hover:bg-slate-200 px-2 py-0.5 rounded"
        >
          닫기
        </button>
      </div>

      <div className="relative flex-1 bg-amber-50/20 p-2 flex items-center justify-center">
        {/* Aspect locked Drawing Area */}
        <canvas
          id="sketch-canvas"
          ref={canvasRef}
          width={400}
          height={400}
          onMouseDown={handleStart}
          onMouseMove={handleMove}
          onMouseUp={handleEnd}
          onMouseLeave={handleEnd}
          onTouchStart={handleStart}
          onTouchMove={handleMove}
          onTouchEnd={handleEnd}
          className="bg-amber-50/10 border border-slate-200 rounded cursor-crosshair w-full aspect-square max-w-[280px]"
        />
      </div>

      {/* Control Tools */}
      <div className="bg-slate-50 p-2 border-t border-slate-100 flex flex-col gap-2">
        {/* Colors and Brush size */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex gap-1.5">
            {["#1e293b", "#ef4444", "#3b82f6", "#10b981", "#f59e0b"].map((color) => (
              <button
                key={color}
                onClick={() => {
                  setBrushColor(color);
                  setMode("draw");
                }}
                className={`w-6 h-6 rounded-full border transition-all ${
                  brushColor === color && mode === "draw"
                    ? "ring-2 ring-indigo-500 ring-offset-1 scale-110"
                    : "border-slate-300"
                }`}
                style={{ backgroundColor: color }}
              />
            ))}
          </div>

          <div className="flex items-center gap-1 bg-white border border-slate-200 rounded p-1">
            {[2, 4, 8].map((size) => (
              <button
                key={size}
                onClick={() => setBrushWidth(size)}
                className={`text-[10px] px-1.5 py-0.5 rounded font-medium transition ${
                  brushWidth === size
                    ? "bg-indigo-500 text-white"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                {size === 2 ? "얇게" : size === 4 ? "중간" : "굵게"}
              </button>
            ))}
          </div>
        </div>

        {/* Action controls */}
        <div className="flex justify-between items-center gap-2 mt-1">
          <div className="flex gap-1">
            <button
              onClick={() => setMode("draw")}
              className={`flex items-center gap-1 text-xs px-2.5 py-1 rounded transition border ${
                mode === "draw"
                  ? "bg-indigo-50 text-indigo-600 border-indigo-200"
                  : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
              }`}
            >
              <Paintbrush className="w-3 h-3" /> 그리기
            </button>
            <button
              onClick={() => setMode("erase")}
              className={`flex items-center gap-1 text-xs px-2.5 py-1 rounded transition border ${
                mode === "erase"
                  ? "bg-rose-50 text-rose-600 border-rose-200"
                  : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
              }`}
            >
              <Eraser className="w-3 h-3" /> 지우개
            </button>
          </div>

          <div className="flex gap-1">
            <button
              onClick={handleUndo}
              disabled={strokes.length === 0}
              className="p-1 text-slate-500 hover:text-indigo-600 hover:bg-white rounded border border-transparent hover:border-slate-200 disabled:opacity-40 disabled:hover:bg-transparent"
              title="실행 취소"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={handleClear}
              disabled={strokes.length === 0}
              className="p-1 text-slate-500 hover:text-rose-600 hover:bg-white rounded border border-transparent hover:border-slate-200 disabled:opacity-40 disabled:hover:bg-transparent"
              title="전체 지우기"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
