"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  UploadCloud,
  FileText,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  ArrowLeft,
  X,
  Loader2,
  Sparkles,
  Layers,
  CheckSquare,
  Tag,
  Kanban,
  Calendar,
  Clock,
  Eye,
  SlidersHorizontal,
  ChevronRight,
} from "lucide-react";
import { CardDescriptionPreview } from "./Markdown";
import { detectAndParseBoard } from "@/lib/board-importer";

const SUPPORTED_SOURCES = [
  { name: "Trello", ext: "JSON", desc: "Cards, lists, checklists, labels" },
  { name: "Jira", ext: "CSV", desc: "Issues, statuses, story points" },
  { name: "Asana", ext: "CSV", desc: "Tasks, sections, due dates" },
  { name: "Monday", ext: "CSV", desc: "Items, groups, status columns" },
  { name: "ClickUp", ext: "CSV", desc: "Tasks, statuses, tags" },
  { name: "Linear", ext: "CSV", desc: "Issues, cycles, estimates" },
  { name: "Notion", ext: "CSV", desc: "Database rows & properties" },
  { name: "Excel / CSV", ext: "CSV", desc: "Any spreadsheet with title" },
];

const PLATFORM_NAMES = {
  trello: "Trello Board",
  jira: "Jira Software",
  asana: "Asana Project",
  monday: "Monday.com",
  clickup: "ClickUp Space",
  linear: "Linear Team",
  notion: "Notion Database",
  csv: "CSV Spreadsheet",
};

