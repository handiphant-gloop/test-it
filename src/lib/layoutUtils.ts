import { StickyNote } from "../types";

/**
 * Adjusts a proposed position so that the sticky note does not perfectly overlap
 * with any existing sticky notes. If it overlaps, it nudges the position down and right.
 */
export function getNonOverlappingPosition(
  proposedX: number,
  proposedY: number,
  existingNotes: StickyNote[],
  idToIgnore?: string,
  offsetStep: number = 30
): { x: number; y: number } {
  let x = proposedX;
  let y = proposedY;
  
  let foundOverlap = true;
  let attempts = 0;
  const maxAttempts = 100; // safety valve

  while (foundOverlap && attempts < maxAttempts) {
    foundOverlap = false;
    for (const note of existingNotes) {
      if (note.id === idToIgnore) continue;
      
      const dx = Math.abs(note.x - x);
      const dy = Math.abs(note.y - y);
      
      // If notes are within 15px on both axes, we consider them too close / 100% overlapping
      if (dx < 15 && dy < 15) {
        x += offsetStep;
        y += offsetStep;
        foundOverlap = true;
        attempts++;
        break; // Re-evaluate all notes with the updated position
      }
    }
  }
  return { x, y };
}

/**
 * Arranges all sticky notes in a clean, non-overlapping grid, aligned horizontally and vertically.
 * Centers the grid around the average center of the existing notes to keep it in the user's active area.
 */
export function arrangeNotesInGrid(notes: StickyNote[]): StickyNote[] {
  const totalNotes = notes.length;
  if (totalNotes === 0) return [];

  // Sort notes primarily by Y (vertical rows) and secondarily by X (horizontal order)
  // to preserve their logical reading order as much as possible.
  const sortedNotes = [...notes].sort((a, b) => {
    // If notes are on similar vertical levels (within 100px), sort by X
    if (Math.abs(a.y - b.y) < 100) {
      return a.x - b.x;
    }
    return a.y - b.y;
  });

  // Calculate dynamic grid size (columns & rows)
  const cols = Math.max(2, Math.ceil(Math.sqrt(totalNotes)));
  const rows = Math.ceil(totalNotes / cols);

  const noteWidth = 200;
  const noteHeight = 200;
  const gap = 40; // Clean spacing between notes

  const gridWidth = cols * noteWidth + (cols - 1) * gap;
  const gridHeight = rows * noteHeight + (rows - 1) * gap;

  // Calculate the average center of the existing notes to center the newly arranged grid there
  const sumCenterX = notes.reduce((sum, n) => sum + (n.x + (n.width || 200) / 2), 0);
  const sumCenterY = notes.reduce((sum, n) => sum + (n.y + (n.height || 200) / 2), 0);
  
  const averageCenterX = sumCenterX / totalNotes;
  const averageCenterY = sumCenterY / totalNotes;

  const startX = averageCenterX - gridWidth / 2;
  const startY = averageCenterY - gridHeight / 2;

  return sortedNotes.map((note, index) => {
    const col = index % cols;
    const row = Math.floor(index / cols);

    const newX = Math.round(startX + col * (noteWidth + gap));
    const newY = Math.round(startY + row * (noteHeight + gap));

    return {
      ...note,
      x: newX,
      y: newY,
    };
  });
}
