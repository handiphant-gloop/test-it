/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from "react";
import { Board, StickyNote, UserCursor, UserProfile } from "./types";
import { STICKY_COLORS } from "./lib/colors";
import {
  createBoard,
  subscribeBoards,
  subscribeStickyNotes,
  subscribeCursors,
  saveStickyNote,
  deleteCursor,
  clearAllStickyNotes,
} from "./lib/sync";
import BoardHeader from "./components/BoardHeader";
import StickyCanvas from "./components/StickyCanvas";
import { getNonOverlappingPosition } from "./lib/layoutUtils";

// Cute nicknames generator for collaborative vibes
const ADJECTIVES = [
  "행복한",
  "꿈꾸는",
  "상상하는",
  "스케치하는",
  "창의적인",
  "빛나는",
  "달리는",
  "노래하는",
  "그림그리는",
  "공유하는",
  "신비로운",
  "친절한",
  "즐거운",
  "노랑",
  "초록",
  "분홍",
  "하늘",
];
const NOUNS = [
  "펭귄",
  "호랑이",
  "고양이",
  "토끼",
  "사자",
  "독수리",
  "다람쥐",
  "올빼미",
  "돌고래",
  "쿼카",
  "강아지",
  "여우",
  "사슴",
  "너구리",
  "알파카",
  "코알라",
];
const COLORS = [
  "#ef4444", // Red
  "#3b82f6", // Blue
  "#10b981", // Emerald
  "#f59e0b", // Amber
  "#8b5cf6", // Violet
  "#ec4899", // Pink
];

function generateRandomProfile(): UserProfile {
  const randAdj = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
  const randNoun = NOUNS[Math.floor(Math.random() * NOUNS.length)];
  const randColor = COLORS[Math.floor(Math.random() * COLORS.length)];
  const id = "user-" + Math.random().toString(36).substring(2, 11);

  return {
    id,
    name: `${randAdj} ${randNoun}`,
    color: randColor,
  };
}