export default function ImportProjectModal({ open, onClose, workspaceId, onImportSuccess }) {
  const router = useRouter();
  const fileInputRef = useRef(null);

  const [step, setStep] = useState("upload"); // "upload" | "preview"
  const [previewTab, setPreviewTab] = useState("board"); // "board" | "mapping"
  const [fileName, setFileName] = useState("");
  const [parsedData, setParsedData] = useState(null);
  const [boardName, setBoardName] = useState("");
  const [columns, setColumns] = useState([]);
  const [dragOver, setDragOver] = useState(false);
  const [parsingError, setParsingError] = useState("");
  const [importing, setImporting] = useState(false);

  function resetState() {
    setStep("upload");
    setPreviewTab("board");
    setFileName("");
    setParsedData(null);
    setBoardName("");
    setColumns([]);
    setParsingError("");
    setImporting(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function handleClose() {
    if (importing) return;
    resetState();
    onClose();
  }

  function processFile(file) {
    if (!file) return;
    setParsingError("");
    setFileName(file.name);

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const text = e.target.result;
        const parsed = detectAndParseBoard(text, file.name);

        if (!parsed.tasks || parsed.tasks.length === 0) {
          throw new Error("No tasks were found in this file. Please verify the file has content.");
        }

        const colsWithOriginal = (parsed.columns || []).map((c) => ({
          ...c,
          originalName: c.name,
        }));
        setParsedData(parsed);
        setBoardName(parsed.boardName || file.name.replace(/\.[^/.]+$/, ""));
        setColumns(colsWithOriginal);
        setStep("preview");
        setPreviewTab("board");
      } catch (err) {
        setParsingError(err.message || "Failed to parse file. Please verify it is a valid export.");
      }
    };
    reader.onerror = () => {
      setParsingError("Error reading file.");
    };
    reader.readAsText(file);
  }

  function handleDrop(e) {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) processFile(file);
  }

  async function loadSample(sampleFileName) {
    try {
      setParsingError("");
      const res = await fetch(`/samples/${sampleFileName}`);
      if (!res.ok) throw new Error("Could not load sample file.");
      const text = await res.text();
      const parsed = detectAndParseBoard(text, sampleFileName);
      const colsWithOriginal = (parsed.columns || []).map((c) => ({
        ...c,
        originalName: c.name,
      }));
      setFileName(sampleFileName);
      setParsedData(parsed);
      setBoardName(parsed.boardName || sampleFileName.replace(/\.[^/.]+$/, ""));
      setColumns(colsWithOriginal);
      setStep("preview");
      setPreviewTab("board");
    } catch (err) {
      setParsingError(err.message || "Failed to load sample board.");
    }
  }

  function updateColumnName(index, newName) {
    setColumns((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], name: newName };
      return copy;
    });
  }

  async function handleImport() {
    if (!parsedData || importing || !workspaceId) return;
    setImporting(true);
    setParsingError("");

    try {
      // Map tasks to renamed columns if any
      const updatedTasks = (parsedData.tasks || []).map((task) => {
        const matchedCol = columns.find(
          (c) =>
            (c.originalName || c.name).toLowerCase().trim() ===
            (task.columnName || "").toLowerCase().trim()
        );
        return matchedCol ? { ...task, columnName: matchedCol.name } : task;
      });

      const payload = {
        workspaceId,
        boardName: boardName.trim() || parsedData.boardName,
        parsedBoard: {
          ...parsedData,
          boardName: boardName.trim() || parsedData.boardName,
          columns,
          tasks: updatedTasks,
        },
      };

      const res = await fetch("/api/projects/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to import project.");
      }

      window.dispatchEvent(new Event("boards:refresh"));
      if (onImportSuccess) {
        onImportSuccess(data.board);
      }
      handleClose();
      router.push(`/dashboard?b=${data.board.id}`);
    } catch (err) {
      setParsingError(err.message || "An error occurred while importing.");
      setImporting(false);
    }
  }

  // Smart metrics calculations
  const totalTasks = parsedData?.tasks?.length || 0;
  const totalSubtasks = (parsedData?.tasks || []).reduce(
    (acc, t) => acc + (t.subtasks?.length || 0),
    0
  );
  const tasksWithDueDates = (parsedData?.tasks || []).filter((t) => t.dueDate).length;
  const tasksWithPriority = (parsedData?.tasks || []).filter(
    (t) => t.priority && t.priority !== "none"
  ).length;
  const tasksWithEstimates = (parsedData?.tasks || []).filter(
    (t) => t.estimate !== null && t.estimate !== undefined
  ).length;
  const tasksWithDescriptions = (parsedData?.tasks || []).filter(
    (t) => t.description && t.description.trim()
  ).length;
  const totalLabels = parsedData?.labels?.length || 0;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-3 sm:p-6 overflow-y-auto"
          onClick={handleClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="relative flex w-full max-w-[760px] max-h-[calc(100dvh-2rem)] sm:max-h-[calc(100dvh-3rem)] flex-col rounded-2xl border border-line bg-card shadow-[0_24px_48px_-12px_rgba(0,0,0,0.22)] my-auto overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="relative z-20 flex-shrink-0 border-b border-line bg-gradient-to-b from-[#F8FAFF] to-white dark:from-[#0c0c0c] dark:to-card px-6 pt-5 pb-4">
              <button
                onClick={handleClose}
                disabled={importing}
                className="absolute right-4 top-4 flex h-7 w-7 items-center justify-center rounded-md text-muted transition-colors hover:bg-surface hover:text-ink disabled:opacity-40"
              >
                <X size={16} />
              </button>
              <div className="flex items-center gap-3.5">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand to-blue-600 text-white shadow-[0_4px_12px_rgba(37,99,235,0.25)]">
                  <UploadCloud size={22} />
                </span>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-[18px] font-bold tracking-[-0.01em] text-ink">
                      Import Board
                    </h2>
                    {parsedData?.platform && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-brand/10 px-2.5 py-0.5 text-[11px] font-semibold text-brand">
                        <Sparkles size={11} />
                        {PLATFORM_NAMES[parsedData.platform] || "Universal Board"}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-[13px] text-muted">
                    {step === "upload"
                      ? "Transfer existing boards, tasks, checklists, and tags directly into Relay."
                      : "Smart preview: review your parsed columns, cards, and field mappings before importing."}
                  </p>
                </div>
              </div>
            </div>

            {/* Error banner */}
            {parsingError && (
              <div className="mx-6 mt-4 flex items-center gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3 text-[13px] text-red-700 dark:border-red-900/40 dark:bg-red-950/30 dark:text-red-300">
                <AlertCircle size={16} className="shrink-0" />
                <span className="flex-1">{parsingError}</span>
              </div>
            )}

            {/* Body */}
            <div className="relative z-10 flex-1 overflow-y-auto px-6 py-4">
              {step === "upload" ? (
                <div className="space-y-4">
                  {/* Dropzone */}
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOver(true);
                    }}
                    onDragLeave={() => setDragOver(false)}
                    onDrop={handleDrop}
                    onClick={() => fileInputRef.current?.click()}
                    className={`group relative flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-8 text-center transition-all ${
                      dragOver
                        ? "border-brand bg-brand/5 scale-[0.99]"
                        : "border-line bg-surface/40 hover:border-brand/40 hover:bg-surface"
                    }`}
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".json,.csv,text/csv,application/json"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) processFile(file);
                      }}
                      className="hidden"
                    />
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-brand/10 text-brand group-hover:scale-110 transition-transform">
                      <FileText size={24} />
                    </div>
                    <p className="mt-3 text-[14px] font-semibold text-ink">
                      Click to choose a file or drag and drop
                    </p>
                    <p className="mt-1 text-[12px] text-muted">
                      Supports Trello <span className="font-mono font-medium">.json</span> or Jira, Asana, Monday, ClickUp, Notion, Linear <span className="font-mono font-medium">.csv</span>
                    </p>
                  </div>

                  {/* Try a Sample Board Bar */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-dashed border-line bg-surface/50 p-2.5 px-3">
                    <div className="flex items-center gap-2 text-[12px] text-muted">
                      <Sparkles size={14} className="text-brand shrink-0" />
                      <span>Want to test right now? Click to load a sample:</span>
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <button
                        type="button"
                        onClick={() => loadSample("trello-board-export.json")}
                        className="rounded-lg border border-line bg-card px-2.5 py-1 text-[11px] font-semibold text-ink shadow-sm transition-all hover:border-brand/40 hover:text-brand"
                      >
                        Trello (JSON)
                      </button>
                      <button
                        type="button"
                        onClick={() => loadSample("jira-issues-export.csv")}
                        className="rounded-lg border border-line bg-card px-2.5 py-1 text-[11px] font-semibold text-ink shadow-sm transition-all hover:border-brand/40 hover:text-brand"
                      >
                        Jira (CSV)
                      </button>
                      <button
                        type="button"
                        onClick={() => loadSample("asana-tasks-export.csv")}
                        className="rounded-lg border border-line bg-card px-2.5 py-1 text-[11px] font-semibold text-ink shadow-sm transition-all hover:border-brand/40 hover:text-brand"
                      >
                        Asana (CSV)
                      </button>
                    </div>
                  </div>

                  {/* Platform Quick Badges */}
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted mb-2">
                      Supported Platforms & Formats
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {SUPPORTED_SOURCES.map((source) => (
                        <div
                          key={source.name}
                          className="flex flex-col rounded-lg border border-line bg-surface/50 p-2 text-left"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-[12px] font-bold text-ink">
                              {source.name}
                            </span>
                            <span className="rounded bg-brand/10 px-1 py-0.5 text-[10px] font-semibold text-brand">
                              {source.ext}
                            </span>
                          </div>
                          <span className="mt-0.5 text-[11px] text-muted truncate">
                            {source.desc}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Export How-to Hints */}
                  <div className="rounded-xl border border-line bg-surface/30 p-3">
                    <p className="text-[12px] font-semibold text-ink flex items-center gap-1.5">
                      <Sparkles size={14} className="text-brand" /> Quick Export Guide:
                    </p>
                    <ul className="mt-1.5 space-y-1 text-[11px] text-muted list-disc list-inside">
                      <li>
                        <strong className="text-ink">Trello:</strong> Board Menu → More → Print and Export → Export as JSON.
                      </li>
                      <li>
                        <strong className="text-ink">Jira:</strong> Filters / Issues → Export → Export Excel CSV (all fields).
                      </li>
                      <li>
                        <strong className="text-ink">Asana:</strong> Project header drop-down → Export / Print → CSV.
                      </li>
                      <li>
                        <strong className="text-ink">Monday / ClickUp / Linear:</strong> Board options → Export to CSV.
                      </li>
                    </ul>
                  </div>
                </div>
              ) : (
                /* Step 2: Smart Preview & Configuration */
                <div className="space-y-4">
                  {/* Board name input & Smart source pill */}
                  <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                    <div className="flex-1">
                      <label className="block text-[11px] font-semibold uppercase tracking-wide text-muted">
                        Project / Board Name
                      </label>
                      <input
                        type="text"
                        value={boardName}
                        onChange={(e) => setBoardName(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-input bg-card px-3.5 py-2 text-[14px] text-ink font-semibold focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/10"
                        placeholder="e.g. My Imported Project"
                      />
                    </div>
                    <div className="flex-shrink-0 self-end">
                      <span className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-2 text-[12px] font-medium text-ink">
                        <FileText size={14} className="text-brand" />
                        <span className="max-w-[180px] truncate">{fileName}</span>
                      </span>
                    </div>
                  </div>

                  {/* Summary Metric Counters */}
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                    <div className="rounded-xl border border-line bg-surface/50 p-2.5 text-center">
                      <div className="flex items-center justify-center gap-1 text-[11px] font-medium text-muted">
                        <CheckSquare size={13} /> Tasks
                      </div>
                      <p className="mt-0.5 text-[18px] font-bold text-ink">{totalTasks}</p>
                    </div>
                    <div className="rounded-xl border border-line bg-surface/50 p-2.5 text-center">
                      <div className="flex items-center justify-center gap-1 text-[11px] font-medium text-muted">
                        <Layers size={13} /> Columns
                      </div>
                      <p className="mt-0.5 text-[18px] font-bold text-ink">{columns.length}</p>
                    </div>
                    <div className="rounded-xl border border-line bg-surface/50 p-2.5 text-center">
                      <div className="flex items-center justify-center gap-1 text-[11px] font-medium text-muted">
                        <FileText size={13} /> Descriptions
                      </div>
                      <p className="mt-0.5 text-[18px] font-bold text-ink">{tasksWithDescriptions}</p>
                    </div>
                    <div className="rounded-xl border border-line bg-surface/50 p-2.5 text-center">
                      <div className="flex items-center justify-center gap-1 text-[11px] font-medium text-muted">
                        <Kanban size={13} /> Subtasks
                      </div>
                      <p className="mt-0.5 text-[18px] font-bold text-ink">{totalSubtasks}</p>
                    </div>
                    <div className="rounded-xl border border-line bg-surface/50 p-2.5 text-center">
                      <div className="flex items-center justify-center gap-1 text-[11px] font-medium text-muted">
                        <Tag size={13} /> Tags
                      </div>
                      <p className="mt-0.5 text-[18px] font-bold text-ink">{totalLabels}</p>
                    </div>
                  </div>

                  {/* Smart Preview Tabs */}
                  <div className="flex items-center justify-between border-b border-line pb-2">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setPreviewTab("board")}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12px] font-medium transition-colors ${
                          previewTab === "board"
                            ? "bg-brand text-white shadow-sm"
                            : "text-muted hover:bg-surface hover:text-ink"
                        }`}
                      >
                        <Eye size={13} />
                        Visual Board Preview
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewTab("mapping")}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12px] font-medium transition-colors ${
                          previewTab === "mapping"
                            ? "bg-brand text-white shadow-sm"
                            : "text-muted hover:bg-surface hover:text-ink"
                        }`}
                      >
                        <SlidersHorizontal size={13} />
                        Smart Field Mapping ({columns.length} columns)
                      </button>
                    </div>
                    <span className="text-[11px] text-muted hidden sm:inline">
                      {previewTab === "board" ? "Interactive Kanban simulation" : "Customize column names"}
                    </span>
                  </div>

                  {/* TAB 1: Visual Board Preview (Mini Kanban) */}
                  {previewTab === "board" && (
                    <div className="overflow-x-auto pb-2">
                      <div className="flex gap-3 min-w-full">
                        {columns.map((col, cIdx) => {
                          const colTasks = (parsedData.tasks || []).filter(
                            (t) =>
                              (t.columnName || "").toLowerCase().trim() ===
                              (col.originalName || col.name).toLowerCase().trim()
                          );
                          return (
                            <div
                              key={cIdx}
                              className="w-[200px] flex-shrink-0 rounded-xl border border-line bg-surface/40 p-2.5 flex flex-col"
                            >
                              {/* Column Header */}
                              <div className="flex items-center justify-between pb-2 mb-2 border-b border-line">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <span
                                    className="h-2.5 w-2.5 rounded-full shrink-0"
                                    style={{ backgroundColor: col.color }}
                                  />
                                  <span className="truncate text-[12px] font-bold text-ink">
                                    {col.name}
                                  </span>
                                </div>
                                <span className="rounded bg-card px-1.5 py-0.5 text-[10px] font-bold text-muted border border-line">
                                  {colTasks.length}
                                </span>
                              </div>

                              {/* Task Cards in this column */}
                              <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
                                {colTasks.length === 0 ? (
                                  <div className="py-6 text-center text-[11px] text-muted italic">
                                    No tasks in this column
                                  </div>
                                ) : (
                                  colTasks.slice(0, 10).map((t, tIdx) => (
                                    <div
                                      key={tIdx}
                                      className="rounded-lg border border-line bg-card p-2.5 text-left shadow-sm hover:border-brand/30 transition-colors"
                                    >
                                      <p className="line-clamp-2 text-[12px] font-semibold text-ink leading-tight">
                                        {t.title}
                                      </p>

                                      {/* Description snippet */}
                                      {t.description && (
                                        <CardDescriptionPreview
                                          description={t.description}
                                          title={t.title}
                                          className="mt-1 line-clamp-2 text-[10px] leading-snug text-muted"
                                        />
                                      )}

                                      {/* Tags if any */}
                                      {t.labels?.length > 0 && (
                                        <div className="mt-1.5 flex flex-wrap gap-1">
                                          {t.labels.slice(0, 2).map((lbl, lIdx) => (
                                            <span
                                              key={lIdx}
                                              className="rounded bg-brand/10 px-1.5 py-0.2 text-[9px] font-medium text-brand truncate max-w-[80px]"
                                            >
                                              {lbl}
                                            </span>
                                          ))}
                                          {t.labels.length > 2 && (
                                            <span className="text-[9px] text-muted">
                                              +{t.labels.length - 2}
                                            </span>
                                          )}
                                        </div>
                                      )}

                                      {/* Footer badges: Priority, Due Date, Subtasks, Estimate */}
                                      <div className="mt-2 flex items-center gap-1.5 text-[10px] text-muted flex-wrap">
                                        {t.priority && t.priority !== "none" && (
                                          <span className="rounded bg-red-500/10 px-1 py-0.2 font-semibold uppercase text-red-600">
                                            {t.priority}
                                          </span>
                                        )}
                                        {t.dueDate && (
                                          <span className="inline-flex items-center gap-0.5 text-muted">
                                            <Calendar size={10} />
                                            {new Date(t.dueDate).toLocaleDateString(undefined, {
                                              month: "short",
                                              day: "numeric",
                                            })}
                                          </span>
                                        )}
                                        {t.subtasks?.length > 0 && (
                                          <span className="inline-flex items-center gap-0.5 text-muted">
                                            <CheckSquare size={10} />
                                            {t.subtasks.filter((st) => st.done).length}/{t.subtasks.length}
                                          </span>
                                        )}
                                        {t.estimate != null && (
                                          <span className="rounded bg-surface px-1 py-0.2 font-bold text-ink border border-line">
                                            {t.estimate} pts
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  ))
                                )}
                                {colTasks.length > 10 && (
                                  <p className="text-center text-[10px] text-muted pt-1">
                                    + {colTasks.length - 10} more tasks
                                  </p>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* TAB 2: Smart Field & Column Mapping */}
                  {previewTab === "mapping" && (
                    <div className="space-y-4">
                      {/* Detected Smart Mappings list */}
                      <div>
                        <label className="block text-[11px] font-semibold uppercase tracking-wide text-muted mb-2">
                          Detected Smart Field Mappings
                        </label>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[12px]">
                          <div className="flex items-center justify-between rounded-lg border border-line bg-surface/50 p-2.5">
                            <span className="flex items-center gap-2 font-medium text-ink">
                              <CheckCircle2 size={15} className="text-emerald-500" />
                              Checklists ➔ Subtasks
                            </span>
                            <span className="text-[11px] font-bold text-muted">
                              {totalSubtasks} items mapped
                            </span>
                          </div>

                          <div className="flex items-center justify-between rounded-lg border border-line bg-surface/50 p-2.5">
                            <span className="flex items-center gap-2 font-medium text-ink">
                              <CheckCircle2 size={15} className="text-emerald-500" />
                              Due Dates & Deadlines
                            </span>
                            <span className="text-[11px] font-bold text-muted">
                              {tasksWithDueDates} dates mapped
                            </span>
                          </div>

                          <div className="flex items-center justify-between rounded-lg border border-line bg-surface/50 p-2.5">
                            <span className="flex items-center gap-2 font-medium text-ink">
                              <CheckCircle2 size={15} className="text-emerald-500" />
                              Priority Levels
                            </span>
                            <span className="text-[11px] font-bold text-muted">
                              {tasksWithPriority} priority values
                            </span>
                          </div>

                          <div className="flex items-center justify-between rounded-lg border border-line bg-surface/50 p-2.5">
                            <span className="flex items-center gap-2 font-medium text-ink">
                              <CheckCircle2 size={15} className="text-emerald-500" />
                              Story Points / Estimates
                            </span>
                            <span className="text-[11px] font-bold text-muted">
                              {tasksWithEstimates} estimates mapped
                            </span>
                          </div>

                          <div className="flex items-center justify-between rounded-lg border border-line bg-surface/50 p-2.5">
                            <span className="flex items-center gap-2 font-medium text-ink">
                              <CheckCircle2 size={15} className={tasksWithDescriptions > 0 ? "text-emerald-500" : "text-gray-300"} />
                              Descriptions / Notes
                            </span>
                            <span className="text-[11px] font-bold text-muted">
                              {tasksWithDescriptions} descriptions found
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Editable Column Mappings */}
                      <div>
                        <label className="block text-[11px] font-semibold uppercase tracking-wide text-muted mb-2">
                          Columns to Create (Editable)
                        </label>
                        <div className="space-y-2 max-h-[160px] overflow-y-auto pr-1">
                          {columns.map((col, idx) => {
                            const count = (parsedData.tasks || []).filter(
                              (t) => (t.columnName || "").toLowerCase().trim() === col.name.toLowerCase().trim()
                            ).length;
                            return (
                              <div
                                key={idx}
                                className="flex items-center gap-2.5 rounded-lg border border-line bg-surface/30 p-2"
                              >
                                <span
                                  className="h-3.5 w-3.5 rounded-full shrink-0"
                                  style={{ backgroundColor: col.color }}
                                />
                                <input
                                  type="text"
                                  value={col.name}
                                  onChange={(e) => updateColumnName(idx, e.target.value)}
                                  className="flex-1 rounded-md border border-input bg-card px-2.5 py-1 text-[13px] font-medium text-ink focus:border-brand focus:outline-none"
                                />
                                <span className="rounded bg-surface px-2 py-1 text-[11px] font-semibold text-muted border border-line">
                                  {count} task{count === 1 ? "" : "s"}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* Labels to Create */}
                      {parsedData?.labels?.length > 0 && (
                        <div>
                          <label className="block text-[11px] font-semibold uppercase tracking-wide text-muted mb-1.5">
                            Tags & Labels Found ({parsedData.labels.length})
                          </label>
                          <div className="flex flex-wrap gap-1.5">
                            {parsedData.labels.map((lbl, idx) => (
                              <span
                                key={idx}
                                className="inline-flex items-center gap-1 rounded-md border border-line bg-surface px-2 py-0.5 text-[11px] font-medium text-ink"
                              >
                                <span
                                  className="h-2 w-2 rounded-full"
                                  style={{ backgroundColor: lbl.color }}
                                />
                                {lbl.name}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="relative z-20 flex-shrink-0 flex items-center justify-between rounded-b-2xl border-t border-line bg-surface px-6 py-4">
              {step === "preview" ? (
                <button
                  type="button"
                  onClick={() => setStep("upload")}
                  disabled={importing}
                  className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-[13px] font-medium text-muted transition-colors hover:bg-card hover:text-ink disabled:opacity-40"
                >
                  <ArrowLeft size={15} />
                  Choose different file
                </button>
              ) : (
                <div />
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleClose}
                  disabled={importing}
                  className="rounded-lg px-4 py-2 text-[13px] font-medium text-muted transition-colors hover:bg-card hover:text-ink disabled:opacity-40"
                >
                  Cancel
                </button>

                {step === "preview" && (
                  <button
                    type="button"
                    onClick={handleImport}
                    disabled={importing || !boardName.trim() || columns.length === 0}
                    className="inline-flex items-center gap-2 rounded-lg bg-brand px-5 py-2 text-[13px] font-semibold text-white shadow-sm transition-all hover:bg-blue-700 disabled:opacity-40"
                  >
                    {importing ? (
                      <>
                        <Loader2 size={15} className="animate-spin" />
                        Importing Board...
                      </>
                    ) : (
                      <>
                        <Sparkles size={15} />
                        Import {totalTasks} Tasks
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
