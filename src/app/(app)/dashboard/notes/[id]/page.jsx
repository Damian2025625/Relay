"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useDashboard } from "../../context";
import { subscribeChannel } from "@/lib/realtime-client";
import { ToastContainer } from "@/components/dashboard/Toast";
import RelayEditor, { RelayEditorReadonly } from "@/components/dashboard/RelayEditor";
import { CustomDropdown, AssigneeDropdown } from "@/components/dashboard/NewTaskModal";
import { PRIORITIES } from "@/lib/priority";
import {
  exportWord, exportHtml, exportMarkdown, exportPlainText,
  printNote, copyRichText, copyMarkdownText,
} from "@/lib/note-exporter";
import {
  ArrowLeft, Loader2, Save, Eye, EyeOff, Maximize2, Link, Plus,
  Download, Printer, Copy, FileText, ChevronDown, Check,
} from "lucide-react";

export default function NoteEditorPage() {
  const router = useRouter();
  const params = useParams();
  const { boards, activeBoardId, activeWorkspace, user } = useDashboard() || {};
  const noteId = params?.id;

  const board = boards.find((b) => b.id === activeBoardId) || null;
  const members = board?.workspace?.members || [];
  const role = activeWorkspace?.role || "";
  const canEdit = role === "owner" || role === "admin" || role === "editor";

  const [note, setNote] = useState(null);
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [savedTitle, setSavedTitle] = useState("");
  const [savedContent, setSavedContent] = useState("");
  const [saving, setSaving] = useState(false);
  const [lastSaved, setLastSaved] = useState(null);
  const [updatedBy, setUpdatedBy] = useState(null);
  const [mode, setMode] = useState("edit");
  const [fullscreen, setFullscreen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [convertOpen, setConvertOpen] = useState(false);
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDescription, setTaskDescription] = useState("");
  const [taskColumnId, setTaskColumnId] = useState(board?.columns?.[0]?.id || "");
  const [creatingTask, setCreatingTask] = useState(false);
  const [taskPriority, setTaskPriority] = useState("medium");
  const [taskAssigneeId, setTaskAssigneeId] = useState("");
  const [boardMeta, setBoardMeta] = useState(null);
  const [boardMembers, setBoardMembers] = useState([]);
  const [toast, setToast] = useState(null);

  /* Dropdown sources: prefer the context board when it has columns; otherwise the board
     metadata fetched from /api/boards/{id} when the convert modal opened. */
  const assigneeOptions = members
    .map((m) => ({ id: m.user?.id, name: m.user?.name, email: m.user?.email }))
    .filter((m) => m.id);
  const taskColumns = board?.columns?.length ? board.columns : boardMeta?.columns || [];
  const assigneeList = boardMembers.length ? boardMembers : assigneeOptions;

  const saveTimeoutRef = useRef(null);
  const isTypingRef = useRef(false);
  const exportRef = useRef(null);
  const tiptapRef = useRef(null);
  const saveNoteRef = useRef(null);

  useEffect(() => {
    if (!exportOpen) return;
    const handler = (e) => {
      if (exportRef.current && !exportRef.current.contains(e.target)) {
        setExportOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [exportOpen]);

  /* Load the board's own record (columns + workspace members) when the convert modal opens,
     because the dashboard context board does not carry columns/members. Same source as New Task. */
  useEffect(() => {
    if (!convertOpen || !board?.id) return;
    fetch(`/api/boards/${board.id}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data) return;
        setBoardMeta(data.board || null);
        const cols = data.board?.columns || [];
        if (cols.length) setTaskColumnId((prev) => prev || cols[0].id);
        if (Array.isArray(data.members)) setBoardMembers(data.members);
      })
      .catch(() => {});
  }, [convertOpen, board?.id]);

  const loadNote = useCallback(async () => {
    if (!noteId) { setLoading(false); return; }
    setLoading(true);
    try {
      const res = await fetch(`/api/notes/${noteId}`);
      if (res.ok) {
        const data = await res.json();
        const n = data.note;
        setNote(n);
        setTitle(n.title);
        setContent(n.content);
        setSavedTitle(n.title);
        setSavedContent(n.content);
        setLastSaved(n.updatedAt ? new Date(n.updatedAt) : null);
        setUpdatedBy(n.updatedBy || n.createdBy || null);
      } else {
        router.push(`/dashboard/notes?boardId=${activeBoardId}`);
      }
    } catch { }
    setLoading(false);
  }, [noteId, activeBoardId, router]);

  const latestContentRef = useRef(content);
  const latestTitleRef = useRef(title);
  const savedContentRef = useRef(savedContent);
  const savedTitleRef = useRef(savedTitle);
  useEffect(() => {
    latestContentRef.current = content;
    latestTitleRef.current = title;
    savedContentRef.current = savedContent;
    savedTitleRef.current = savedTitle;
  }, [content, title, savedContent, savedTitle]);

  useEffect(() => {
    (async () => {
      await Promise.resolve(); // yield so setState is not synchronous within the effect
      loadNote();
    })();
  }, [loadNote]);

  // Pusher sync
  useEffect(() => {
    if (!activeBoardId) return;
    const unsub = subscribeChannel(`private-board-${activeBoardId}`, "board:changed", (data) => {
      // Ignore self-echoes from our own saves
      if (data?.actorId && user?.id && data.actorId === user.id) return;

      if (data?.notesUpdated && data?.note?.id === noteId && !isTypingRef.current) {
        const n = data.note;
        setContent(n.content);
        setSavedContent(n.content);
        setTitle(n.title);
        setSavedTitle(n.title);
        setLastSaved(n.updatedAt ? new Date(n.updatedAt) : new Date());
        setUpdatedBy(n.updatedBy || null);
      }
    });
    return () => unsub();
  }, [activeBoardId, noteId, user?.id]);

  // Save
  const saveNote = useCallback(async () => {
    if (!noteId || !canEdit || saving) return;
    const textToSave = latestContentRef.current;
    const titleToSave = latestTitleRef.current;
    if (titleToSave === savedTitleRef.current && textToSave === savedContentRef.current) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/notes/${noteId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: titleToSave.trim() || "Untitled note", content: textToSave }),
      });
      if (res.ok) {
        const data = await res.json();
        setSavedTitle(titleToSave);
        setSavedContent(textToSave);
        setLastSaved(new Date());
        setUpdatedBy(data.note.updatedBy || null);

        // If user typed more while save was in flight, schedule another save
        if (latestContentRef.current !== textToSave || latestTitleRef.current !== titleToSave) {
          if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
          saveTimeoutRef.current = setTimeout(() => {
            isTypingRef.current = false;
            saveNoteRef.current?.();
          }, 1500);
        }
      }
    } catch { }
    setSaving(false);
  }, [noteId, canEdit, saving]);

  useEffect(() => { saveNoteRef.current = saveNote; }, [saveNote]);

  const handleTitleChange = (e) => {
    const val = e.target.value;
    setTitle(val);
    latestTitleRef.current = val;
    isTypingRef.current = true;
    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    saveTimeoutRef.current = setTimeout(() => { isTypingRef.current = false; saveNote(); }, 1500);
  };

  const handleEditorChange = useCallback((html) => {
    setContent(html);
    latestContentRef.current = html;
    isTypingRef.current = true;
    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    saveTimeoutRef.current = setTimeout(() => { isTypingRef.current = false; saveNote(); }, 1500);
  }, [saveNote]);

  /* Opens the convert modal, prefilled with the text currently selected in the editor */
  const openConvert = () => {
    try {
      const ed = tiptapRef.current;
      if (ed) {
        const { from, to, empty } = ed.state.selection;
        if (!empty) {
          const text = ed.state.doc.textBetween(from, to, "\n").replace(/[ \t]+/g, " ").trim();
          if (text) {
            const firstLine = text.split("\n").find((l) => l.trim()) || text;
            setTaskTitle(firstLine.length > 80 ? firstLine.slice(0, 77).trimEnd() + "..." : firstLine.trim());
            if (text.length > firstLine.trim().length + 1) setTaskDescription(text);
            else setTaskDescription("");
          } else {
            setTaskTitle("");
            setTaskDescription("");
          }
        } else {
          setTaskTitle("");
          setTaskDescription("");
        }
      }
    } catch {}
    setConvertOpen(true);
  };

  const handleCreateTask = async (e) => {
    e.preventDefault();
    if (!taskTitle.trim() || !taskColumnId || creatingTask) return;
    setCreatingTask(true);
    try {
      const res = await fetch(`/api/boards/${board.id}/tasks`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: taskTitle.trim(),
          description: taskDescription.trim() || null,
          columnId: taskColumnId,
          priority: taskPriority,
          assigneeId: taskAssigneeId || null,
        }),
      });
      if (res.ok) {
        setConvertOpen(false);
        setToast("Task created");
      }
    } catch {
      setToast({ message: "Failed to create task.", type: "error" });
    } finally {
      setCreatingTask(false);
    }
  };

  /* ---------- Export Handlers ---------- */
  const noteTitle = title || "Untitled Note";

  const handleExportWord = () => {
    exportWord({ title: noteTitle, content });
    setExportOpen(false);
  };

  const handleExportHtml = () => {
    exportHtml({ title: noteTitle, content });
    setExportOpen(false);
  };

  const handleExportMarkdown = () => {
    exportMarkdown({ title: noteTitle, content });
    setExportOpen(false);
  };

  const handleExportPlainText = () => {
    exportPlainText({ title: noteTitle, content });
    setExportOpen(false);
  };

  const handlePrint = () => {
    setExportOpen(false);
    printNote({ title: noteTitle, content });
  };

  const handleCopyHtml = async () => {
    const ok = await copyRichText({ content });
    setToast(ok ? "Copied rich text!" : "Failed to copy rich text");
    setExportOpen(false);
  };

  const handleCopyMarkdown = async () => {
    const ok = await copyMarkdownText({ title: noteTitle, content });
    setToast(ok ? "Copied markdown!" : "Failed to copy markdown");
    setExportOpen(false);
  };

  const isDirty = title !== savedTitle || content !== savedContent;

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-brand border-t-transparent" />
      </div>
    );
  }

  return (
    <div className={`flex h-full flex-col bg-card ${fullscreen ? "fixed inset-0 z-[100]" : "relative"}`}>
      {/* Header */}
      <header className={`shrink-0 border-b border-line bg-card px-3 py-2.5 sm:px-6 sm:py-3 ${fullscreen ? "relative z-20" : ""}`}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0 flex-1 mr-1 sm:mr-2">
            <button
              onClick={() => router.push(`/dashboard/notes?boardId=${activeBoardId}`)}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line text-muted transition-colors hover:bg-surface"
              title="Back to notes"
            >
              <ArrowLeft size={14} />
            </button>
            <div className="min-w-0 flex-1">
              <input
                value={title}
                onChange={handleTitleChange}
                autoFocus
                placeholder="Untitled note"
                className="w-full min-w-0 truncate bg-transparent text-[16px] sm:text-[20px] font-bold text-ink placeholder:text-faint focus:outline-none"
                disabled={!canEdit}
              />
              <p className="truncate text-[11px] sm:text-[12px] text-muted">{board?.emoji ? `${board.emoji} ` : ""}{board?.name} · Notes</p>
            </div>
          </div>
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            {/* Presence avatars - desktop only */}
            <div className="hidden sm:flex items-center gap-1">
              {members.slice(0, 4).map((m) => (
                <button key={m.user?.id} title={m.user?.name} className="h-6 w-6 rounded-full border border-line bg-card">
                  {m.user?.avatar ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={m.user.avatar} alt={m.user.name} className="h-6 w-6 rounded-full" />
                  ) : (
                    <span className="flex h-full w-full items-center justify-center text-[10px] font-semibold text-muted">
                      {m.user?.name?.charAt(0)?.toUpperCase()}
                    </span>
                  )}
                </button>
              ))}
            </div>
            <button
              onClick={() => setFullscreen(!fullscreen)}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line text-muted transition-colors hover:bg-surface"
              title={fullscreen ? "Exit focus" : "Focus mode"}
            >
              <Maximize2 size={13} />
            </button>
            <button
              onClick={() => setMode(mode === "edit" ? "preview" : "edit")}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line text-muted transition-colors hover:bg-surface"
              title={mode === "edit" ? "Preview" : "Edit"}
            >
              {mode === "edit" ? <Eye size={14} /> : <EyeOff size={14} />}
            </button>
            <button
              onClick={() => {
                navigator.clipboard?.writeText(`${window.location.origin}/dashboard/notes/${noteId}`);
                setToast("Link copied");
              }}
              className="hidden sm:flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line text-muted transition-colors hover:bg-surface"
              title="Copy link"
            >
              <Link size={14} />
            </button>
            {/* Export dropdown */}
            <div className="relative shrink-0" ref={exportRef}>
              <button
                onClick={() => setExportOpen(!exportOpen)}
                className="flex h-8 shrink-0 items-center gap-1 rounded-lg border border-line bg-card px-2 sm:px-2.5 text-[12px] font-medium text-muted transition-colors hover:bg-surface hover:text-ink"
                title="Export note"
              >
                <Download size={13} />
                <span className="hidden sm:inline">Export</span>
                <ChevronDown size={11} className={`transition-transform ${exportOpen ? "rotate-180" : ""}`} />
              </button>
              {exportOpen && (
                <div className="absolute right-0 top-full z-50 mt-1.5 w-60 overflow-hidden rounded-xl border border-line bg-card p-1 shadow-2xl">
                  {/* Share on mobile */}
                  <div className="sm:hidden">
                    <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted">Share</p>
                    <button
                      onClick={() => {
                        navigator.clipboard?.writeText(`${window.location.origin}/dashboard/notes/${noteId}`);
                        setToast("Link copied");
                        setExportOpen(false);
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-[12px] text-ink transition-colors hover:bg-surface"
                    >
                      <Link size={14} className="text-brand" />
                      <span>Copy link to note</span>
                    </button>
                    <div className="my-1 border-t border-line" />
                  </div>
                  <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted">Export Files</p>
                  <button
                    onClick={handleExportWord}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-[12px] text-ink transition-colors hover:bg-surface"
                  >
                    <FileText size={14} className="text-blue-600" />
                    <span>Download Word (.doc)</span>
                  </button>
                  <button
                    onClick={handleExportHtml}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-[12px] text-ink transition-colors hover:bg-surface"
                  >
                    <Download size={14} className="text-brand" />
                    <span>Download HTML (.html)</span>
                  </button>
                  <button
                    onClick={handleExportMarkdown}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-[12px] text-ink transition-colors hover:bg-surface"
                  >
                    <FileText size={14} className="text-purple-600" />
                    <span>Download Markdown (.md)</span>
                  </button>
                  <button
                    onClick={handleExportPlainText}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-[12px] text-ink transition-colors hover:bg-surface"
                  >
                    <FileText size={14} className="text-muted" />
                    <span>Download Plain Text (.txt)</span>
                  </button>
                  <div className="my-1 border-t border-line" />
                  <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted">Quick Actions</p>
                  <button
                    onClick={handlePrint}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-[12px] text-ink transition-colors hover:bg-surface"
                  >
                    <Printer size={14} className="text-amber-600" />
                    <span>Print / Save as PDF</span>
                  </button>
                  <button
                    onClick={handleCopyHtml}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-[12px] text-ink transition-colors hover:bg-surface"
                  >
                    <Copy size={14} className="text-sky-600" />
                    <span>Copy as Rich Text</span>
                  </button>
                  <button
                    onClick={handleCopyMarkdown}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-[12px] text-ink transition-colors hover:bg-surface"
                  >
                    <Copy size={14} className="text-emerald-600" />
                    <span>Copy as Markdown</span>
                  </button>
                </div>
              )}
            </div>

            {canEdit && (
              <button
                onClick={openConvert}
                className="flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-brand/30 bg-brand/5 px-2 sm:px-2.5 text-[12px] font-semibold text-brand transition-colors hover:border-brand hover:bg-brand/10"
                title="Convert selected text to task"
              >
                <Plus size={13} />
                <span className="hidden md:inline">Convert</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Editor body */}
      <div className="flex-1 overflow-hidden p-2.5 sm:p-6">
        <div className="mx-auto max-w-4xl h-full">
          {mode === "edit" ? (
            <RelayEditor
              content={content}
              onChange={handleEditorChange}
              editable={canEdit}
              autofocus
              placeholder="Start writing your note..."
              className="h-full"
              editorRef={tiptapRef}
            />
          ) : (
            <div className={`h-full overflow-y-auto overflow-x-auto ${fullscreen ? "text-lg" : ""}`}>
              <RelayEditorReadonly content={content} />
            </div>
          )}
        </div>
      </div>

      {/* Footer status bar */}
      <footer className={`shrink-0 border-t border-line bg-card px-3 py-2 sm:px-6 sm:py-2.5 ${fullscreen ? "relative z-20" : ""}`}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 sm:gap-3 text-[11px] min-w-0 flex-1">
            <span
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-0.5 font-medium transition-colors ${
                saving
                  ? "bg-amber-500/10 text-amber-600 dark:text-amber-400"
                  : isDirty
                  ? "bg-muted/10 text-muted"
                  : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  saving ? "animate-pulse bg-amber-500" : isDirty ? "bg-muted" : "bg-emerald-500"
                }`}
              />
              <span className="truncate">{saving ? "Saving..." : isDirty ? "Unsaved changes" : "All changes saved"}</span>
            </span>
            {lastSaved && (
              <span className="hidden xs:inline sm:inline text-muted truncate">Saved {lastSaved.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}</span>
            )}
            {updatedBy && <span className="hidden md:inline text-muted truncate">by {updatedBy.name}</span>}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {saving && <Loader2 size={12} className="animate-spin text-muted" />}
            <button
              onClick={saveNote}
              disabled={!isDirty || saving}
              className="flex items-center gap-1.5 rounded-lg border border-line px-2.5 sm:px-3 py-1.5 text-[11px] font-medium text-muted transition-colors hover:bg-surface disabled:opacity-50"
            >
              <Save size={12} /> Save
            </button>
          </div>
        </div>
      </footer>

      {/* Convert to task modal */}
      {convertOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm" onClick={() => setConvertOpen(false)}>
          <div className="w-full max-w-[480px] rounded-2xl border border-line bg-card shadow-[0_24px_48px_-12px_rgba(0,0,0,0.18)]" onClick={(e) => e.stopPropagation()}>
            <div className="flex-shrink-0 border-b border-line px-6 pt-6 pb-5">
              <div className="flex items-center gap-3.5">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-brand text-white shadow-[0_4px_12px_rgba(37,99,235,0.3)]">
                  <Plus size={20} strokeWidth={2.5} />
                </span>
                <div>
                  <h2 className="text-[18px] font-bold tracking-[-0.01em] text-ink">Create task from note</h2>
                  <p className="mt-0.5 text-[13px] text-muted">Turn the highlighted text into a Kanban card.</p>
                </div>
              </div>
            </div>
            <form onSubmit={handleCreateTask} className="px-6 pb-6 pt-5">
              <label className="block text-[12px] font-semibold uppercase tracking-wide text-muted">Title</label>
              <input
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                placeholder="What needs to be done?"
                className="mt-2 w-full rounded-lg border border-input bg-card px-3.5 py-2.5 text-[14px] text-ink placeholder:text-faint focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/10"
              />
              <label className="mt-4 block text-[12px] font-semibold uppercase tracking-wide text-muted">
                Description <span className="font-normal normal-case tracking-normal">(optional)</span>
              </label>
              <textarea
                value={taskDescription}
                onChange={(e) => setTaskDescription(e.target.value)}
                rows={3}
                placeholder="Add more details..."
                className="mt-2 w-full resize-none rounded-lg border border-input bg-card px-3.5 py-2.5 text-[14px] text-ink placeholder:text-faint focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/10"
              />
              <div className="mt-4">
                <label className="block text-[12px] font-semibold uppercase tracking-wide text-muted">Column</label>
                <div className="mt-2">
                  <CustomDropdown
                    options={taskColumns}
                    value={taskColumnId}
                    onChange={setTaskColumnId}
                    placeholder="Select column"
                  />
                </div>
              </div>
              <div className="mt-4">
                <label className="block text-[12px] font-semibold uppercase tracking-wide text-muted">
                  Priority <span className="font-normal normal-case tracking-normal">(optional)</span>
                </label>
                <div className="mt-2">
                  <CustomDropdown
                    options={PRIORITIES}
                    value={taskPriority}
                    onChange={setTaskPriority}
                    placeholder="Select priority"
                  />
                </div>
              </div>
              <div className="mt-4">
                <label className="block text-[12px] font-semibold uppercase tracking-wide text-muted">
                  Assign to <span className="font-normal normal-case tracking-normal">(optional)</span>
                </label>
                <div className="mt-2">
                  <AssigneeDropdown
                    members={assigneeList}
                    value={taskAssigneeId}
                    onChange={setTaskAssigneeId}
                  />
                </div>
              </div>
              <div className="mt-6 flex items-center justify-end gap-2.5 border-t border-line pt-4">
                <button
                  type="button"
                  onClick={() => setConvertOpen(false)}
                  className="rounded-lg px-4 py-2 text-[13px] font-medium text-muted transition-colors hover:bg-surface hover:text-ink"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingTask || !taskTitle.trim()}
                  className="flex items-center gap-1.5 rounded-lg bg-brand px-4 py-2 text-[13px] font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
                >
                  {creatingTask ? <Loader2 size={13} className="animate-spin" /> : <Plus size={13} />}
                  {creatingTask ? "Creating..." : "Create task"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ToastContainer toast={toast} onDone={() => setToast(null)} />
    </div>
  );
}
