"use client";

import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Plus, Trash2 } from "lucide-react";
import { LABEL_COLORS } from "@/lib/label-defaults";

function ColorPopover({ current, onPick, onClose }) {
  const ref = useRef(null);

  useEffect(() => {
    function onDown(e) {
      if (ref.current && !ref.current.contains(e.target)) onClose();
    }
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [onClose]);

  return (
    <div
      ref={ref}
      className="absolute left-0 top-full z-20 mt-1 grid w-[132px] grid-cols-4 gap-1.5 rounded-lg border border-line bg-card p-2 shadow-lg"
    >
      {LABEL_COLORS.map((c) => (
        <button
          key={c}
          onClick={() => { onPick(c); onClose(); }}
          className={`h-6 w-6 rounded-full transition-transform hover:scale-110 ${
            current === c ? "ring-2 ring-offset-2 ring-ink" : ""
          }`}
          style={{ backgroundColor: c }}
          title={c}
        />
      ))}
    </div>
  );
}

export default function LabelManagerModal({ open, boardId, labels, onClose, onUpdated }) {
  const [draftName, setDraftName] = useState("");
  const [draftColor, setDraftColor] = useState(LABEL_COLORS[0]);
  const [draftOpen, setDraftOpen] = useState(false);
  const [editing, setEditing] = useState(null); // { id, name } when renaming
  const [colorFor, setColorFor] = useState(null); // label id whose palette is open
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await Promise.resolve(); // yield so setState is not synchronous within the effect
      if (cancelled) return;
      if (open) {
        setDraftName("");
        setDraftColor(LABEL_COLORS[0]);
        setDraftOpen(false);
        setEditing(null);
        setColorFor(null);
        setBusy(false);
      }
    })();
    return () => { cancelled = true; };
  }, [open]);

  async function createLabel() {
    const name = draftName.trim();
    if (!name || busy) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/boards/${boardId}/labels`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, color: draftColor }),
      });
      if (res.ok) {
        setDraftName("");
        onUpdated?.();
      }
    } catch {}
    setBusy(false);
  }

  async function updateLabel(id, data) {
    try {
      const res = await fetch(`/api/labels/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (res.ok) onUpdated?.();
    } catch {}
  }

  async function deleteLabel(id) {
    try {
      const res = await fetch(`/api/labels/${id}`, { method: "DELETE" });
      if (res.ok) onUpdated?.();
    } catch {}
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 sm:p-6 overflow-y-auto"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="relative flex w-full max-w-[440px] max-h-[calc(100dvh-2rem)] sm:max-h-[calc(100dvh-3rem)] flex-col rounded-2xl border border-line bg-card shadow-[0_24px_48px_-12px_rgba(0,0,0,0.18)] my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative flex-shrink-0 rounded-t-2xl border-b border-line px-6 pt-6 pb-4">
              <button
                onClick={onClose}
                className="absolute right-4 top-4 flex h-7 w-7 items-center justify-center rounded-md text-muted transition-colors hover:bg-surface hover:text-ink"
              >
                <X size={16} />
              </button>
              <h2 className="text-[17px] font-bold tracking-[-0.01em] text-ink">Labels</h2>
              <p className="mt-1 text-[13px] text-muted">
                Rename, recolor, or remove labels. Anyone who can edit a task can apply them.
              </p>
            </div>

            <div className="max-h-[360px] overflow-y-auto px-6 py-4">
              <div className="flex flex-col gap-1">
                {labels.map((label) => (
                  <div
                    key={label.id}
                    className="group flex items-center gap-2.5 rounded-lg px-2 py-1.5 transition-colors hover:bg-surface"
                  >
                    <div className="relative">
                      <button
                        onClick={() => setColorFor(colorFor === label.id ? null : label.id)}
                        className="h-4 w-4 flex-shrink-0 rounded-full transition-transform hover:scale-110"
                        style={{ backgroundColor: label.color }}
                        title="Change color"
                      />
                      {colorFor === label.id && (
                        <ColorPopover
                          current={label.color}
                          onPick={(c) => updateLabel(label.id, { color: c })}
                          onClose={() => setColorFor(null)}
                        />
                      )}
                    </div>

                    {editing?.id === label.id ? (
                      <input
                        autoFocus
                        type="text"
                        value={editing.name}
                        onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                        onBlur={() => {
                          const name = editing.name.trim();
                          if (name && name !== label.name) updateLabel(label.id, { name });
                          setEditing(null);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") e.currentTarget.blur();
                          if (e.key === "Escape") setEditing(null);
                        }}
                        className="flex-1 rounded-md border border-brand bg-card px-2 py-1 text-[13px] text-ink focus:outline-none"
                      />
                    ) : (
                      <button
                        onClick={() => setEditing({ id: label.id, name: label.name })}
                        className="flex-1 text-left text-[13px] text-ink"
                        title="Rename"
                      >
                        {label.name}
                      </button>
                    )}

                    <button
                      onClick={() => deleteLabel(label.id)}
                      className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-md text-muted opacity-0 transition-opacity hover:bg-red-50 hover:text-red-500 group-hover:opacity-100"
                      title="Delete label"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex-shrink-0 rounded-b-2xl border-t border-line px-6 py-4">
              <div className="flex items-center gap-2">
                <div className="relative">
                  <button
                    onClick={() => setDraftOpen(!draftOpen)}
                    className="h-4 w-4 flex-shrink-0 rounded-full"
                    style={{ backgroundColor: draftColor }}
                    title="Pick a color"
                  />
                  {draftOpen && (
                    <ColorPopover
                      current={draftColor}
                      onPick={setDraftColor}
                      onClose={() => setDraftOpen(false)}
                    />
                  )}
                </div>
                <input
                  type="text"
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") createLabel(); }}
                  placeholder="New label name..."
                  className="flex-1 rounded-lg border border-input bg-card px-3 py-2 text-[13px] text-ink placeholder:text-faint focus:border-brand focus:outline-none"
                />
                <button
                  onClick={createLabel}
                  disabled={!draftName.trim() || busy}
                  className="flex h-[34px] items-center gap-1.5 rounded-lg bg-brand px-3 text-[13px] font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-40"
                >
                  <Plus size={14} strokeWidth={2.5} />
                  Add
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
