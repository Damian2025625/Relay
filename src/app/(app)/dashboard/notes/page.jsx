"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Plus, FileText, User, Trash2, Loader2, Pin, PinOff, Archive, ArchiveRestore,
  Search, GripVertical, X,
} from "lucide-react";
import { useDashboard } from "../context";
import { subscribeChannel } from "@/lib/realtime-client";
import { ToastContainer } from "@/components/dashboard/Toast";
import { motion, AnimatePresence } from "framer-motion";

export default function NotesPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { boards, activeBoardId, activeWorkspace } = useDashboard() || {};
  const [notes, setNotes] = useState([]);
  const [archivedCount, setArchivedCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("all"); // all | pinned | archived
  const [query, setQuery] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [noteTitle, setNoteTitle] = useState("");
  const [creating, setCreating] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [toast, setToast] = useState(null);
  const [canEdit, setCanEdit] = useState(true);

  // drag state
  const dragIdRef = useRef(null);
  const [dragId, setDragId] = useState(null);
  const [dragOverId, setDragOverId] = useState(null);

  const board = boards.find((b) => b.id === activeBoardId) || null;
  const role = activeWorkspace?.role || "";
  const canCreate = role === "owner" || role === "admin" || role === "editor";

  const loadNotes = useCallback(async (opts = {}) => {
    if (!activeBoardId) {
      setNotes([]);
      setLoading(false);
      return;
    }
    const t = opts.tab ?? tab;
    setLoading(true);
    try {
      const params = new URLSearchParams({ boardId: activeBoardId });
      if (t === "archived") params.set("archived", "1");
      if (query.trim()) params.set("q", query.trim());
      const res = await fetch(`/api/notes?${params}`);
      if (res.ok) {
        const data = await res.json();
        setNotes(data.notes || []);
        setArchivedCount(data.archivedCount ?? 0);
        setCanEdit(!!data.canEdit);
      }
    } catch {}
    setLoading(false);
  }, [activeBoardId, tab, query]);

  // debounce search a little
  useEffect(() => {
    const id = setTimeout(() => loadNotes(), 300);
    return () => clearTimeout(id);
  }, [loadNotes]);

  useEffect(() => {
    if (!activeBoardId) return;
    const unsub = subscribeChannel(`private-board-${activeBoardId}`, "board:changed", (data) => {
      if (data?.notesCreated || data?.notesUpdated || data?.notesDeleted || data?.notesReorder) loadNotes();
    });
    return () => unsub();
  }, [activeBoardId, loadNotes]);

  async function createNote() {
    if (!activeBoardId || creating) return;
    if (!noteTitle.trim()) {
      setToast({ message: "Give your note a name.", type: "error" });
      return;
    }
    setCreating(true);
    try {
      const res = await fetch("/api/notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ boardId: activeBoardId, title: noteTitle.trim() }),
      });
      if (res.ok) {
        const data = await res.json();
        setNoteTitle("");
        setCreateOpen(false);
        router.push(`/dashboard/notes/${data.note.id}`);
        loadNotes();
      } else {
        const text = await res.text();
        const d = text ? JSON.parse(text) : {};
        setToast({ message: d.error || "Failed to create note.", type: "error" });
      }
    } catch {
      setToast({ message: "Something went wrong.", type: "error" });
    }
    setCreating(false);
  }

  async function patchNote(id, fields, okMessage) {
    try {
      const res = await fetch(`/api/notes/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(fields),
      });
      if (res.ok) {
        loadNotes();
        if (okMessage) setToast(okMessage);
      } else {
        setToast({ message: "Failed to update note.", type: "error" });
      }
    } catch {
      setToast({ message: "Something went wrong.", type: "error" });
    }
  }

  async function deleteNote(id) {
    if (deleting) return;
    setDeleting(id);
    try {
      const res = await fetch(`/api/notes/${id}`, { method: "DELETE" });
      if (res.ok) {
        setConfirmDelete(null);
        loadNotes();
        setToast("Note deleted");
      } else {
        setToast({ message: "Failed to delete note.", type: "error" });
      }
    } catch {
      setToast({ message: "Something went wrong.", type: "error" });
    }
    setDeleting(null);
  }

  // ---- Drag to reorder ----
  function onDragStart(e, id) {
    dragIdRef.current = id;
    setDragId(id);
    try { e.dataTransfer.effectAllowed = "move"; } catch {}
  }
  function onDragOver(e, id) {
    if (!dragIdRef.current || dragIdRef.current === id) return;
    e.preventDefault();
    setDragOverId(id);
  }
  function onDrop(e, targetId) {
    e.preventDefault();
    const dragged = dragIdRef.current;
    dragIdRef.current = null;
    setDragId(null);
    setDragOverId(null);
    if (!dragged || dragged === targetId || !canEdit) return;
    const ids = notes.map((n) => n.id);
    const from = ids.indexOf(dragged);
    const to = ids.indexOf(targetId);
    if (from === -1 || to === -1) return;
    ids.splice(to, 0, ids.splice(from, 1)[0]);
    // keep pins floating: reorder must not pin a note above pinned ones
    setNotes((prev) => ids.map((id) => prev.find((n) => n.id === id)).filter(Boolean));
    fetch("/api/notes/reorder", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ boardId: activeBoardId, orderedIds: ids }),
    }).catch(() => {});
  }
  function onDragEnd() {
    dragIdRef.current = null;
    setDragId(null);
    setDragOverId(null);
  }

  function stripHtml(html) {
    return html?.replace(/<[^>]*>/g, "").trim() || "";
  }

  function formatDate(iso) {
    if (!iso) return "";
    const d = new Date(iso);
    return d.toLocaleDateString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
  }

  if (loading && notes.length === 0) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-brand border-t-transparent" />
      </div>
    );
  }

  if (!activeBoardId) {
    return (
      <div className="flex h-full flex-col items-center justify-center text-center p-8">
        <FileText size={40} className="mb-3 text-muted" />
        <h2 className="text-[18px] font-bold text-ink">No board selected</h2>
        <p className="mt-1 text-[13px] text-muted">Pick a board from the topbar to view and create notes.</p>
      </div>
    );
  }

  const pinnedCount = notes.filter((n) => n.pinned).length;
  const tabs = [
    { id: "all", label: "All", count: tab === "archived" ? null : notes.length },
    { id: "pinned", label: "Pinned", count: tab === "archived" ? null : pinnedCount },
    { id: "archived", label: "Archived", count: archivedCount },
  ];

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="shrink-0 px-4 sm:px-6 py-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-[24px] sm:text-[28px] font-bold tracking-[-0.02em] text-ink">Notes</h1>
            <p className="mt-0.5 text-[12px] sm:text-[13px] text-muted">{board?.emoji ? `${board.emoji} ` : ""}{board?.name}</p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search notes…"
              className="w-full rounded-lg border border-line bg-card py-2 pl-8.5 pr-7 text-[13px] text-ink placeholder:text-faint focus:border-brand focus:outline-none"
            />
            {query && (
              <button
                onClick={() => setQuery("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-muted hover:text-ink"
                title="Clear search"
              >
                <X size={12} />
              </button>
            )}
          </div>
        </div>

        {/* Tabs */}
        <div className="mt-3 flex items-center gap-1">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12px] font-medium transition-colors ${
                tab === t.id ? "bg-brand/10 text-brand" : "text-muted hover:bg-surface hover:text-ink"
              }`}
            >
              {t.label}
              {typeof t.count === "number" && t.count > 0 && (
                <span className={`rounded-full px-1.5 text-[10px] font-semibold ${tab === t.id ? "bg-brand/15" : "bg-surface"}`}>{t.count}</span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Notes list */}
      <main className="flex-1 overflow-y-auto px-4 sm:px-6 pb-10">
        <div className="space-y-2 mt-1">
          {notes.length === 0 ? (
            <EmptyState tab={tab} query={query} canCreate={canCreate} onCreate={() => setCreateOpen(true)} />
          ) : (
            <div className="space-y-2">
              {tab === "all" && canCreate && (
                <button
                  onClick={() => setCreateOpen(true)}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-line bg-transparent py-3 text-[13px] font-medium text-muted transition-colors hover:border-brand/40 hover:bg-brand/5 hover:text-brand"
                >
                  <Plus size={14} />
                  New note
                </button>
              )}
              {notes.map((n) => (
                <div
                  key={n.id}
                  onClick={() => router.push(`/dashboard/notes/${n.id}`)}
                  onDragOver={(e) => onDragOver(e, n.id)}
                  onDrop={(e) => onDrop(e, n.id)}
                  className={`cursor-pointer flex items-center justify-between gap-3 rounded-xl border bg-card p-3 transition-colors ${
                    tab === "all" && canEdit ? "border-line hover:bg-surface" : "border-line hover:bg-surface"
                  } ${dragOverId === n.id && dragId && dragId !== n.id ? "border-brand bg-brand/5" : ""}`}
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    {canEdit && (
                      <span
                        draggable
                        onDragStart={(e) => onDragStart(e, n.id)}
                        onDragEnd={onDragEnd}
                        className="hidden sm:block cursor-grab text-faint hover:text-muted"
                        title="Drag to reorder"
                        onMouseDown={(e) => e.stopPropagation()}
                      >
                        <GripVertical size={14} />
                      </span>
                    )}
                    <span className={`flex shrink-0 items-center justify-center h-9 w-9 rounded-xl text-[13px] font-semibold ${n.pinned ? "bg-amber-500/10 text-amber-600" : "bg-surface text-ink"}`}>
                      {n.pinned ? <Pin size={14} /> : n.title?.charAt(0).toUpperCase() || "N"}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14px] font-semibold text-ink hover:text-brand">
                        {n.title || "Untitled note"}
                        {n.pinned && <span className="ml-2 rounded-full bg-amber-500/10 px-1.5 py-0.5 align-middle text-[9px] font-bold uppercase tracking-wider text-amber-600">Pinned</span>}
                      </p>
                      <p className="truncate mt-0.5 text-[12px] text-muted">{stripHtml(n.content)?.slice(0, 80) || "Empty note"}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                    <div className="hidden sm:flex items-center gap-1.5 text-[11px] text-muted">
                      <User size={12} />
                      <span className="truncate max-w-[140px]">{n.updatedBy?.name || n.createdBy?.name || "You"}</span>
                    </div>
                    <span className="text-[11px] text-faint">{formatDate(n.updatedAt)}</span>
                    {canEdit && (
                      <button
                        onClick={(e) => { e.stopPropagation(); patchNote(n.id, { pinned: !n.pinned }, n.pinned ? "Unpinned" : "Pinned"); }}
                        className={`p-1.5 transition-colors ${n.pinned ? "text-amber-600 hover:text-amber-700" : "text-faint hover:text-ink"}`}
                        title={n.pinned ? "Unpin note" : "Pin note"}
                        aria-label={n.pinned ? "Unpin note" : "Pin note"}
                      >
                        <Pin size={14} className={n.pinned ? "fill-current" : ""} />
                      </button>
                    )}
                    {canEdit && (
                      <button
                        onClick={(e) => { e.stopPropagation(); patchNote(n.id, { archived: n.archived ? false : true }, n.archived ? "Restored" : "Archived"); }}
                        className="p-1.5 text-faint hover:text-ink transition-colors"
                        title={n.archived ? "Restore note" : "Archive note"}
                        aria-label={n.archived ? "Restore note" : "Archive note"}
                      >
                        {n.archived ? <ArchiveRestore size={14} /> : <Archive size={14} />}
                      </button>
                    )}
                    <button
                      onClick={(e) => { e.stopPropagation(); setConfirmDelete(n.id); }}
                      className="p-1.5 text-faint hover:text-red-500 transition-colors"
                      title="Delete note"
                      aria-label="Delete note"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>

      {/* Create note modal */}
      <AnimatePresence>
        {createOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 sm:p-6 backdrop-blur-sm overflow-y-auto"
            onClick={() => setCreateOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="relative flex w-full max-w-[460px] flex-col rounded-2xl border border-line bg-card shadow-[0_24px_48px_-12px_rgba(0,0,0,0.18)] my-auto overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div className="relative z-20 flex-shrink-0 rounded-t-2xl border-b border-line bg-gradient-to-b from-[#F8FAFF] to-white dark:from-[#080808] dark:to-black px-6 pt-6 pb-5">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="absolute right-4 top-4 flex h-7 w-7 items-center justify-center rounded-md text-muted transition-colors hover:bg-surface hover:text-ink"
                  aria-label="Close"
                >
                  <X size={16} />
                </button>
                <div className="flex items-center gap-3.5">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-brand text-white shadow-[0_4px_12px_rgba(37,99,235,0.3)]">
                    <FileText size={20} strokeWidth={2.2} />
                  </span>
                  <div>
                    <h2 className="text-[18px] font-bold tracking-[-0.01em] text-ink">New note</h2>
                    <p className="mt-0.5 text-[13px] text-muted">Give your note a name to get started.</p>
                  </div>
                </div>
              </div>

              {/* Form Body & Footer */}
              <form onSubmit={(e) => { e.preventDefault(); createNote(); }}>
                <div className="px-6 py-5">
                  <label htmlFor="note-title-input" className="block text-[12px] font-semibold uppercase tracking-wide text-muted">
                    Note title
                  </label>
                  <input
                    id="note-title-input"
                    value={noteTitle}
                    onChange={(e) => setNoteTitle(e.target.value)}
                    autoFocus
                    placeholder="e.g. Weekly Sync, Project RFC, Sprint Review..."
                    className="mt-2 w-full rounded-lg border border-input bg-card px-3.5 py-2.5 text-[14px] text-ink placeholder:text-faint focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/10 transition-colors"
                  />
                </div>

                {/* Footer */}
                <div className="relative z-20 flex-shrink-0 flex items-center justify-end gap-2.5 rounded-b-2xl border-t border-line bg-surface px-6 py-4">
                  <button
                    type="button"
                    onClick={() => setCreateOpen(false)}
                    className="rounded-lg px-4 py-2 text-[13px] font-medium text-muted transition-colors hover:bg-card hover:text-ink"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={creating || !noteTitle.trim()}
                    className="flex items-center gap-2 rounded-lg bg-brand px-5 py-2 text-[13px] font-semibold text-white shadow-sm transition-all hover:bg-blue-700 disabled:opacity-40 disabled:shadow-none"
                  >
                    {creating ? (
                      <>
                        <Loader2 size={14} className="animate-spin" />
                        <span>Creating...</span>
                      </>
                    ) : (
                      <>
                        <Plus size={15} strokeWidth={2.5} />
                        <span>Create note</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Delete note modal */}
      <AnimatePresence>
        {confirmDelete && (() => {
          const noteToDelete = notes.find((n) => n.id === confirmDelete);
          return (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 sm:p-6 backdrop-blur-sm overflow-y-auto"
              onClick={() => setConfirmDelete(null)}
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.96, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: 12 }}
                transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                className="relative flex w-full max-w-[440px] flex-col rounded-2xl border border-line bg-card shadow-[0_24px_48px_-12px_rgba(0,0,0,0.18)] my-auto overflow-hidden"
                onClick={(e) => e.stopPropagation()}
              >
                {/* Header */}
                <div className="relative z-20 flex-shrink-0 rounded-t-2xl border-b border-line bg-gradient-to-b from-[#FFF5F5] to-white dark:from-[#180808] dark:to-black px-6 pt-6 pb-5">
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(null)}
                    className="absolute right-4 top-4 flex h-7 w-7 items-center justify-center rounded-md text-muted transition-colors hover:bg-surface hover:text-ink"
                    aria-label="Close"
                  >
                    <X size={16} />
                  </button>
                  <div className="flex items-center gap-3.5">
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-red-600 text-white shadow-[0_4px_12px_rgba(220,38,38,0.3)]">
                      <Trash2 size={20} strokeWidth={2.2} />
                    </span>
                    <div>
                      <h2 className="text-[18px] font-bold tracking-[-0.01em] text-ink">Delete note</h2>
                      <p className="mt-0.5 text-[13px] text-muted">This action cannot be undone.</p>
                    </div>
                  </div>
                </div>

                {/* Body */}
                <div className="px-6 py-5">
                  <p className="text-[14px] leading-relaxed text-muted">
                    Are you sure you want to delete{" "}
                    <span className="font-semibold text-ink">
                      “{noteToDelete?.title || "this note"}”
                    </span>
                    ? This note will be permanently removed from the board for everyone.
                  </p>
                </div>

                {/* Footer */}
                <div className="relative z-20 flex-shrink-0 flex items-center justify-end gap-2.5 rounded-b-2xl border-t border-line bg-surface px-6 py-4">
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(null)}
                    disabled={Boolean(deleting)}
                    className="rounded-lg px-4 py-2 text-[13px] font-medium text-muted transition-colors hover:bg-card hover:text-ink disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteNote(confirmDelete)}
                    disabled={Boolean(deleting)}
                    className="flex items-center gap-2 rounded-lg bg-red-600 px-5 py-2 text-[13px] font-semibold text-white shadow-sm transition-all hover:bg-red-700 disabled:opacity-50 disabled:shadow-none"
                  >
                    {deleting === confirmDelete ? (
                      <>
                        <Loader2 size={14} className="animate-spin" />
                        Deleting...
                      </>
                    ) : (
                      <>
                        <Trash2 size={15} />
                        Delete note
                      </>
                    )}
                  </button>
                </div>
              </motion.div>
            </motion.div>
          );
        })()}
      </AnimatePresence>

      <ToastContainer toast={toast} onDone={() => setToast(null)} />
    </div>
  );
}

function EmptyState({ tab, query, canCreate, onCreate }) {
  const icon = <FileText size={44} className="mb-4 text-faint" />;
  if (query) {
    return (
      <div className="flex h-full flex-col items-center justify-center text-center pt-24">
        <Search size={44} className="mb-4 text-faint" />
        <h2 className="text-[16px] font-bold text-ink">No matches for &ldquo;{query}&rdquo;</h2>
        <p className="mt-1 text-[13px] text-muted">Try a different word or check the other tabs.</p>
      </div>
    );
  }
  if (tab === "archived") {
    return (
      <div className="flex h-full flex-col items-center justify-center text-center pt-24">
        {icon}
        <h2 className="text-[16px] font-bold text-ink">Nothing archived</h2>
        <p className="mt-1 text-[13px] text-muted max-w-[360px]">Archived notes are kept here, out of the main list, for as long as you need them.</p>
      </div>
    );
  }
  if (tab === "pinned") {
    return (
      <div className="flex h-full flex-col items-center justify-center text-center pt-24">
        {icon}
        <h2 className="text-[16px] font-bold text-ink">No pinned notes</h2>
        <p className="mt-1 text-[13px] text-muted max-w-[360px]">Pin the notes you keep coming back to and they will always sit at the top.</p>
      </div>
    );
  }
  return (
    <div className="flex h-full flex-col items-center justify-center text-center pt-24">
      {icon}
      <h2 className="text-[16px] font-bold text-ink">No notes yet</h2>
      <p className="mt-1 text-[13px] text-muted max-w-[360px]">Capture meeting minutes, sprint goals, or quick ideas right on your board.</p>
      {canCreate && (
        <button
          onClick={onCreate}
          className="mt-6 inline-flex items-center gap-2 rounded-xl border border-line bg-card px-5 py-2.5 text-[13px] font-medium text-ink transition-colors hover:bg-surface"
        >
          <Plus size={13} /> Create your first note
        </button>
      )}
    </div>
  );
}
