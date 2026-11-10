"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Search, Keyboard, Sparkles, Globe, Compass, LayoutGrid, FileText, StickyNote } from "lucide-react";
import { SHORTCUT_CATEGORIES } from "@/lib/shortcuts";

const CATEGORY_ICONS = {
  global: Globe,
  navigation: Compass,
  board: LayoutGrid,
  task_modal: FileText,
  notes: StickyNote,
};

export default function ShortcutsModal({ open, onClose }) {
  const [filter, setFilter] = useState("");
  const isMac = typeof window !== "undefined" && /Mac|iPod|iPhone|iPad/.test(navigator.platform);

  if (!open) return null;

  const query = filter.trim().toLowerCase();

  const filteredCategories = SHORTCUT_CATEGORIES.map((cat) => {
    const matchingShortcuts = cat.shortcuts.filter((s) => {
      if (!query) return true;
      return (
        s.label.toLowerCase().includes(query) ||
        s.context.toLowerCase().includes(query) ||
        s.keys.join(" ").toLowerCase().includes(query)
      );
    });
    return { ...cat, shortcuts: matchingShortcuts };
  }).filter((cat) => cat.shortcuts.length > 0);

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.15 }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-3 sm:p-6"
        onClick={onClose}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 10 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="relative flex w-full max-w-[700px] max-h-[85vh] flex-col overflow-hidden rounded-2xl border border-line bg-card shadow-[0_24px_64px_-12px_rgba(0,0,0,0.3)]"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand/10 text-brand">
                <Keyboard size={18} />
              </span>
              <div>
                <h2 className="text-[16px] font-bold text-ink">Keyboard Shortcuts</h2>
                <p className="text-[12px] text-muted">Use keys to move faster and navigate Relay like a pro</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:bg-surface hover:text-ink"
            >
              <X size={16} />
            </button>
          </div>

          {/* Search Filter */}
          <div className="border-b border-line px-5 py-2.5 bg-surface/30">
            <div className="flex items-center gap-2">
              <Search size={14} className="text-muted" />
              <input
                type="text"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                placeholder="Filter shortcuts (e.g. priority, view, modal)..."
                className="w-full bg-transparent text-[13px] text-ink placeholder:text-muted focus:outline-none"
                autoFocus
              />
              {filter && (
                <button
                  onClick={() => setFilter("")}
                  className="text-[11px] font-semibold text-muted hover:text-ink"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          {/* Shortcuts Body */}
          <div className="flex-1 overflow-y-auto p-5 space-y-6">
            {filteredCategories.length === 0 ? (
              <div className="py-12 text-center text-[13px] text-muted">
                No shortcuts found matching &quot;{filter}&quot;
              </div>
            ) : (
              filteredCategories.map((cat) => {
                const Icon = CATEGORY_ICONS[cat.id] || Sparkles;
                return (
                  <div key={cat.id} className="space-y-2.5">
                    <div className="flex items-center gap-2 text-[12px] font-bold uppercase tracking-wider text-muted">
                      <Icon size={14} className="text-brand" />
                      <span>{cat.name}</span>
                    </div>

                    <div className="rounded-xl border border-line divide-y divide-line overflow-hidden bg-card">
                      {cat.shortcuts.map((sc, i) => {
                        const keyList = isMac && sc.macKeys ? sc.macKeys : sc.keys;
                        return (
                          <div
                            key={i}
                            className="flex items-center justify-between px-3.5 py-2.5 text-[13px] transition-colors hover:bg-surface/50"
                          >
                            <span className="font-medium text-ink pr-3">{sc.label}</span>

                            <div className="flex items-center gap-2 flex-shrink-0">
                              <span className="hidden sm:inline-block rounded-md bg-surface px-2 py-0.5 text-[10px] font-semibold text-muted">
                                {sc.context}
                              </span>

                              <div className="flex items-center gap-1">
                                {keyList.map((k, ki) => (
                                  <span key={ki} className="flex items-center gap-1">
                                    <kbd className="inline-flex min-w-[24px] items-center justify-center rounded-md border border-line bg-surface/80 px-2 py-1 font-mono text-[11px] font-bold text-ink shadow-[0_1px_1px_rgba(0,0,0,0.08)]">
                                      {k}
                                    </kbd>
                                    {ki < keyList.length - 1 && cat.id !== "navigation" && (
                                      <span className="text-[10px] text-muted font-bold">+</span>
                                    )}
                                    {ki < keyList.length - 1 && cat.id === "navigation" && (
                                      <span className="text-[10px] text-muted font-bold">then</span>
                                    )}
                                  </span>
                                ))}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Footer note */}
          <div className="border-t border-line bg-surface/40 px-5 py-3 text-[12px] text-muted flex items-center justify-between">
            <span>
              💡 Context-Aware: Shortcuts automatically show guidance toasts if pressed in the wrong view.
            </span>
            <button
              onClick={onClose}
              className="rounded-lg bg-surface border border-line px-3 py-1 text-[12px] font-semibold text-ink hover:bg-card"
            >
              Got it
            </button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}

