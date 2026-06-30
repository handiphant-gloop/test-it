import React, { useState } from "react";
import { Board, UserProfile, StickyNote } from "../types";
import { STICKY_COLORS } from "../lib/colors";
import {
  Layers,
  ChevronDown,
  ChevronUp,
  Plus,
  User,
  Users,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Sparkles,
  Palette,
  Share2,
  Check,
  Trash2,
  Download,
  FileSpreadsheet,
  FileText,
} from "lucide-react";

interface BoardHeaderProps {
  currentBoard: Board | null;
  boards: Board[];
  onSelectBoard: (boardId: string) => void;
  onCreateBoard: (title: string) => void;
  currentUser: UserProfile;
  onUpdateUser: (profile: UserProfile) => void;
  activeUsersCount: number;
  zoom: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onZoomReset: () => void;
  onAddSticky: (colorId: string) => void;
  notes: StickyNote[];
  onClearAll: () => void;
}

export default function BoardHeader({
  currentBoard,
  boards,
  onSelectBoard,
  onCreateBoard,
  currentUser,
  onUpdateUser,
  activeUsersCount,
  zoom,
  onZoomIn,
  onZoomOut,
  onZoomReset,
  onAddSticky,
  notes,
  onClearAll,
}: BoardHeaderProps) {
  const [showBoardDropdown, setShowBoardDropdown] = useState(false);
  const [newBoardTitle, setNewBoardTitle] = useState("");
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [tempName, setTempName] = useState(currentUser.name);
  const [tempColor, setTempColor] = useState(currentUser.color);
  const [isMinimized, setIsMinimized] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showExportDropdown, setShowExportDropdown] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  const handleExportCSV = () => {
    if (notes.length === 0) {
      alert("내보낼 포스트잇이 없습니다.");
      return;
    }
    
    // Headers for standard representation in Excel
    const headers = ["ID", "색상", "내용", "작성자", "X좌표", "Y좌표", "마지막 수정일"];
    const rows = notes.map(note => {
      const colorName = STICKY_COLORS.find(c => c.id === note.color)?.name || note.color;
      // Replace quotes and clean line breaks to guarantee CSV stability
      const cleanText = note.text.replace(/"/g, '""').replace(/\n/g, ' ');
      const formattedDate = new Date(note.updatedAt).toLocaleString("ko-KR");
      return [
        note.id,
        colorName,
        `"${cleanText}"`,
        note.authorName || "익명",
        note.x,
        note.y,
        formattedDate
      ];
    });

    // Excel friendly UTF-8 BOM prefix
    const csvContent = "\uFEFF" + [headers.join(","), ...rows.map(e => e.join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    const fileName = `${currentBoard?.title || "board"}_export_${new Date().toISOString().slice(0, 10)}.csv`;
    link.setAttribute("download", fileName);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setShowExportDropdown(false);
  };

  const handleExportMarkdown = () => {
    if (notes.length === 0) {
      alert("내보낼 포스트잇이 없습니다.");
      return;
    }

    let mdContent = `# 📋 ${currentBoard?.title || "협업 보드"} 포스트잇 문서\n\n`;
    mdContent += `* 생성일: ${new Date().toLocaleString("ko-KR")}\n`;
    mdContent += `* 포스트잇 개수: ${notes.length}개\n\n`;
    mdContent += `---\n\n`;

    notes.forEach((note, index) => {
      const colorName = STICKY_COLORS.find(c => c.id === note.color)?.name || note.color;
      const dateStr = new Date(note.updatedAt).toLocaleString("ko-KR");
      mdContent += `### 📌 포스트잇 #${index + 1}\n`;
      mdContent += `- **작성자:** ${note.authorName || "익명"}\n`;
      mdContent += `- **색상:** ${colorName}\n`;
      mdContent += `- **수정 시간:** ${dateStr}\n`;
      mdContent += `- **위치:** X: ${note.x}, Y: ${note.y}\n\n`;
      mdContent += `**내용:**\n\n${note.text || "*(내용 없음)*"}\n\n`;
      mdContent += `---\n\n`;
    });

    const blob = new Blob([mdContent], { type: "text/markdown;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    const fileName = `${currentBoard?.title || "board"}_export_${new Date().toISOString().slice(0, 10)}.md`;
    link.setAttribute("download", fileName);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setShowExportDropdown(false);
  };

  const handleShareLink = () => {
    const boardId = currentBoard?.id || "lobby";
    const inviteUrl = `${window.location.origin}${window.location.pathname}#${boardId}`;
    navigator.clipboard.writeText(inviteUrl).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }).catch((err) => {
      console.error("Link copy failed:", err);
    });
  };

  const handleCreateBoardSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBoardTitle.trim()) return;
    onCreateBoard(newBoardTitle.trim());
    setNewBoardTitle("");
    setShowBoardDropdown(false);
  };

  const handleSaveProfile = () => {
    if (!tempName.trim()) return;
    onUpdateUser({
      ...currentUser,
      name: tempName.trim(),
      color: tempColor,
    });
    setShowProfileModal(false);
  };

  const userColors = [
    "#ef4444", // Red
    "#3b82f6", // Blue
    "#10b981", // Emerald
    "#f59e0b", // Amber
    "#8b5cf6", // Violet
    "#ec4899", // Pink
  ];

  return (
    <header
      className={`absolute top-4 left-4 right-4 z-40 bg-white/90 backdrop-blur-md rounded-2xl shadow-lg border border-slate-200/60 p-3 flex flex-wrap items-center justify-between gap-4 select-none transition-transform duration-300 ease-in-out ${
        isMinimized ? "-translate-y-[calc(100%+20px)]" : ""
      }`}
    >
      {/* Drawer Minimize / Maximize Button */}
      <button
        onClick={() => setIsMinimized(!isMinimized)}
        className="absolute left-1/2 bottom-0 translate-y-full -translate-x-1/2 bg-white/95 backdrop-blur-sm border-x border-b border-slate-200/80 shadow-md rounded-b-xl px-4 py-1 text-slate-500 hover:text-indigo-600 transition-all z-50 hover:scale-105 active:scale-95 flex items-center gap-1 cursor-pointer"
        title={isMinimized ? "메뉴 열기" : "메뉴 닫기"}
      >
        {isMinimized ? (
          <>
            <ChevronDown className="w-4 h-4 animate-bounce" />
            <span className="text-[10px] font-bold">도구 모음 열기</span>
          </>
        ) : (
          <ChevronUp className="w-4 h-4" />
        )}
      </button>

      {/* Left section: Board Selector */}
      <div className="flex items-center gap-3">
        <div className="bg-indigo-600 text-white p-2.5 rounded-xl shadow-md shadow-indigo-600/20">
          <Layers className="w-5 h-5" />
        </div>
        <div className="relative">
          <button
            onClick={() => setShowBoardDropdown(!showBoardDropdown)}
            className="flex items-center gap-1 px-3 py-1.5 hover:bg-slate-100 rounded-xl font-semibold text-slate-800 transition text-sm cursor-pointer"
          >
            <span>{currentBoard ? currentBoard.title : "보드 선택..."}</span>
            <ChevronDown className={`w-4 h-4 transition-transform ${showBoardDropdown ? "rotate-180" : ""}`} />
          </button>

          {showBoardDropdown && (
            <div className="absolute top-full left-0 mt-2 w-72 bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden z-50">
              <div className="p-3 border-b border-slate-100 bg-slate-50/50">
                <form onSubmit={handleCreateBoardSubmit} className="flex gap-1.5">
                  <input
                    type="text"
                    value={newBoardTitle}
                    onChange={(e) => setNewBoardTitle(e.target.value)}
                    placeholder="새 보드 이름..."
                    className="flex-1 text-xs bg-white px-2.5 py-1.5 rounded-lg border border-slate-200 outline-none focus:ring-1 focus:ring-indigo-500 font-sans"
                  />
                  <button
                    type="submit"
                    className="bg-indigo-600 hover:bg-indigo-700 text-white p-1.5 rounded-lg transition"
                    title="보드 생성"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </form>
              </div>

              <div className="max-h-60 overflow-y-auto p-2 flex flex-col gap-0.5">
                <span className="text-[10px] font-semibold text-slate-400 px-2.5 py-1">보드 목록</span>
                {boards.map((b) => (
                  <button
                    key={b.id}
                    onClick={() => {
                      onSelectBoard(b.id);
                      setShowBoardDropdown(false);
                    }}
                    className={`text-left text-xs px-2.5 py-2 rounded-xl flex items-center justify-between transition ${
                      currentBoard?.id === b.id
                        ? "bg-indigo-50 text-indigo-700 font-semibold"
                        : "text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <span>{b.title}</span>
                    {currentBoard?.id === b.id && <span className="w-1.5 h-1.5 rounded-full bg-indigo-600" />}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Active users counts */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 bg-indigo-50 text-indigo-700 text-xs px-2.5 py-1.5 rounded-full font-semibold">
            <Users className="w-3.5 h-3.5 animate-pulse" />
            <span>실시간 {activeUsersCount}명</span>
          </div>

          {/* Invite Button */}
          <button
            onClick={handleShareLink}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-full transition-all border cursor-pointer shadow-sm hover:scale-105 active:scale-95 ${
              copied
                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                : "bg-indigo-600 hover:bg-indigo-700 text-white border-indigo-500 shadow-indigo-600/10"
            }`}
            title="이 협업 보드 링크를 복사하여 팀원 초대하기"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 shrink-0" />
                <span>복사 완료!</span>
              </>
            ) : (
              <>
                <Share2 className="w-3.5 h-3.5 shrink-0" />
                <span>팀원 초대하기</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Middle section: Sticky notes quick additions */}
      <div className="flex items-center gap-2 bg-slate-100/65 px-2.5 py-1.5 rounded-xl border border-slate-200/40">
        {STICKY_COLORS.map((col) => (
          <button
            key={col.id}
            onClick={() => onAddSticky(col.id)}
            className={`w-8 h-8 rounded-md transition-all border shadow-sm hover:scale-110 active:scale-90 flex items-center justify-center cursor-pointer ${col.bgClass} ${col.borderClass}`}
            title={`${col.name} 추가`}
          >
            <Plus className="w-4 h-4 opacity-50 text-slate-800" />
          </button>
        ))}

        <div className="w-px h-6 bg-slate-200/80 mx-1" />

        {/* Save/Export Dropdown Button */}
        <div className="relative">
          <button
            onClick={() => setShowExportDropdown(!showExportDropdown)}
            className="flex items-center gap-1.5 px-2.5 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 hover:text-indigo-800 text-xs font-bold rounded-lg transition-all cursor-pointer border border-indigo-100 shadow-sm"
            title="모든 값을 엑셀(CSV) 또는 마크다운(MD)으로 저장하기"
          >
            <Download className="w-3.5 h-3.5" />
            <span>파일 저장</span>
          </button>
          
          {showExportDropdown && (
            <>
              {/* Backing backdrop to close dropdown when clicked outside */}
              <div 
                className="fixed inset-0 z-40" 
                onClick={() => setShowExportDropdown(false)} 
              />
              <div className="absolute right-0 top-full mt-1.5 w-44 bg-white border border-slate-200 rounded-xl shadow-xl z-50 py-1 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-150">
                <button
                  onClick={handleExportCSV}
                  className="w-full text-left px-3 py-2 text-xs text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 font-medium flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Excel (.csv) 다운로드</span>
                </button>
                <button
                  onClick={handleExportMarkdown}
                  className="w-full text-left px-3 py-2 text-xs text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 font-medium flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <FileText className="w-3.5 h-3.5 text-blue-600" />
                  <span>Markdown (.md) 다운로드</span>
                </button>
              </div>
            </>
          )}
        </div>

        {/* Clear All / Reset Button */}
        <button
          onClick={() => setShowResetConfirm(true)}
          className="flex items-center gap-1.5 px-2.5 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 hover:text-rose-800 text-xs font-bold rounded-lg transition-all cursor-pointer border border-rose-100 shadow-sm"
          title="보드의 모든 포스트잇 지우기"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>전체 초기화</span>
        </button>
      </div>

      {/* Right section: Zoom controls & Profile */}
      <div className="flex items-center gap-3">
        {/* Zoom Controls */}
        <div className="flex items-center gap-0.5 bg-slate-50 border border-slate-200 rounded-xl p-0.5">
          <button
            onClick={onZoomOut}
            className="p-1.5 text-slate-600 hover:bg-slate-200 rounded-lg transition"
            title="축소"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            onClick={onZoomReset}
            className="text-xs px-2 py-1 font-semibold text-slate-700 hover:bg-slate-200 rounded-lg transition"
            title="기본 크기"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            onClick={onZoomIn}
            className="p-1.5 text-slate-600 hover:bg-slate-200 rounded-lg transition"
            title="확대"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
        </div>

        {/* User profile setting button */}
        <button
          onClick={() => {
            setTempName(currentUser.name);
            setTempColor(currentUser.color);
            setShowProfileModal(true);
          }}
          className="flex items-center gap-2 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 rounded-xl text-slate-700 transition text-xs font-semibold cursor-pointer border border-slate-200"
        >
          <div
            className="w-4 h-4 rounded-full border border-white"
            style={{ backgroundColor: currentUser.color }}
          />
          <span>{currentUser.name}</span>
        </button>
      </div>

      {/* User profile configuration Modal */}
      {showProfileModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-5 shadow-2xl border border-slate-100 w-full max-w-sm flex flex-col gap-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-indigo-600" /> 프로필 변경하기
              </h3>
              <button
                onClick={() => setShowProfileModal(false)}
                className="text-xs text-slate-400 hover:text-slate-600 font-bold"
              >
                닫기
              </button>
            </div>

            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-bold text-slate-500">닉네임</label>
                <input
                  type="text"
                  value={tempName}
                  onChange={(e) => setTempName(e.target.value)}
                  placeholder="보드에 표시할 닉네임 입력..."
                  maxLength={15}
                  className="bg-slate-50 border border-slate-200 px-3 py-2 rounded-xl text-xs outline-none focus:ring-1 focus:ring-indigo-500 font-sans font-medium text-slate-800"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-bold text-slate-500 flex items-center gap-1">
                  <Palette className="w-3.5 h-3.5" /> 커서 및 마커 색상
                </label>
                <div className="flex gap-2.5">
                  {userColors.map((color) => (
                    <button
                      key={color}
                      onClick={() => setTempColor(color)}
                      className={`w-7 h-7 rounded-full border-2 transition ${
                        tempColor === color ? "border-indigo-600 scale-110" : "border-transparent"
                      }`}
                      style={{ backgroundColor: color }}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="flex gap-2 justify-end mt-2">
              <button
                onClick={() => setShowProfileModal(false)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 rounded-xl text-xs font-semibold text-slate-600 transition"
              >
                취소
              </button>
              <button
                onClick={handleSaveProfile}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 rounded-xl text-xs font-semibold text-white transition shadow-md shadow-indigo-600/10"
              >
                저장
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reset Confirmation Modal */}
      {showResetConfirm && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-5 shadow-2xl border border-slate-100 w-full max-w-sm flex flex-col gap-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center gap-2 text-rose-600 border-b border-slate-100 pb-3">
              <Trash2 className="w-5 h-5 shrink-0" />
              <h3 className="text-sm font-bold font-sans">보드 전체 초기화</h3>
            </div>
            
            <p className="text-xs text-slate-600 leading-relaxed font-medium font-sans">
              현재 협업 보드의 모든 포스트잇이 <strong>영구 삭제</strong>됩니다. 이 작업은 되돌릴 수 없습니다. 정말로 초기화하시겠습니까?
            </p>

            <div className="flex gap-2 justify-end mt-2">
              <button
                onClick={() => setShowResetConfirm(false)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 rounded-xl text-xs font-semibold text-slate-600 cursor-pointer transition font-sans"
              >
                취소
              </button>
              <button
                onClick={() => {
                  onClearAll();
                  setShowResetConfirm(false);
                }}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 rounded-xl text-xs font-semibold text-white cursor-pointer transition shadow-md shadow-rose-600/10 font-sans"
              >
                초기화 실행
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
