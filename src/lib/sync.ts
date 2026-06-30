import {
  collection,
  doc,
  setDoc,
  deleteDoc,
  onSnapshot,
  query,
  orderBy,
  limit,
} from "firebase/firestore";
import { db } from "./firebase";
import { Board, StickyNote, UserCursor } from "../types";

// Create a new board
export async function createBoard(id: string, title: string): Promise<void> {
  const boardDocRef = doc(db, "boards", id);
  await setDoc(boardDocRef, {
    id,
    title,
    createdAt: new Date().toISOString(),
  });
}

// Subscribe to all boards
export function subscribeBoards(onUpdate: (boards: Board[]) => void) {
  const q = query(collection(db, "boards"), orderBy("createdAt", "desc"), limit(100));
  return onSnapshot(
    q,
    (snapshot) => {
      const boards: Board[] = [];
      snapshot.forEach((doc) => {
        boards.push(doc.data() as Board);
      });
      onUpdate(boards);
    },
    (error) => {
      console.error("Failed to subscribe to boards:", error);
    }
  );
}

// Subscribe to sticky notes of a specific board
export function subscribeStickyNotes(boardId: string, onUpdate: (notes: StickyNote[]) => void) {
  const q = query(
    collection(db, "boards", boardId, "stickyNotes"),
    orderBy("zIndex", "asc")
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const notes: StickyNote[] = [];
      snapshot.forEach((doc) => {
        notes.push(doc.data() as StickyNote);
      });
      onUpdate(notes);
    },
    (error) => {
      console.error("Failed to subscribe to sticky notes:", error);
    }
  );
}

// Add or update a sticky note
export async function saveStickyNote(
  boardId: string,
  note: Partial<StickyNote> & { id: string }
): Promise<void> {
  const noteRef = doc(db, "boards", boardId, "stickyNotes", note.id);
  await setDoc(noteRef, note, { merge: true });
}

// Delete a sticky note
export async function deleteStickyNote(boardId: string, noteId: string): Promise<void> {
  const noteRef = doc(db, "boards", boardId, "stickyNotes", noteId);
  await deleteDoc(noteRef);
}

// Clear all sticky notes on a specific board
export async function clearAllStickyNotes(boardId: string, notes: StickyNote[]): Promise<void> {
  const promises = notes.map((note) => {
    const noteRef = doc(db, "boards", boardId, "stickyNotes", note.id);
    return deleteDoc(noteRef);
  });
  await Promise.all(promises);
}

// Update cursor position
export async function updateCursor(boardId: string, cursor: UserCursor): Promise<void> {
  const cursorRef = doc(db, "boards", boardId, "cursors", cursor.id);
  await setDoc(cursorRef, cursor, { merge: true });
}

// Subscribe to other active users' cursors
export function subscribeCursors(boardId: string, onUpdate: (cursors: UserCursor[]) => void) {
  const q = query(collection(db, "boards", boardId, "cursors"), limit(50));
  return onSnapshot(
    q,
    (snapshot) => {
      const cursors: UserCursor[] = [];
      const now = Date.now();
      snapshot.forEach((doc) => {
        const data = doc.data() as UserCursor;
        // Only keep cursors updated within the last 15 seconds to avoid stale representations
        if (now - data.updatedAt < 15000) {
          cursors.push(data);
        }
      });
      onUpdate(cursors);
    },
    (error) => {
      console.error("Failed to subscribe to cursors:", error);
    }
  );
}

// Delete cursor (e.g. on exit)
export async function deleteCursor(boardId: string, userId: string): Promise<void> {
  const cursorRef = doc(db, "boards", boardId, "cursors", userId);
  try {
    await deleteDoc(cursorRef);
  } catch (e) {
    // Ignore if failed or offline
  }
}
