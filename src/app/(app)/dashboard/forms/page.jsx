"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ClipboardList, Plus, Loader2, Copy, Check, ExternalLink, Pencil, Trash2, MoreHorizontal,
} from "lucide-react";
import { useDashboard } from "../context";
import FormEditorModal from "@/components/dashboard/FormEditorModal";
import { subscribeChannel } from "@/lib/realtime-client";

export default function FormsPage() {
  const { boards = [], activeWorkspace, activeBoardId } = useDashboard() || {};
  const [forms, setForms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingForm, setEditingForm] = useState(null);
  const [copiedId, setCopiedId] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [menuId, setMenuId] = useState(null);
  const menuRef = useRef(null);

  const role = activeWorkspace?.role || "";
  const canManage = role === "owner" || role === "admin";

  const load = useCallback(async () => {
    if (boards.length === 0) {
      setForms([]);
      setLoading(false);
      return;
    }
    try {
      const results = await Promise.all(
        boards.map((b) =>
          fetch(`/api/boards/${b.id}/forms`)
            .then((r) => (r.ok ? r.json() : null))
            .then((d) =>
              (d?.forms || []).map((f) => ({
                ...f,
                board: d.board || { id: b.id, name: b.name, emoji: b.emoji },
              }))
            )
            .catch(() => [])
        )
      );
      setForms(results.flat());
    } catch {}
    setLoading(false);
  }, [boards]);

  useEffect(() => {
    (async () => {
      await Promise.resolve(); // yield so setState is not synchronous within the effect
      load();
    })();
  }, [load]);

  // Realtime: new submissions (formSlug) + form changes from teammates (formsChanged)
  useEffect(() => {
    if (boards.length === 0) return;
    const unsubs = boards.map((b) =>
      subscribeChannel(`private-board-${b.id}`, "board:changed", (data) => {
        if (data?.formSlug || data?.formsChanged) load();
      })
    );
    return () => unsubs.forEach((u) => u());
  }, [boards, load]);

  useEffect(() => {
    function onClick(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuId(null);
    }
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  function linkFor(f) {
    return `${window.location.origin}/forms/${f.slug}`;
  }

  function copyLink(f) {
    navigator.clipboard?.writeText(linkFor(f)).then(() => {
      setCopiedId(f.id);
      setTimeout(() => setCopiedId(null), 1600);
    });
  }

  async function removeForm(f) {
    try {
      const res = await fetch(`/api/forms/${f.id}`, { method: "DELETE" });
      if (res.ok) {
        setForms((prev) => prev.filter((x) => x.id !== f.id));
      }
    } catch {}
    setConfirmDelete(null);
    setMenuId(null);
  }

  function openNew() {
    setEditingForm(null);
    setEditorOpen(true);
  }

  function openEdit(f) {
    setEditingForm(f);
    setEditorOpen(true);
    setMenuId(null);
  }

  const activeBoard = boards.find((b) => b.id === activeBoardId) || boards[0] || null;

  return (
    <div className="mx-auto max-w-[1100px] px-4 py-6 sm:px-6 sm:py-8">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand/10 text-brand">
            <ClipboardList size={22} />
          </span>
          <div>
            <h1 className="text-[22px] font-semibold text-ink">Forms</h1>
            <p className="mt-0.5 text-[13px] text-muted">
              Collect bug reports, requests, and feedback every submission becomes a task.
            </p>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="mt-16 flex items-center justify-center gap-2 text-[13px] text-muted">
          <Loader2 size={16} className="animate-spin" />
          Loading forms...
        </div>
      ) : forms.length === 0 && !canManage ? (
        <div className="mt-16 flex flex-col items-center rounded-xl border border-dashed border-line py-16 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-surface text-muted">
            <ClipboardList size={24} />
          </span>
          <p className="mt-4 text-[15px] font-semibold text-ink">No forms yet</p>
          <p className="mt-1 max-w-[380px] text-[13px] text-muted">
            Forms created by workspace admins will show up here.
          </p>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {forms.map((f) => (
            <div
              key={f.id}
              className="group relative rounded-xl border border-line bg-card p-4 transition-shadow hover:shadow-md"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-[14px] font-semibold text-ink">{f.name}</p>
                  <p className="mt-0.5 truncate text-[12px] text-muted">
                    {f.board?.emoji ? `${f.board.emoji} ` : ""}
                    {f.board?.name}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    f.active ? "bg-green-50 text-green-700" : "bg-surface text-muted"
                  }`}
                >
                  {f.active ? "Active" : "Paused"}
                </span>
              </div>

              <p className="mt-3 text-[12px] text-muted">
                <span className="font-semibold text-ink">{f._count?.submissions ?? 0}</span>{" "}
                submission{(f._count?.submissions || 0) === 1 ? "" : "s"} ·{" "}
                {(f.questions || []).length} question{(f.questions || []).length === 1 ? "" : "s"}
              </p>

              <div className="mt-3 flex items-center gap-2">
                <button
                  onClick={() => copyLink(f)}
                  title="Copy public link"
                  className="flex h-8 flex-1 min-w-0 items-center gap-1.5 rounded-lg border border-line px-2.5 text-[12px] font-medium text-muted transition-colors hover:bg-surface hover:text-ink"
                >
                  {copiedId === f.id ? <Check size={13} className="shrink-0 text-green-600" /> : <Copy size={13} className="shrink-0" />}
                  <span className="truncate">{copiedId === f.id ? "Copied!" : "Copy link"}</span>
                </button>
                <a
                  href={`/forms/${f.slug}`}
                  target="_blank"
                  rel="noreferrer"
                  title="Open form"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line text-muted transition-colors hover:bg-surface hover:text-ink"
                >
                  <ExternalLink size={13} />
                </a>
                {canManage && (
                  <div className="relative shrink-0" ref={menuId === f.id ? menuRef : null}>
                    <button
                      onClick={() => setMenuId(menuId === f.id ? null : f.id)}
                      title="More"
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-line text-muted transition-colors hover:bg-surface hover:text-ink"
                    >
                      <MoreHorizontal size={14} />
                    </button>
                    {menuId === f.id && (
                      <div className="absolute right-0 top-full z-20 mt-1 w-36 rounded-lg border border-line bg-card py-1 shadow-lg">
                        <button
                          onClick={() => openEdit(f)}
                          className="flex w-full items-center gap-2 px-3 py-2 text-left text-[12px] text-ink transition-colors hover:bg-surface"
                        >
                          <Pencil size={13} />
                          Edit
                        </button>
                        <button
                          onClick={() => { setConfirmDelete(f); setMenuId(null); }}
                          className="flex w-full items-center gap-2 px-3 py-2 text-left text-[12px] text-red-600 transition-colors hover:bg-red-50"
                        >
                          <Trash2 size={13} />
                          Delete
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}

          {/* Add form card */}
          {canManage && boards.length > 0 && (
            <button
              onClick={openNew}
              className="group flex min-h-[120px] flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#d1d5db] text-muted transition-colors hover:border-brand/40 hover:bg-brand/5 hover:text-brand"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-surface transition-colors group-hover:bg-brand/10">
                <Plus size={16} strokeWidth={2} />
              </span>
              <span className="text-[12px] font-medium">New Form</span>
            </button>
          )}
        </div>
      )}

      {/* Delete confirm */}
      {confirmDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => setConfirmDelete(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[400px] rounded-xl border border-line bg-card p-5 shadow-xl"
          >
            <p className="text-[15px] font-semibold text-ink">Delete “{confirmDelete.name}”?</p>
            <p className="mt-1.5 text-[13px] text-muted">
              The public link stops working immediately. Tasks already created from submissions are kept.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                onClick={() => setConfirmDelete(null)}
                className="rounded-lg border border-line px-4 py-2 text-[13px] font-medium text-ink transition-colors hover:bg-surface"
              >
                Cancel
              </button>
              <button
                onClick={() => removeForm(confirmDelete)}
                className="rounded-lg bg-red-600 px-4 py-2 text-[13px] font-semibold text-white transition-colors hover:bg-red-700"
              >
                Delete form
              </button>
            </div>
          </div>
        </div>
      )}

      <FormEditorModal
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        onSaved={() => load()}
        boards={boards}
        board={activeBoard}
        form={editingForm}
      />
    </div>
  );
}
