import React, { useState, useRef, useEffect } from "react";
import { StickyNote, UserCursor, UserProfile } from "../types";
import { saveStickyNote, updateCursor } from "../lib/sync";
import StickyNoteCard from "./StickyNoteCard";
import { MousePointer2, HelpCircle, Maximize2, LayoutGrid } from "lucide-react";
import { getNonOverlappingPosition, arrangeNotesInGrid } from "../lib/layoutUtils";

interface StickyCanvasProps {
  boardId: string;
  notes: StickyNote[];
  cursors: UserCursor[];
  currentUserProfile: UserProfile;
  zoom: number;
  setZoom: React.Dispatch<React.SetStateAction<number>>;
  pan: { x: number; y: number };
  setPan: React.Dispatch<React.SetStateAction<{ x: number; y: number }>>;
}

export default function StickyCanvas({
  boardId,
  notes,
  cursors,
  currentUserProfile,
  zoom,
  setZoom,
  pan,
  setPan,
}: StickyCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isPanning, setIsPanning] = useState(false);
  
  // Use refs to track zoom and pan synchronously to completely avoid coordinate skips/jumps
  const currentZoomRef = useRef(zoom);
  const currentPanRef = useRef(pan);
  const panStartRef = useRef({ x: 0, y: 0 });

  // Sync refs with state on every render
  currentZoomRef.current = zoom;
  currentPanRef.current = pan;

  // Dragging states for sticky notes
  const [draggedNoteId, setDraggedNoteId] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [localNotes, setLocalNotes] = useState<StickyNote[]>(notes);

  // Two-finger touch gesture tracking refs for performant pinch-to-zoom and panning
  const touchStartDist = useRef<number | null>(null);
  const startMid = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const startZoom = useRef<number>(1.0);
  const startPan = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const isTwoFingerDragging = useRef<boolean>(false);

  // Helper to determine if a touch or click target can start a canvas panning operation
  const isPannableTarget = (target: HTMLElement): boolean => {
    // If clicking/touching active buttons, inputs, textareas, sketchpads, or color circles, it's NOT a panning target
    if (
      target.closest("button") ||
      target.closest("input") ||
      target.closest("textarea") ||
      target.closest(".sketchpad-container") ||
      target.closest(".color-circle")
    ) {
      return false;
    }
    // Also, if clicking the explicit drag handle of a sticky note, do not start canvas panning
    if (
      target.closest("[title='포스트잇 드래그 이동']") ||
      target.closest(".cursor-grab") ||
      target.closest(".cursor-grabbing")
    ) {
      return false;
    }
    return true;
  };

  // Multi-touch pinch-to-zoom and two-finger panning handler
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const handleTouchStart = (e: TouchEvent) => {
      // If two fingers touch anywhere on the screen, activate pinch-to-zoom
      if (e.touches.length === 2) {
        e.preventDefault();
        isTwoFingerDragging.current = true;

        const t1 = e.touches[0];
        const t2 = e.touches[1];
        const dx = t1.clientX - t2.clientX;
        const dy = t1.clientY - t2.clientY;
        touchStartDist.current = Math.sqrt(dx * dx + dy * dy);

        startMid.current = {
          x: (t1.clientX + t2.clientX) / 2,
          y: (t1.clientY + t2.clientY) / 2,
        };
        startZoom.current = currentZoomRef.current;
        startPan.current = currentPanRef.current;
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (isTwoFingerDragging.current && e.touches.length === 2) {
        e.preventDefault();
        const t1 = e.touches[0];
        const t2 = e.touches[1];
        const dx = t1.clientX - t2.clientX;
        const dy = t1.clientY - t2.clientY;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (touchStartDist.current && touchStartDist.current > 0) {
          const newZoom = Math.max(0.3, Math.min(3.0, startZoom.current * (dist / touchStartDist.current)));
          const currentMid = {
            x: (t1.clientX + t2.clientX) / 2,
            y: (t1.clientY + t2.clientY) / 2,
          };
          const dxMid = currentMid.x - startMid.current.x;
          const dyMid = currentMid.y - startMid.current.y;

          const rect = container.getBoundingClientRect();
          const midInCanvasX = startMid.current.x - rect.left - startPan.current.x;
          const midInCanvasY = startMid.current.y - rect.top - startPan.current.y;

          const scaleRatio = newZoom / startZoom.current;
          const newPanX = startMid.current.x - rect.left - midInCanvasX * scaleRatio + dxMid;
          const newPanY = startMid.current.y - rect.top - midInCanvasY * scaleRatio + dyMid;

          setZoom(newZoom);
          setPan({ x: newPanX, y: newPanY });
        }
      }
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (isTwoFingerDragging.current) {
        if (e.touches.length < 2) {
          isTwoFingerDragging.current = false;
          touchStartDist.current = null;
        }
      }
    };

    container.addEventListener("touchstart", handleTouchStart, { passive: false });
    container.addEventListener("touchmove", handleTouchMove, { passive: false });
    container.addEventListener("touchend", handleTouchEnd, { passive: false });
    container.addEventListener("touchcancel", handleTouchEnd, { passive: false });

    return () => {
      container.removeEventListener("touchstart", handleTouchStart);
      container.removeEventListener("touchmove", handleTouchMove);
      container.removeEventListener("touchend", handleTouchEnd);
      container.removeEventListener("touchcancel", handleTouchEnd);
    };
  }, [setZoom, setPan]);

  // Sync local notes with props when database updates
  useEffect(() => {
    // Only update notes that are not currently being dragged by this client
    setLocalNotes((prevLocal) => {
      return notes.map((note) => {
        if (note.id === draggedNoteId) {
          const currentDragged = prevLocal.find((n) => n.id === draggedNoteId);
          return currentDragged || note;
        }
        return note;
      });
    });
  }, [notes, draggedNoteId]);

  // Handle pointer down on the canvas background for panning
  const handleCanvasPointerDown = (e: React.PointerEvent) => {
    // If it's a touch screen and multiple touches are active, or isTwoFingerDragging, skip single-finger panning
    if (isTwoFingerDragging.current) return;
    if (e.pointerType === "touch" && !e.isPrimary) return;

    // Reset draggedNoteId to prevent any stuck drag state
    setDraggedNoteId(null);

    // If we click/touch directly on the canvas background, start panning
    const target = e.target as HTMLElement;
    if (isPannableTarget(target)) {
      setIsPanning(true);
      panStartRef.current = { x: e.clientX - currentPanRef.current.x, y: e.clientY - currentPanRef.current.y };
      try {
        containerRef.current?.setPointerCapture(e.pointerId);
      } catch (err) {}
    }
  };

  const lastCursorUpdate = useRef<number>(0);

  // Handle pointer move for both canvas panning, sticky note dragging, and cursor presence sync
  const handleCanvasPointerMove = (e: React.PointerEvent) => {
    const container = containerRef.current;
    if (!container) return;

    // Convert screen coordinates to canvas space coordinates
    const clientX = e.clientX;
    const clientY = e.clientY;
    const rect = container.getBoundingClientRect();

    // Mouse coordinates in canvas coordinates (factoring zoom and pan)
    const canvasX = (clientX - rect.left - pan.x) / zoom;
    const canvasY = (clientY - rect.top - pan.y) / zoom;

    // 1. Sync current user's cursor position (throttled to once per 60ms)
    const now = Date.now();
    if (now - lastCursorUpdate.current > 60) {
      lastCursorUpdate.current = now;
      updateCursor(boardId, {
        id: currentUserProfile.id,
        userName: currentUserProfile.name,
        x: canvasX,
        y: canvasY,
        color: currentUserProfile.color,
        updatedAt: now,
      }).catch((err) => console.error("Cursor sync error:", err));
    }

    // 2. Handle canvas background panning
    if (isPanning && !isTwoFingerDragging.current) {
      setPan({
        x: clientX - panStartRef.current.x,
        y: clientY - panStartRef.current.y,
      });
    }

    // 3. Handle sticky note dragging
    if (draggedNoteId) {
      setLocalNotes((prevNotes) =>
        prevNotes.map((note) => {
          if (note.id === draggedNoteId) {
            const nextX = canvasX - dragOffset.x;
            const nextY = canvasY - dragOffset.y;

            // Optional: Throttle database write, but keep local movement snappy!
            // Let's write to database periodically or on drag end.
            return {
              ...note,
              x: nextX,
              y: nextY,
            };
          }
          return note;
        })
      );
    }
  };

  const handleCanvasPointerUp = async (e: React.PointerEvent) => {
    if (isPanning) {
      setIsPanning(false);
      try {
        containerRef.current?.releasePointerCapture(e.pointerId);
      } catch (err) {}
    }

    if (draggedNoteId) {
      try {
        containerRef.current?.releasePointerCapture(e.pointerId);
      } catch (err) {}

      const noteIdToClear = draggedNoteId;
      setDraggedNoteId(null);

      // Find the final position of the dragged note and save to Firestore
      const draggedNote = localNotes.find((n) => n.id === noteIdToClear);
      if (draggedNote) {
        try {
          // Bring to front by increasing zIndex
          const maxZIndex = notes.reduce((max, n) => Math.max(max, n.zIndex || 0), 0) + 1;

          const finalPos = getNonOverlappingPosition(
            Math.round(draggedNote.x),
            Math.round(draggedNote.y),
            notes,
            noteIdToClear
          );

          await saveStickyNote(boardId, {
            id: noteIdToClear,
            boardId,
            x: finalPos.x,
            y: finalPos.y,
            zIndex: maxZIndex,
            updatedAt: Date.now(),
            updatedBy: currentUserProfile.id,
          });
        } catch (err) {
          console.error("Failed to save sticky note position:", err);
        }
      }
    }
  };

  // Start dragging a sticky note
  const handleNoteDragStart = (noteId: string, e: React.PointerEvent) => {
    e.stopPropagation();

    const container = containerRef.current;
    if (!container) return;

    const rect = container.getBoundingClientRect();
    const canvasX = (e.clientX - rect.left - pan.x) / zoom;
    const canvasY = (e.clientY - rect.top - pan.y) / zoom;

    const note = localNotes.find((n) => n.id === noteId);
    if (note) {
      setDraggedNoteId(noteId);
      setDragOffset({
        x: canvasX - note.x,
        y: canvasY - note.y,
      });
      try {
        container.setPointerCapture(e.pointerId);
      } catch (err) {
        console.error("Failed to set pointer capture:", err);
      }
    }
  };

  // Zoom and pan to fit all placed sticky notes in viewport
  const handleZoomToFit = () => {
    if (localNotes.length === 0) {
      setZoom(1.0);
      const viewportWidth = window.innerWidth;
      const viewportHeight = window.innerHeight;
      setPan({
        x: viewportWidth / 2 - 100,
        y: viewportHeight / 2 - 100,
      });
      return;
    }

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;

    localNotes.forEach((note) => {
      const x1 = note.x;
      const x2 = note.x + (note.width || 200);
      const y1 = note.y;
      const y2 = note.y + (note.height || 200);

      if (x1 < minX) minX = x1;
      if (x2 > maxX) maxX = x2;
      if (y1 < minY) minY = y1;
      if (y2 > maxY) maxY = y2;
    });

    const notesWidth = maxX - minX;
    const notesHeight = maxY - minY;

    const container = containerRef.current;
    const viewportWidth = container ? container.clientWidth : window.innerWidth;
    const viewportHeight = container ? container.clientHeight : window.innerHeight;

    const padding = 120;
    const availableWidth = viewportWidth - padding;
    const availableHeight = viewportHeight - padding;

    let idealZoom = Math.min(
      availableWidth / notesWidth,
      availableHeight / notesHeight
    );
    idealZoom = Math.max(0.35, Math.min(1.8, idealZoom));

    const notesCenterX = minX + notesWidth / 2;
    const notesCenterY = minY + notesHeight / 2;

    const panX = viewportWidth / 2 - notesCenterX * idealZoom;
    const panY = viewportHeight / 2 - notesCenterY * idealZoom;

    setZoom(idealZoom);
    setPan({ x: panX, y: panY });
  };

  // Automatically arrange all notes in a neat, non-overlapping aligned grid
  const handleAutoArrange = async () => {
    const notesToArrange = [...localNotes];
    if (notesToArrange.length === 0) return;
    
    // Compute aligned, non-overlapping grid positions centered around current average center
    const arranged = arrangeNotesInGrid(notesToArrange);
    
    // Update local state instantly so the user sees immediate feedback without any sync lag
    setLocalNotes(arranged);
    
    // Concurrently save each arranged note back to Firestore for rapid updates
    try {
      await Promise.all(
        arranged.map((note) =>
          saveStickyNote(boardId, {
            id: note.id,
            boardId,
            x: note.x,
            y: note.y,
            updatedAt: Date.now(),
            updatedBy: currentUserProfile.id,
          })
        )
      );
    } catch (err) {
      console.error("Failed to save auto-arranged notes:", err);
    }
  };

  // Filter out current user's cursor to only show other users' cursors
  const otherCursors = cursors.filter((c) => c.id !== currentUserProfile.id);

  return (
    <div
      ref={containerRef}
      id="canvas-container"
      className={`relative w-full h-full overflow-hidden select-none outline-none ${
        isPanning ? "cursor-grabbing" : "cursor-grab"
      }`}
      onPointerDown={handleCanvasPointerDown}
      onPointerMove={handleCanvasPointerMove}
      onPointerUp={handleCanvasPointerUp}
      style={{ touchAction: "none" }}
    >
      {/* Infinite Canvas Grid Layer */}
      <div
        id="canvas-grid"
        className="absolute inset-0 pointer-events-none"
        style={{
          backgroundImage: `radial-gradient(#cbd5e1 1.2px, transparent 1.2px)`,
          backgroundSize: `${24 * zoom}px ${24 * zoom}px`,
          backgroundPosition: `${pan.x}px ${pan.y}px`,
          width: "100%",
          height: "100%",
        }}
      />

      {/* Shared Canvas Stage */}
      <div
        className="absolute origin-top-left pointer-events-auto"
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          width: "10000px",
          height: "10000px",
          top: 0,
          left: 0,
        }}
      >
        {/* Render Sticky Notes */}
        {localNotes.map((note) => (
          <StickyNoteCard
            key={note.id}
            note={note}
            boardId={boardId}
            currentUserProfile={currentUserProfile}
            zoom={zoom}
            onDragStart={handleNoteDragStart}
            isDragging={draggedNoteId === note.id}
          />
        ))}

        {/* Render Collaborative Real-time Cursors */}
        {otherCursors.map((cursor) => (
          <div
            key={cursor.id}
            className="absolute pointer-events-none transition-all duration-75 flex flex-col items-start gap-1"
            style={{
              left: `${cursor.x}px`,
              top: `${cursor.y}px`,
              zIndex: 9999,
            }}
          >
            {/* Custom Cursor Indicator */}
            <div className="flex items-center gap-1">
              <MousePointer2
                className="w-4 h-4 -rotate-90 filter drop-shadow-sm"
                style={{
                  color: cursor.color,
                  fill: cursor.color,
                }}
              />
              <span
                className="text-[10px] font-bold px-2 py-0.5 rounded-full text-white shadow-md filter drop-shadow-sm whitespace-nowrap font-sans"
                style={{ backgroundColor: cursor.color }}
              >
                {cursor.userName}
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Zoom to Fit / Screen Fit Button */}
      <button
        onClick={handleZoomToFit}
        className="absolute bottom-4 left-4 z-40 bg-white/75 hover:bg-white/95 backdrop-blur-sm border border-slate-200/80 w-10 h-10 rounded-xl shadow-md flex items-center justify-center text-slate-600 hover:text-indigo-600 cursor-pointer transition-all duration-200 hover:scale-110 active:scale-90"
        title="모든 포스트잇 화면에 맞춤 (Zoom to Fit)"
      >
        <Maximize2 className="w-4.5 h-4.5" />
      </button>

      {/* Auto Arrange / Clean Grid Align Button */}
      <button
        onClick={handleAutoArrange}
        className="absolute bottom-4 left-16 z-40 bg-white/75 hover:bg-white/95 backdrop-blur-sm border border-slate-200/80 w-10 h-10 rounded-xl shadow-md flex items-center justify-center text-slate-600 hover:text-indigo-600 cursor-pointer transition-all duration-200 hover:scale-110 active:scale-90"
        title="포스트잇 전체 자동정렬 (겹치지 않게 정렬)"
      >
        <LayoutGrid className="w-4.5 h-4.5" />
      </button>

      {/* Floating Canvas Help Tip / Tutorial Overlay */}
      <div className="absolute bottom-4 left-[112px] z-40 bg-white/85 backdrop-blur px-3 py-2 rounded-xl border border-slate-200/80 max-w-xs shadow-md pointer-events-none flex items-center gap-2">
        <HelpCircle className="w-4 h-4 text-indigo-600 shrink-0" />
        <div className="text-[10px] text-slate-600 font-medium leading-relaxed font-sans">
          <strong className="text-slate-800">도움말:</strong> 마우스 드래그 혹은 두 손가락 터치 드래그로 배경을 움직일 수 있으며, 두 손가락으로 화면 확대/축소가 가능합니다.
        </div>
      </div>
    </div>
  );
}