export default function App() {
  const [currentUserProfile, setCurrentUserProfile] = useState<UserProfile>(() => {
    const saved = localStorage.getItem("postit_user_profile");
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        // Fallback
      }
    }
    const profile = generateRandomProfile();
    localStorage.setItem("postit_user_profile", JSON.stringify(profile));
    return profile;
  });

  // Load selected board ID from URL Hash (to support room sharing) or fallback to "lobby"
  const [activeBoardId, setActiveBoardId] = useState<string>(() => {
    const hash = window.location.hash.replace("#", "");
    return hash || "lobby";
  });

  const [boards, setBoards] = useState<Board[]>([]);
  const [notes, setNotes] = useState<StickyNote[]>([]);
  const [cursors, setCursors] = useState<UserCursor[]>([]);

  // Canvas pan and zoom state
  const [zoom, setZoom] = useState<number>(1.0);
  const [pan, setPan] = useState<{ x: number; y: number }>(() => {
    // Initial center pan
    return { x: window.innerWidth / 2 - 200, y: window.innerHeight / 2 - 200 };
  });

  // Track Hash changes in URL (to let users join other boards via sharing link)
  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash.replace("#", "");
      if (hash && hash !== activeBoardId) {
        setActiveBoardId(hash);
      }
    };
    window.addEventListener("hashchange", handleHashChange);
    return () => window.removeEventListener("hashchange", handleHashChange);
  }, [activeBoardId]);

  // Persist user profile updates
  const handleUpdateProfile = (newProfile: UserProfile) => {
    setCurrentUserProfile(newProfile);
    localStorage.setItem("postit_user_profile", JSON.stringify(newProfile));
  };

  // 1. Subscribe to existing boards list
  useEffect(() => {
    const unsubscribe = subscribeBoards((updatedBoards) => {
      setBoards(updatedBoards);

      // Bootstrap lobby/default board if not present
      const hasLobby = updatedBoards.some((b) => b.id === "lobby");
      if (!hasLobby && updatedBoards.length === 0) {
        createBoard("lobby", "온라인 공동 캔버스 (기본 보드)").catch((err) =>
          console.error("Lobby creation failed:", err)
        );
      }
    });
    return () => unsubscribe();
  }, []);

  // 2. Subscribe to sticky notes of the active board
  useEffect(() => {
    // If the active board does not exist in our retrieved boards list, let's auto-create it
    if (activeBoardId && boards.length > 0) {
      const boardExists = boards.some((b) => b.id === activeBoardId);
      if (!boardExists && activeBoardId !== "lobby") {
        createBoard(activeBoardId, `${activeBoardId} 협업 보드`).catch((err) =>
          console.error("Custom board creation failed:", err)
        );
      }
    }

    const unsubscribe = subscribeStickyNotes(activeBoardId, (updatedNotes) => {
      setNotes(updatedNotes);
    });
    return () => unsubscribe();
  }, [activeBoardId, boards]);

  // 3. Subscribe to collaborative cursor movements of other users
  useEffect(() => {
    const unsubscribe = subscribeCursors(activeBoardId, (updatedCursors) => {
      setCursors(updatedCursors);
    });

    // Cleanup: delete cursor presence when component unmounts or board changes
    return () => {
      unsubscribe();
      deleteCursor(activeBoardId, currentUserProfile.id);
    };
  }, [activeBoardId, currentUserProfile.id]);

  // 4. Update window location hash when entering a board
  const handleSelectBoard = (boardId: string) => {
    setActiveBoardId(boardId);
    window.location.hash = boardId;
  };

  // Create a new board and navigate to it
  const handleCreateBoard = async (title: string) => {
    const newId = "room-" + Math.random().toString(36).substring(2, 9);
    await createBoard(newId, title);
    handleSelectBoard(newId);
  };

  // Add a new sticky note exactly in the center of the viewport
  const handleAddSticky = async (colorId: string) => {
    const width = 200;
    const height = 200;

    // Center of viewport projected back to canvas space
    const viewCenterX = window.innerWidth / 2;
    const viewCenterY = window.innerHeight / 2;
    const canvasX = (viewCenterX - pan.x) / zoom - width / 2;
    const canvasY = (viewCenterY - pan.y) / zoom - height / 2;

    // Apply overlap-avoidance algorithm
    const initialPosition = { x: Math.round(canvasX), y: Math.round(canvasY) };
    const safePosition = getNonOverlappingPosition(initialPosition.x, initialPosition.y, notes);

    const noteId = "note-" + Math.random().toString(36).substring(2, 11);
    const maxZ = notes.reduce((max, n) => Math.max(max, n.zIndex || 0), 0) + 1;

    await saveStickyNote(activeBoardId, {
      id: noteId,
      boardId: activeBoardId,
      x: safePosition.x,
      y: safePosition.y,
      width,
      height,
      color: colorId,
      text: "",
      drawing: "",
      zIndex: maxZ,
      authorName: currentUserProfile.name,
      updatedAt: Date.now(),
      updatedBy: currentUserProfile.id,
    });
  };

  // Zoom manipulation handlers
  const handleZoomIn = () => setZoom((prev) => Math.min(prev * 1.15, 3.0));
  const handleZoomOut = () => setZoom((prev) => Math.max(prev / 1.15, 0.3));
  const handleZoomReset = () => {
    setZoom(1.0);
    setPan({ x: window.innerWidth / 2 - 200, y: window.innerHeight / 2 - 200 });
  };

  // Clear all sticky notes on the active board
  const handleClearAll = async () => {
    try {
      await clearAllStickyNotes(activeBoardId, notes);
    } catch (err) {
      console.error("Failed to clear sticky notes:", err);
    }
  };

  const activeBoard = boards.find((b) => b.id === activeBoardId) || {
    id: activeBoardId,
    title: "공동 캔버스 로딩중...",
    createdAt: "",
  };

  return (
    <main className="relative w-screen h-screen bg-slate-50 overflow-hidden font-sans">
      {/* Top Header Bar for Board, User and Zoom control */}
      <BoardHeader
        currentBoard={activeBoard}
        boards={boards}
        onSelectBoard={handleSelectBoard}
        onCreateBoard={handleCreateBoard}
        currentUser={currentUserProfile}
        onUpdateUser={handleUpdateProfile}
        activeUsersCount={cursors.length || 1}
        zoom={zoom}
        onZoomIn={handleZoomIn}
        onZoomOut={handleZoomOut}
        onZoomReset={handleZoomReset}
        onAddSticky={handleAddSticky}
        notes={notes}
        onClearAll={handleClearAll}
      />

      {/* Main Zoomable/Pannable Interactive Canvas */}
      <div className="w-full h-full">
        <StickyCanvas
          boardId={activeBoardId}
          notes={notes}
          cursors={cursors}
          currentUserProfile={currentUserProfile}
          zoom={zoom}
          setZoom={setZoom}
          pan={pan}
          setPan={setPan}
        />
      </div>
    </main>
  );
}
