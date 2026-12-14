"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, FolderKanban, MoreHorizontal, Pencil, Archive, Trash2, Loader2, ArrowRight, ClipboardList, Calendar, User, Copy, Settings, UploadCloud, Download } from "lucide-react";
import NewProjectModal from "@/components/dashboard/NewProjectModal";
import ImportProjectModal from "@/components/dashboard/ImportProjectModal";
import ExportProjectModal from "@/components/dashboard/ExportProjectModal";
import { ToastContainer } from "@/components/dashboard/Toast";
import { subscribeChannel } from "@/lib/realtime-client";

function useWorkspaces() {
  const [workspaces, setWorkspaces] = useState([]);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me");
      if (res.ok) {
        const data = await res.json();
        setWorkspaces(data.workspaces || []);
        setActiveWorkspaceId((prev) => prev || data.workspaces?.[0]?.id || null);
      }
    } catch { }
  }, []);

  useEffect(() => {
    (async () => {
      await Promise.resolve(); // yield so setState is not synchronous within the effect
      load();
    })();
  }, [load]);

  return { workspaces, activeWorkspaceId, setActiveWorkspaceId, load };
}


export default function ProjectsPage() {
  const router = useRouter();
  const { workspaces, activeWorkspaceId, load } = useWorkspaces();
  const [boards, setBoards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [exportBoard, setExportBoard] = useState(null);
  const [newName, setNewName] = useState("");
  const [creating, setCreating] = useState(false);
  const [menuOpen, setMenuOpen] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState("");
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [archiving, setArchiving] = useState(null);
  const [duplicating, setDuplicating] = useState(null);
  const [toast, setToast] = useState(null);

  const role = workspaces.find((w) => w.id === activeWorkspaceId)?.role;
  const canManageProjects = role === "owner" || role === "admin";

  const loadBoards = useCallback(async (silent = false) => {
    if (!activeWorkspaceId) return;
    if (!silent) setLoading(true);
    try {
      const res = await fetch(`/api/projects?workspaceId=${activeWorkspaceId}`);
      const data = await res.json();
      setBoards(data.boards || []);
    } catch { }
    if (!silent) setLoading(false);
  }, [activeWorkspaceId]);

  useEffect(() => {
    (async () => {
      await Promise.resolve(); // yield so setState is not synchronous within the effect
      loadBoards();
    })();
  }, [loadBoards]);

  // Live updates: project created / renamed / archived / deleted elsewhere
  useEffect(() => {
    if (!activeWorkspaceId) return;
    const unsub = subscribeChannel(`private-workspace-${activeWorkspaceId}`, "workspace:changed", () => {
      loadBoards(true);
    });
    return unsub;
  }, [activeWorkspaceId, loadBoards]);

  async function createProject(projectName, columns) {
    if (!projectName || creating) return;
    setCreating(true);
    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: projectName, workspaceId: activeWorkspaceId, columns }),
      });
      const data = await res.json();
      if (res.ok) {
        setShowModal(false);
        setToast("Project created");
        router.push(`/dashboard?b=${data.board.id}`);
      }
    } catch { }
    setCreating(false);
  }

  async function renameProject(id) {
    if (!editName.trim()) return;
    try {
      const res = await fetch(`/api/projects/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: editName }),
      });
      if (res.ok) {
        setEditingId(null);
        setEditName("");
        setBoards((prev) => prev.map((b) => b.id === id ? { ...b, name: editName } : b));
        setToast("Project renamed");
      }
    } catch { }
  }

  async function archiveProject(id) {
    setArchiving(id);
    try {
      const res = await fetch(`/api/projects/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ archived: true }),
      });
      if (res.ok) {
        setBoards((prev) => prev.filter((b) => b.id !== id));
        setToast("Project archived");
        window.dispatchEvent(new Event("boards:refresh"));
      }
    } catch { }
    setArchiving(null);
  }

  async function duplicateProject(id) {
    setDuplicating(id);
    try {
      const res = await fetch(`/api/projects/${id}/duplicate`, { method: "POST" });
      const text = await res.text();
      const data = text ? JSON.parse(text) : {};
      if (res.ok) {
        setToast("Project duplicated");
        window.dispatchEvent(new Event("boards:refresh"));
        await loadBoards(true);
        if (data.board?.id) router.push(`/dashboard?b=${data.board.id}`);
      } else {
        setToast({ message: data.error || "Failed to duplicate.", type: "error" });
      }
    } catch {
      setToast({ message: "Something went wrong.", type: "error" });
    }
    setDuplicating(null);
  }

  async function deleteProject(id) {
    setDeleting(true);
    try {
      const res = await fetch(`/api/projects/${id}`, { method: "DELETE" });
      if (res.ok) {
        setDeleteConfirm(null);
        setBoards((prev) => prev.filter((b) => b.id !== id));
        setToast("Project deleted");
        window.dispatchEvent(new Event("boards:refresh"));
      }
    } catch { }
    setDeleting(false);
  }

  return (
    <div className="flex min-h-full flex-col p-4 sm:p-8">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[24px] font-bold tracking-[-0.01em] text-ink">Projects</h1>
          <p className="mt-1 text-[14px] text-muted">Manage all your projects in one place.</p>
        </div>
        {canManageProjects && (
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowImportModal(true)}
              className="inline-flex items-center gap-2 rounded-lg border border-line bg-card px-3.5 py-2 text-[13px] font-semibold text-ink transition-colors hover:bg-surface"
            >
              <UploadCloud size={15} />
              Import board
            </button>
          </div>
        )}
      </div>

      {/* Content */}
      {loading ? (
        <div className="flex flex-1 items-center justify-center">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-brand border-t-transparent" />
        </div>
      ) : boards.length === 0 ? (
        <div className="flex flex-1 items-center justify-center">
          <div className="text-center">
            <FolderKanban size={48} className="mx-auto text-[#C4C4C4]" />
            <p className="mt-4 text-[15px] text-muted">No projects yet. Create your first one or import an existing board.</p>
            {canManageProjects && (
              <div className="mt-5 flex items-center justify-center gap-2.5">
                <button
                  onClick={() => setShowModal(true)}
                  className="inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2.5 text-[13px] font-semibold text-white transition-colors hover:bg-blue-700"
                >
                  <Plus size={15} strokeWidth={2.5} />
                  New Project
                </button>
                <button
                  onClick={() => setShowImportModal(true)}
                  className="inline-flex items-center gap-2 rounded-lg border border-line bg-card px-4 py-2.5 text-[13px] font-semibold text-ink transition-colors hover:bg-surface"
                >
                  <UploadCloud size={15} />
                  Import from Trello / CSV
                </button>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {boards.map((board) => (
            <div
              key={board.id}
              onClick={() => router.push(`/dashboard?b=${board.id}`)}
              className="group relative flex cursor-pointer overflow-hidden rounded-xl border border-[#e8eef5] bg-card shadow-[0_1px_3px_rgba(15,23,42,0.04)] transition-all hover:border-brand/30 hover:shadow-[0_6px_20px_-4px_rgba(37,99,235,0.15)]"
            >
              {/* Left accent bar */}
              <div className="w-1.5 flex-shrink-0 bg-gradient-to-b from-brand via-blue-500 to-blue-600" />

              <div className="flex min-w-0 flex-1 flex-col p-4">
                {/* Header: logo + title + menu */}
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    {/* Layered logo */}
                    <div className="relative flex-shrink-0">
                      <div className="absolute -top-0.5 -left-0.5 h-full w-full rounded-xl bg-brand/10" />
                      <span className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-brand to-blue-600 text-[15px] font-bold text-white shadow-sm">
                        {board.emoji || board.name.charAt(0).toUpperCase()}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <h3 className="truncate text-[14px] font-semibold tracking-[-0.01em] text-ink">
                        {board.name}
                      </h3>
                      <div className="mt-0.5 flex items-center gap-1 text-[#64748b]">
                        <ClipboardList size={13} strokeWidth={2} />
                        <span className="text-[12px] font-medium">
                          {board._count?.tasks || 0} task{board._count?.tasks === 1 ? "" : "s"}
                        </span>
                      </div>
                      {board.description && (
                        <p className="mt-0.5 truncate text-[12px] text-muted" title={board.description}>
                          {board.description}
                        </p>
                      )}
                    </div>
                  </div>

                  {canManageProjects && (
                    <div
                      className="relative z-10 flex-shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        onClick={() => setMenuOpen(menuOpen === board.id ? null : board.id)}
                        className="flex h-6 w-6 items-center justify-center rounded-md text-[#94a3b8] opacity-0 transition-all hover:bg-surface hover:text-ink group-hover:opacity-100"
                      >
                        <MoreHorizontal size={15} />
                      </button>
                      {menuOpen === board.id && (
                        <div className="absolute right-0 top-7 z-20 w-40 overflow-hidden rounded-lg border border-line bg-card py-1 shadow-xl">
                      <button
                        onClick={() => { setEditingId(board.id); setEditName(board.name); setMenuOpen(null); }}
                        className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[12px] text-ink transition-colors hover:bg-surface"
                      >
                        <Pencil size={13} />
                        Rename
                      </button>
                      <button
                        onClick={() => { setMenuOpen(null); router.push(`/dashboard/settings/board?b=${board.id}`); }}
                        className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[12px] text-ink transition-colors hover:bg-surface"
                      >
                        <Settings size={13} />
                        Settings
                      </button>
                      <button
                        onClick={() => { setExportBoard(board); setMenuOpen(null); }}
                        className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[12px] text-ink transition-colors hover:bg-surface"
                      >
                        <Download size={13} />
                        Export
                      </button>
                      <button
                        onClick={() => { duplicateProject(board.id); setMenuOpen(null); }}
                        disabled={duplicating === board.id}
                        className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[12px] text-ink transition-colors hover:bg-surface disabled:opacity-50"
                      >
                        {duplicating === board.id ? <Loader2 size={13} className="animate-spin" /> : <Copy size={13} />}
                        Duplicate
                      </button>
                      <button
                        onClick={() => { archiveProject(board.id); setMenuOpen(null); }}
                        disabled={archiving === board.id}
                        className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[12px] text-ink transition-colors hover:bg-surface disabled:opacity-50"
                      >
                        {archiving === board.id ? <Loader2 size={13} className="animate-spin" /> : <Archive size={13} />}
                        Archive
                      </button>
                          <div className="my-0.5 border-t border-line" />
                          <button
                            onClick={() => { setDeleteConfirm(board.id); setMenuOpen(null); }}
                            className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[12px] text-red-600 transition-colors hover:bg-red-50"
                          >
                            <Trash2 size={13} />
                            Delete
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Rename inline */}
                {editingId === board.id && (
                  <div
                    className="mt-3 flex items-center gap-2"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") renameProject(board.id);
                        if (e.key === "Escape") setEditingId(null);
                      }}
                      className="min-w-0 flex-1 rounded-md border border-line px-2 py-1 text-[12px] font-medium text-ink focus:border-brand focus:outline-none"
                      autoFocus
                    />
                    <button
                      onClick={() => renameProject(board.id)}
                      className="rounded-md bg-brand px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-blue-700"
                    >
                      Save
                    </button>
                  </div>
                )}

                {/* Owner */}
                {board.owner && editingId !== board.id && (
                  <div className="mt-3 flex items-center gap-2.5">
                    <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-[#eef2f7] dark:bg-[#111111]">
                      <User size={15} strokeWidth={1.8} className="text-[#94a3b8]" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[10px] font-medium text-[#64748b]">Owner</p>
                      <p className="truncate text-[12px] font-semibold text-ink">
                        {board.owner.name || board.owner.email}
                      </p>
                    </div>
                  </div>
                )}

                <div className="flex-1" />

                {/* Footer */}
                {editingId !== board.id && (
                  <div className="mt-3 flex items-center justify-between border-t border-[#eef2f7] pt-3">
                    <div className="flex items-center gap-2.5">
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100/70 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                        Active
                      </span>
                      <span className="h-3.5 w-px bg-[#e2e8f0] dark:bg-[#1d1d1d]" />
                      <span className="flex items-center gap-1 text-[#64748b]">
                        <Calendar size={13} strokeWidth={2} />
                        <span className="text-[11px] font-medium text-ink">
                          {new Date(board.createdAt).toLocaleDateString("en-US", {
                            month: "short",
                            day: "numeric",
                          })}
                        </span>
                      </span>
                    </div>

                    <span
                      className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-brand text-[11px] font-bold text-white ring-2 ring-brand/15"
                      title={board.owner?.name || board.owner?.email || "Member"}
                    >
                      {board.owner?.name?.charAt(0)?.toUpperCase() || board.owner?.email?.charAt(0)?.toUpperCase() || "?"}
                    </span>
                  </div>
                )}
              </div>

              {/* Open affordance */}
              <div className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-end p-2 opacity-0 transition-opacity group-hover:pointer-events-auto group-hover:opacity-100">
                <span className="flex h-6 w-6 items-center justify-center rounded-md bg-brand text-white shadow-sm transition-transform group-hover:translate-x-0.5">
                  <ArrowRight size={13} strokeWidth={2.5} />
                </span>
              </div>
            </div>
          ))}

          {/* Add project card */}
          {canManageProjects && (
            <button
              onClick={() => setShowModal(true)}
              className="group flex min-h-[120px] flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#d1d5db] text-muted transition-colors hover:border-brand/40 hover:bg-brand/5 hover:text-brand"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-surface transition-colors group-hover:bg-brand/10">
                <Plus size={16} strokeWidth={2} />
              </span>
              <span className="text-[12px] font-medium">New Project</span>
            </button>
          )}
        </div>
      )}

      {/* New Project Modal */}
      <NewProjectModal
        open={showModal}
        onClose={() => setShowModal(false)}
        onCreate={createProject}
        creating={creating}
        workspaceId={activeWorkspaceId}
        onOpenImport={() => setShowImportModal(true)}
      />

      {/* Import Project Modal */}
      <ImportProjectModal
        open={showImportModal}
        onClose={() => setShowImportModal(false)}
        workspaceId={activeWorkspaceId}
        onImportSuccess={() => {
          setToast("Project imported successfully");
          loadBoards(true);
        }}
      />

      {/* Export Project Modal */}
      <ExportProjectModal
        open={!!exportBoard}
        onClose={() => setExportBoard(null)}
        board={exportBoard}
        boardId={exportBoard?.id}
      />

      {/* Delete Confirm */}
      <AnimatePresence>
        {deleteConfirm && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40"
            onClick={() => { if (!deleting) setDeleteConfirm(null); }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 8 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="w-full max-w-[400px] rounded-2xl bg-card p-8 shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <h2 className="text-[18px] font-bold text-ink">Delete project?</h2>
              <p className="mt-2 text-[14px] text-muted">This will permanently delete this project and all its tasks. This cannot be undone.</p>
              <div className="mt-6 flex gap-3">
                <button onClick={() => setDeleteConfirm(null)} disabled={deleting} className="flex-1 rounded-lg border border-line py-2.5 text-[14px] font-medium text-ink hover:bg-surface disabled:opacity-50">Cancel</button>
                <button onClick={() => deleteProject(deleteConfirm)} disabled={deleting} className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-red-500 py-2.5 text-[14px] font-semibold text-white hover:bg-red-600 disabled:opacity-50">
                  {deleting ? (
                    <>
                      <Loader2 size={15} className="animate-spin" />
                      Deleting...
                    </>
                  ) : (
                    "Delete"
                  )}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <ToastContainer toast={toast} onDone={() => setToast(null)} />
    </div>
  );
}
