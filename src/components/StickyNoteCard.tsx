import React, { useState, useRef, useEffect } from "react";
import { StickyNote, Stroke } from "../types";
import { STICKY_COLORS, StickyColor } from "../lib/colors";
import { saveStickyNote, deleteStickyNote } from "../lib/sync";
import { Edit2, Trash2, Check, Paintbrush, User, GripHorizontal } from "lucide-react";
import SketchPad from "./SketchPad";

interface StickyNoteCardProps {
  key?: string;
  note: StickyNote;
  boardId: string;
  currentUserProfile: { id: string; name: string; color: string };
  zoom: number;
  onDragStart: (noteId: string, e: React.PointerEvent) => void;
  isDragging: boolean;
}

export default function StickyNoteCard({
  note,
  boardId,
  currentUserProfile,
  zoom,
  onDragStart,
  isDragging,
}: StickyNoteCardProps) {
  const [isActive, setIsActive] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [text, setText] = useState(note.text);
  const [selectedColor, setSelectedColor] = useState(note.color);
  const [showSketchPad, setShowSketchPad] = useState(false);
  const cardRef = useRef<HTMLDivElement | null>(null);

  // Click outside to deactivate
  useEffect(() => {
    if (!isActive) return;

    const handleOutsideClick = (e: PointerEvent) => {
      if (
        cardRef.current &&
        !cardRef.current.contains(e.target as Node) &&
        !isEditing &&
        !showSketchPad
      ) {
        setIsActive(false);
      }
    };

    document.addEventListener("pointerdown", handleOutsideClick);
    return () => {
      document.removeEventListener("pointerdown", handleOutsideClick);
    };
  }, [isActive, isEditing, showSketchPad]);

  // Keep state in sync with real-time updates from database when not actively editing
  useEffect(() => {
    if (!isEditing) {
      setText(note.text);
    }
  }, [note.text, isEditing]);

  useEffect(() => {
    if (!isEditing) {
      setSelectedColor(note.color);
    }
  }, [note.color, isEditing]);

  const currentColorConfig =
    STICKY_COLORS.find((c) => c.id === selectedColor) || STICKY_COLORS[0];

  const handleSaveText = async (newText: string) => {
    setText(newText);
    await saveStickyNote(boardId, {
      id: note.id,
      boardId,
      text: newText,
      updatedAt: Date.now(),
      updatedBy: currentUserProfile.id,
      authorName: currentUserProfile.name,
    });
  };

  const handleDelete = async () => {
    if (confirm("정말로 이 포스트잇을 삭제하시겠습니까?")) {
      await deleteStickyNote(boardId, note.id);
    }
  };

  const handleSketchSave = async (drawingJson: string) => {
    await saveStickyNote(boardId, {
      id: note.id,
      boardId,
      drawing: drawingJson,
      updatedAt: Date.now(),
      updatedBy: currentUserProfile.id,
      authorName: currentUserProfile.name,
    });
  };

  // Render SVG stroke overlay for hand drawings
  const renderDrawingSVG = (drawingJson: string, bgColorHex: string) => {
    if (!drawingJson) return null;
    try {
      const strokes: Stroke[] = JSON.parse(drawingJson);
      if (!Array.isArray(strokes) || strokes.length === 0) return null;
      return (
        <svg
          viewBox="0 0 400 400"
          className="absolute inset-0 w-full h-full pointer-events-none select-none"
        >
          {strokes.map((stroke, idx) => {
            if (stroke.points.length < 1) return null;
            const strokeColor = stroke.color === "eraser" ? bgColorHex : stroke.color;
            const d = stroke.points
              .map((p, pIdx) => `${pIdx === 0 ? "M" : "L"} ${p.x} ${p.y}`)
              .join(" ");
            return (
              <path
                key={idx}
                d={d}
                stroke={strokeColor}
                strokeWidth={stroke.width}
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            );
          })}
        </svg>
      );
    } catch (e) {
      return null;
    }
  };

  return (
    <div
      id={`note-${note.id}`}
      ref={cardRef}
      className={`absolute select-none rounded-lg p-4 shadow-md border-t-4 flex flex-col justify-between transition-all duration-200 ${
        currentColorConfig.bgClass
      } ${currentColorConfig.borderClass} ${
        isDragging
          ? "shadow-2xl scale-[1.02] cursor-grabbing z-50 ring-2 ring-indigo-500/50"
          : isActive
          ? "shadow-lg cursor-default scale-[1.01] z-40 ring-1 ring-slate-200/50"
          : "hover:shadow-md cursor-pointer z-10"
      }`}
      style={{
        left: `${note.x}px`,
        top: `${note.y}px`,
        width: `${note.width}px`,
        height: `${note.height}px`,
        zIndex: isDragging ? 9999 : isActive ? 999 : note.zIndex,
      }}
      onDoubleClick={(e) => {
        // Prevent trigger edit when clicking child components
        if ((e.target as HTMLElement).tagName !== "TEXTAREA" && !showSketchPad) {
          setIsActive(true);
          setIsEditing(true);
        }
      }}
      onPointerDown={(e) => {
        // Make sure clicking on buttons, textarea, or sketchpad doesn't mess with states
        const target = e.target as HTMLElement;
        if (target.closest(".sketchpad-container")) return;
        if (!isActive) {
          setIsActive(true);
        }
      }}
    >
      {/* Hand-drawing Overlay (scaled perfectly as vectors) */}
      {renderDrawingSVG(note.drawing, currentColorConfig.hex)}

      {/* Note Header / Drag Handle (Only visible when active/clicked) */}
      {isActive ? (
        <div className="flex items-center justify-between border-b border-black/5 pb-1.5 mb-2 -mt-1 select-none animate-in fade-in slide-in-from-top-1 duration-150 shrink-0">
          <div className="flex items-center gap-1.5 text-[10px] font-medium text-slate-500">
            {/* Grip Handle for dragging */}
            <div
              className="p-1 cursor-grab active:cursor-grabbing hover:bg-black/5 rounded transition flex items-center justify-center shrink-0"
              onPointerDown={(e) => {
                e.stopPropagation();
                onDragStart(note.id, e);
              }}
              title="포스트잇 드래그 이동"
            >
              <GripHorizontal className="w-3.5 h-3.5 text-slate-500" />
            </div>
            <span className="font-sans font-bold text-slate-600 truncate max-w-[70px]">
              {note.authorName || "익명"}
            </span>
          </div>
          <div className="flex gap-1">
            <button
              onClick={(e) => {
                e.stopPropagation();
                setIsEditing(!isEditing);
              }}
              className="p-1 rounded-md text-slate-500 hover:bg-black/5 transition hover:text-indigo-600"
              title="텍스트 편집"
            >
              {isEditing ? <Check className="w-3.5 h-3.5" /> : <Edit2 className="w-3.5 h-3.5" />}
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                handleDelete();
              }}
              className="p-1 rounded-md text-slate-500 hover:bg-black/5 transition hover:text-rose-600"
              title="포스트잇 삭제"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      ) : null}

      {/* Note Content Area */}
      <div className="flex-1 flex flex-col relative min-h-0">
        {isEditing ? (
          <div className="flex-1 flex flex-col gap-2 z-10">
            {/* Editing Textarea */}
            <textarea
              className="flex-1 w-full bg-white/70 p-2 text-xs rounded-md border border-black/5 outline-none resize-none focus:ring-1 focus:ring-indigo-400 font-sans"
              placeholder="포스트잇 내용을 입력하세요..."
              value={text}
              onChange={(e) => handleSaveText(e.target.value)}
              onClick={(e) => e.stopPropagation()}
            />

            {/* Draw Sketch Trigger Button */}
            <button
              onClick={() => {
                setShowSketchPad(true);
                setIsEditing(false);
              }}
              className="flex items-center justify-center gap-1 py-1 px-2.5 rounded-md text-[11px] font-medium bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm transition"
            >
              <Paintbrush className="w-3.5 h-3.5" /> 손그림 추가/편집
            </button>
          </div>
        ) : (
          <div className="flex-1 overflow-auto select-text font-sans text-xs font-medium leading-relaxed break-all whitespace-pre-wrap text-slate-800 p-0.5">
            {note.text || (
              <span className="text-slate-400 italic">내용을 입력하려면 더블클릭하세요.</span>
            )}
          </div>
        )}
      </div>

      {/* Status Bar / Last Updated */}
      {!isEditing && (
        <div className="mt-2 pt-1 border-t border-black/5 flex justify-between items-center text-[9px] text-slate-500 font-mono">
          <span className="flex items-center gap-0.5 truncate">
            <User className="w-2.5 h-2.5" /> {note.authorName || "익명"}
          </span>
          <span>{new Date(note.updatedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
        </div>
      )}

      {/* Floating SketchPad Overlay */}
      {showSketchPad && (
        <div
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[300px] h-[380px] z-50 sketchpad-container"
          onClick={(e) => e.stopPropagation()}
        >
          <SketchPad
            initialDrawing={note.drawing}
            onSave={handleSketchSave}
            strokeColor="#1e293b"
            onClose={() => setShowSketchPad(false)}
          />
        </div>
      )}
    </div>
  );
}
