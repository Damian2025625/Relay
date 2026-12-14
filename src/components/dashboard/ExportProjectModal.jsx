"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Download,
  X,
  FileSpreadsheet,
  FileCode,
  Check,
  Loader2,
  FolderKanban,
  CheckSquare,
  Layers,
  Sparkles,
} from "lucide-react";
import { exportBoardToCSV, exportBoardToJSON, downloadBlob } from "@/lib/board-exporter";

export default function ExportProjectModal({ open, onClose, board, boardId }) {
  const [format, setFormat] = useState("csv"); // "csv" | "json"
  const [fileName, setFileName] = useState("");
  const [fullBoard, setFullBoard] = useState(board || null);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState(null);

  // Sync board data and default filename when modal opens
  useEffect(() => {
    if (!open) return;
    (async () => {
      await Promise.resolve(); // yield so setState is not synchronous within the effect
      setError(null);
      setFormat("csv");
      const name = board?.name || "board";
      const cleanName = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
      setFileName(`${cleanName}-export`);

      // If board is already provided with columns and tasks, use it directly
      if (board?.columns && board.columns.length > 0) {
        setFullBoard(board);
      } else if (boardId || board?.id) {
        // Fetch full board data
        const id = boardId || board.id;
        setLoading(true);
        fetch(`/api/boards/${id}`)
          .then((r) => (r.ok ? r.json() : null))
          .then((d) => {
            if (d?.board) setFullBoard(d.board);
          })
          .catch(() => setError("Failed to fetch full board data for export."))
          .finally(() => setLoading(false));
      }
    })();
  }, [open, board, boardId]);

  if (!open) return null;

  const totalTasks = (fullBoard?.columns || []).reduce(
    (acc, c) => acc + (c.tasks?.length || 0),
    0
  ) || fullBoard?._count?.tasks || 0;

  const totalColumns = fullBoard?.columns?.length || 0;

  function handleExport() {
    if (!fullBoard) return;
    setExporting(true);
    setError(null);

    try {
      const baseName = fileName.trim() || "relay-board-export";

      if (format === "csv") {
        const csvContent = exportBoardToCSV(fullBoard);
        downloadBlob(csvContent, `${baseName}.csv`, "text/csv;charset=utf-8;");
      } else {
        const jsonContent = exportBoardToJSON(fullBoard);
        downloadBlob(jsonContent, `${baseName}.json`, "application/json;charset=utf-8;");
      }

      setTimeout(() => {
        setExporting(false);
        onClose();
      }, 400);
    } catch (err) {
      setError(err.message || "Failed to generate export file.");
      setExporting(false);
    }
  }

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
          className="relative flex w-full max-w-[560px] flex-col overflow-hidden rounded-2xl border border-line bg-card shadow-[0_24px_64px_-12px_rgba(0,0,0,0.3)]"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand/10 text-brand">
                <Download size={18} />
              </span>
              <div>
                <h2 className="text-[16px] font-bold text-ink">Export Board</h2>
                <p className="text-[12px] text-muted">
                  Download &quot;{fullBoard?.name || "Project"}&quot; for Trello, Jira, or CSV
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:bg-surface hover:text-ink"
            >
              <X size={16} />
            </button>
          </div>

          {/* Content */}
          <div className="p-5 space-y-4">
            {loading ? (
              <div className="flex items-center justify-center py-8 text-muted gap-2 text-[13px]">
                <Loader2 size={16} className="animate-spin text-brand" />
                Preparing board data...
              </div>
            ) : (
              <>
                {/* Board stats badge */}
                <div className="flex items-center justify-between rounded-xl border border-line bg-surface/40 p-3">
                  <div className="flex items-center gap-2">
                    <FolderKanban size={16} className="text-brand" />
                    <span className="text-[13px] font-semibold text-ink">
                      {fullBoard?.name || "Project Board"}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-[12px] text-muted font-medium">
                    <span className="flex items-center gap-1">
                      <Layers size={13} /> {totalColumns} Columns
                    </span>
                    <span>•</span>
                    <span className="flex items-center gap-1">
                      <CheckSquare size={13} /> {totalTasks} Tasks
                    </span>
                  </div>
                </div>

                {/* Format Selection Cards */}
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-muted mb-2">
                    Choose Export Format
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {/* CSV Card */}
                    <button
                      type="button"
                      onClick={() => setFormat("csv")}
                      className={`flex flex-col rounded-xl border p-3.5 text-left transition-all ${
                        format === "csv"
                          ? "border-brand bg-brand/5 ring-2 ring-brand/20 shadow-sm"
                          : "border-line bg-card hover:bg-surface/50"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400">
                            <FileSpreadsheet size={16} />
                          </span>
                          <span className="text-[13px] font-bold text-ink">CSV / Spreadsheet</span>
                        </div>
                        {format === "csv" && <Check size={16} className="text-brand" />}
                      </div>
                      <p className="mt-2 text-[11px] leading-4 text-muted">
                        Best for <strong>Jira, Asana, Monday, ClickUp, Linear</strong>, and Excel.
                      </p>
                    </button>

                    {/* JSON Card */}
                    <button
                      type="button"
                      onClick={() => setFormat("json")}
                      className={`flex flex-col rounded-xl border p-3.5 text-left transition-all ${
                        format === "json"
                          ? "border-brand bg-brand/5 ring-2 ring-brand/20 shadow-sm"
                          : "border-line bg-card hover:bg-surface/50"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-brand dark:bg-blue-950/40 dark:text-blue-400">
                            <FileCode size={16} />
                          </span>
                          <span className="text-[13px] font-bold text-ink">Trello-Style JSON</span>
                        </div>
                        {format === "json" && <Check size={16} className="text-brand" />}
                      </div>
                      <p className="mt-2 text-[11px] leading-4 text-muted">
                        Best for <strong>Trello import</strong>, Relay backup, checklists, and labels.
                      </p>
                    </button>
                  </div>
                </div>

                {/* File Name Input */}
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-muted mb-1.5">
                    File Name
                  </label>
                  <div className="flex items-center rounded-lg border border-line bg-card px-3 py-2 text-[13px] focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/15">
                    <input
                      type="text"
                      value={fileName}
                      onChange={(e) => setFileName(e.target.value)}
                      placeholder="e.g. project-sprint-export"
                      className="flex-1 bg-transparent text-ink font-medium focus:outline-none"
                    />
                    <span className="rounded bg-surface px-1.5 py-0.5 text-[11px] font-mono text-muted">
                      .{format}
                    </span>
                  </div>
                </div>

                {/* Features info note */}
                <div className="rounded-xl border border-line bg-surface/30 p-3 text-[11px] text-muted flex items-start gap-2">
                  <Sparkles size={14} className="text-brand flex-shrink-0 mt-0.5" />
                  <span>
                    {format === "csv"
                      ? "Jira-ready: subtasks are linked via Parent Id & Issue Type 'Sub-task', and also embedded inside the Description checklist."
                      : "Trello-ready: includes lists, cards, checklists with check items, and label colors."}
                  </span>
                </div>

                {error && (
                  <p className="rounded-lg bg-red-50 p-2.5 text-[12px] font-medium text-red-600 dark:bg-red-950/40 dark:text-red-400">
                    {error}
                  </p>
                )}
              </>
            )}
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-2 border-t border-line bg-surface/40 px-5 py-3">
            <button
              type="button"
              onClick={onClose}
              disabled={exporting}
              className="rounded-lg border border-line bg-card px-3.5 py-2 text-[13px] font-medium text-ink hover:bg-surface disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleExport}
              disabled={loading || exporting || !fullBoard}
              className="inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2 text-[13px] font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
            >
              {exporting ? (
                <>
                  <Loader2 size={14} className="animate-spin" />
                  Exporting...
                </>
              ) : (
                <>
                  <Download size={14} />
                  Download .{format.toUpperCase()}
                </>
              )}
            </button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}

