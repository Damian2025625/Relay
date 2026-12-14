"use client";

import { useEffect, useState, useCallback, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  Copy,
  Archive,
  ArchiveRestore,
  Trash2,
  Loader2,
  Save,
} from "lucide-react";
import { useDashboard } from "../../context";
import SettingsShell from "@/components/dashboard/SettingsShell";
import { CustomDropdown } from "@/components/dashboard/NewTaskModal";
import { ToastContainer } from "@/components/dashboard/Toast";
import CustomFieldsManager from "@/components/dashboard/CustomFieldsManager";

const EMOJIS = [
  "📌", "🚀", "🎯", "🛠️", "📦", "🧪", "🐛", "💡",
  "🗂️", "🔐", "🌱", "🎨", "📊", "⚙️", "🧭", "🏗️",
  "📈", "🧩", "🍀", "🎬", "🧰", "☁️", "🔔", "📝",
];

function BoardSettingsInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { activeWorkspaceId, workspaces, activeBoardId, selectBoard } = useDashboard();

  const role = workspaces.find((w) => w.id === activeWorkspaceId)?.role;
  const canManage = role === "owner" || role === "admin";

  const [activeBoards, setActiveBoards] = useState([]);
  const [archivedBoards, setArchivedBoards] = useState([]);
  const [loading, setLoading] = useState(true);

  const [selectedId, setSelectedId] = useState(null);
  const [name, setName] = useState("");
  const [emoji, setEmoji] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState(null);
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [toast, setToast] = useState(null);

  const loadBoards = useCallback(async () => {
    if (!activeWorkspaceId) return;
    setLoading(true);
    try {
      const [activeRes, archivedRes] = await Promise.all([
        fetch(`/api/projects?workspaceId=${activeWorkspaceId}`),
        fetch(`/api/projects?workspaceId=${activeWorkspaceId}&archived=1`),
      ]);
      const activeData = activeRes.ok ? await activeRes.json() : {};
      const archivedData = archivedRes.ok ? await archivedRes.json() : {};
      setActiveBoards(activeData.boards || []);
      setArchivedBoards(archivedData.boards || []);
    } catch {}
    setLoading(false);
  }, [activeWorkspaceId]);

  useEffect(() => {
    (async () => {
      await Promise.resolve(); // yield so setState is not synchronous within the effect
      await loadBoards();
    })();
  }, [loadBoards]);

  const paramBoard = searchParams.get("b");
  const list = activeBoards.length > 0 ? activeBoards : archivedBoards;
  const currentId = paramBoard || (list.some((b) => b.id === activeBoardId) ? activeBoardId : list[0]?.id) || null;

  useEffect(() => {
    (async () => {
      await Promise.resolve(); // yield so setState is not synchronous within the effect
      const b = list.find((x) => x.id === currentId);
      if (b) {
        setSelectedId(b.id);
        setName(b.name);
        setEmoji(b.emoji || "");
        setDescription(b.description || "");
      }
    })();
  }, [currentId]); // eslint-disable-line react-hooks/exhaustive-deps

  async function save() {
    if (!selectedId || saving) return;
    if (!name.trim()) {
      setToast({ message: "Name is required.", type: "error" });
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(`/api/projects/${selectedId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), emoji: emoji || null, description: description.trim() || null }),
      });
      const text = await res.text();
      const data = text ? JSON.parse(text) : {};
      if (res.ok) {
        setToast("Board settings saved");
        setActiveBoards((prev) =>
          prev.map((b) =>
            b.id === selectedId
              ? { ...b, name: name.trim(), emoji: emoji || null, description: description.trim() || null }
              : b
          )
        );
        window.dispatchEvent(new Event("boards:refresh"));
      } else {
        setToast({ message: data.error || "Failed to save.", type: "error" });
      }
    } catch {
      setToast({ message: "Something went wrong.", type: "error" });
    }
    setSaving(false);
  }

  async function duplicateBoard(id) {
    if (busy) return;
    setBusy(id);
    try {
      const res = await fetch(`/api/projects/${id}/duplicate`, { method: "POST" });
      const text = await res.text();
      const data = text ? JSON.parse(text) : {};
      if (res.ok) {
        setToast("Board duplicated");
        window.dispatchEvent(new Event("boards:refresh"));
        await loadBoards();
        if (data.board?.id) router.push(`/dashboard?b=${data.board.id}`);
      } else {
        setToast({ message: data.error || "Failed to duplicate.", type: "error" });
      }
    } catch {
      setToast({ message: "Something went wrong.", type: "error" });
    }
    setBusy(null);
  }

  async function setArchived(id, archived) {
    if (busy) return;
    setBusy(id);
    try {
      const res = await fetch(`/api/projects/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ archived }),
      });
      if (res.ok) {
        setToast(archived ? "Board archived" : "Board restored");
        window.dispatchEvent(new Event("boards:refresh"));
        if (archived && activeBoardId === id) selectBoard(null, true);
        await loadBoards();
      } else {
        const text = await res.text();
        const data = text ? JSON.parse(text) : {};
        setToast({ message: data.error || "Failed to update.", type: "error" });
      }
    } catch {
      setToast({ message: "Something went wrong.", type: "error" });
    }
    setBusy(null);
  }

  async function deleteBoard(id) {
    if (deleting) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/projects/${id}`, { method: "DELETE" });
      if (res.ok) {
        setDeleteConfirm(null);
        setToast("Board deleted");
        if (activeBoardId === id) selectBoard(null, true);
        window.dispatchEvent(new Event("boards:refresh"));
        await loadBoards();
      }
    } catch {}
    setDeleting(false);
  }

  return (
    <SettingsShell subtitle="Emoji, name, description, duplicate, archive and delete.">
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-brand border-t-transparent" />
        </div>
      ) : list.length === 0 ? (
        <p className="py-20 text-center text-[14px] text-muted">No boards to configure yet.</p>
      ) : (
        <>
          {/* Board picker */}
          <section className="rounded-2xl border border-line bg-card p-6">
            <label className="mb-1.5 block text-[12px] font-semibold uppercase tracking-wider text-muted">
              Board
            </label>
            <CustomDropdown
              value={selectedId || ""}
              onChange={(id) => {
                const b = list.find((x) => x.id === id);
                setSelectedId(id);
                if (b) {
                  setName(b.name);
                  setEmoji(b.emoji || "");
                  setDescription(b.description || "");
                }
                if (paramBoard !== id) {
                  const url = new URL(window.location.href);
                  url.searchParams.set("b", id);
                  window.history.replaceState(null, "", url);
                }
              }}
              placeholder="Select a board"
              options={[
                ...activeBoards.map((b) => ({
                  id: b.id,
                  label: `${b.emoji ? `${b.emoji} ` : ""}${b.name}`,
                })),
                ...archivedBoards.map((b) => ({
                  id: b.id,
                  label: `${b.emoji ? `${b.emoji} ` : ""}${b.name} (archived)`,
                  color: "#9CA3AF",
                })),
              ]}
            />
          </section>

          {/* General */}
          <section className="mt-6 rounded-2xl border border-line bg-card p-6">
            <h2 className="text-[15px] font-bold text-ink">General</h2>
            <p className="mt-0.5 text-[13px] text-muted">Name, emoji and description shown across Relay.</p>

            <div className="mt-5">
              <label className="mb-1.5 block text-[12px] font-semibold uppercase tracking-wider text-muted">
                Emoji
              </label>
              <div className="flex flex-wrap gap-1.5">
                <button
                  onClick={() => setEmoji("")}
                  className={`flex h-9 w-9 items-center justify-center rounded-lg border text-[12px] font-medium transition-colors ${
                    emoji === "" ? "border-ink bg-surface text-ink" : "border-line text-muted hover:border-strong"
                  }`}
                  title="No emoji"
                >
                  None
                </button>
                {EMOJIS.map((e) => (
                  <button
                    key={e}
                    onClick={() => setEmoji(e)}
                    className={`flex h-9 w-9 items-center justify-center rounded-lg border text-[17px] transition-all hover:scale-110 ${
                      emoji === e ? "border-ink bg-surface ring-1 ring-ink" : "border-line hover:border-strong"
                    }`}
                  >
                    {e}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-5">
              <label className="mb-1.5 block text-[12px] font-semibold uppercase tracking-wider text-muted">
                Board name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                disabled={!canManage || archivedBoards.some((b) => b.id === selectedId)}
                className="w-full rounded-lg border border-line bg-card px-3 py-2.5 text-[14px] text-ink focus:border-brand focus:outline-none disabled:opacity-50"
                placeholder="Board name"
              />
            </div>

            <div className="mt-5">
              <label className="mb-1.5 block text-[12px] font-semibold uppercase tracking-wider text-muted">
                Description
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                disabled={!canManage || archivedBoards.some((b) => b.id === selectedId)}
                rows={3}
                maxLength={500}
                className="w-full resize-none rounded-lg border border-line bg-card px-3 py-2.5 text-[14px] leading-6 text-ink placeholder:text-faint focus:border-brand focus:outline-none disabled:opacity-50"
                placeholder="What is this board about?"
              />
              <p className="mt-1 text-right text-[11px] text-muted">{description.length}/500</p>
            </div>

            {canManage && !archivedBoards.some((b) => b.id === selectedId) && (
              <div className="mt-4 flex justify-end">
                <button
                  onClick={save}
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2 text-[13px] font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
                >
                  {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                  Save changes
                </button>
              </div>
            )}
          </section>

          {/* Custom fields */}
          {selectedId && (
            <CustomFieldsManager
              boardId={selectedId}
              canEdit={canManage && !archivedBoards.some((b) => b.id === selectedId)}
            />
          )}

          {/* Actions */}
          {canManage && (
            <section className="mt-6 rounded-2xl border border-line bg-card p-6">
              <h2 className="text-[15px] font-bold text-ink">Board actions</h2>
              <p className="mt-0.5 text-[13px] text-muted">
                Duplicate this board, move it to the archive, or remove it for good.
              </p>

              <div className="mt-4 divide-y divide-line rounded-xl border border-line">
                <div className="flex items-center justify-between gap-4 p-4">
                  <div>
                    <p className="text-[13px] font-semibold text-ink">Duplicate board</p>
                    <p className="mt-0.5 text-[12px] text-muted">
                      Creates a copy with the same columns, labels and tasks.
                    </p>
                  </div>
                  <button
                    onClick={() => duplicateBoard(selectedId)}
                    disabled={!!busy || archivedBoards.some((b) => b.id === selectedId)}
                    className="inline-flex flex-shrink-0 items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-[12px] font-medium text-ink transition-colors hover:bg-surface disabled:opacity-50"
                  >
                    {busy === selectedId ? <Loader2 size={13} className="animate-spin" /> : <Copy size={13} />}
                    Duplicate
                  </button>
                </div>

                <div className="flex items-center justify-between gap-4 p-4">
                  <div>
                    <p className="text-[13px] font-semibold text-ink">
                      {archivedBoards.some((b) => b.id === selectedId) ? "Restore board" : "Archive board"}
                    </p>
                    <p className="mt-0.5 text-[12px] text-muted">
                      {archivedBoards.some((b) => b.id === selectedId)
                        ? "Bring this board back to your active projects."
                        : "Hide this board from active projects. Nothing is deleted."}
                    </p>
                  </div>
                  <button
                    onClick={() => setArchived(selectedId, !archivedBoards.some((b) => b.id === selectedId))}
                    disabled={!!busy}
                    className="inline-flex flex-shrink-0 items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-[12px] font-medium text-ink transition-colors hover:bg-surface disabled:opacity-50"
                  >
                    {busy === selectedId ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : archivedBoards.some((b) => b.id === selectedId) ? (
                      <ArchiveRestore size={13} />
                    ) : (
                      <Archive size={13} />
                    )}
                    {archivedBoards.some((b) => b.id === selectedId) ? "Restore" : "Archive"}
                  </button>
                </div>

                <div className="flex items-center justify-between gap-4 p-4">
                  <div>
                    <p className="text-[13px] font-semibold text-red-600">Delete board</p>
                    <p className="mt-0.5 text-[12px] text-muted">
                      Permanently delete this board and all of its tasks.
                    </p>
                  </div>
                  <button
                    onClick={() => setDeleteConfirm(selectedId)}
                    disabled={!!busy}
                    className="inline-flex flex-shrink-0 items-center gap-1.5 rounded-lg border border-red-200 px-3 py-1.5 text-[12px] font-medium text-red-600 transition-colors hover:bg-red-50 disabled:opacity-50"
                  >
                    <Trash2 size={13} />
                    Delete
                  </button>
                </div>
              </div>
            </section>
          )}

          {/* Archived boards */}
          {archivedBoards.length > 0 && (
            <section className="mt-6 rounded-2xl border border-line bg-card p-6">
              <h2 className="text-[15px] font-bold text-ink">Archived boards</h2>
              <p className="mt-0.5 text-[13px] text-muted">Restore a board to bring it back to your projects.</p>
              <div className="mt-4 divide-y divide-line rounded-xl border border-line">
                {archivedBoards.map((b) => (
                  <div key={b.id} className="flex items-center justify-between gap-4 p-3.5">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="text-[16px]">{b.emoji || "📋"}</span>
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-semibold text-ink">{b.name}</p>
                        <p className="text-[11px] text-muted">
                          Archived {new Date(b.updatedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                        </p>
                      </div>
                    </div>
                    {canManage && (
                      <button
                        onClick={() => setArchived(b.id, false)}
                        disabled={!!busy}
                        className="inline-flex flex-shrink-0 items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-[12px] font-medium text-ink transition-colors hover:bg-surface disabled:opacity-50"
                      >
                        {busy === b.id ? <Loader2 size={13} className="animate-spin" /> : <ArchiveRestore size={13} />}
                        Restore
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}

      {/* Delete confirm */}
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
              <h2 className="text-[18px] font-bold text-ink">Delete board?</h2>
              <p className="mt-2 text-[14px] text-muted">
                This will permanently delete &quot;{list.find((b) => b.id === deleteConfirm)?.name}&quot; and all of its tasks. This cannot be undone.
              </p>
              <div className="mt-6 flex gap-3">
                <button
                  onClick={() => setDeleteConfirm(null)}
                  disabled={deleting}
                  className="flex-1 rounded-lg border border-line py-2.5 text-[14px] font-medium text-ink hover:bg-surface disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  onClick={() => deleteBoard(deleteConfirm)}
                  disabled={deleting}
                  className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-red-500 py-2.5 text-[14px] font-semibold text-white hover:bg-red-600 disabled:opacity-50"
                >
                  {deleting ? (<><Loader2 size={15} className="animate-spin" /> Deleting...</>) : "Delete"}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <ToastContainer toast={toast} onDone={() => setToast(null)} />
    </SettingsShell>
  );
}

export default function BoardSettingsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center py-20">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-brand border-t-transparent" />
        </div>
      }
    >
      <BoardSettingsInner />
    </Suspense>
  );
}
