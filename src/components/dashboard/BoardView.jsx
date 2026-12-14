"use client";

import { useEffect, useState, useCallback, useRef, useSyncExternalStore } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  Plus,
  Calendar,
  CalendarDays,
  SlidersHorizontal,
  Columns3,
  List,
  Maximize2,
  Minimize2,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  FolderKanban,
  Inbox,
  Check,
  MoreHorizontal,
  Pencil,
  Trash2,
  Flag,
  FlagTriangleRight,
  MessageSquare,
  Paperclip,
  Settings,
  ArrowUpDown,
  CalendarRange,
  GitPullRequest,
  CircleDot,
  Ban,
  Square,
  CheckSquare,
  Users,
  Clock,
  Zap,
  Bookmark,
  Repeat,
  X,
  Search,
  AlertTriangle,
  Download,
} from "lucide-react";
import FigmaIcon from "./FigmaIcon";
import ExportProjectModal from "./ExportProjectModal";
import { renderInline, CardDescriptionPreview } from "./Markdown";

function GithubIcon({ size = 14, className = "" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
    </svg>
  );
}

function GanttChartIcon({ size = 14, className = "" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <rect x="3" y="4" width="7" height="3" rx="1" />
      <rect x="8" y="10.5" width="10" height="3" rx="1" />
      <rect x="5" y="17" width="8" height="3" rx="1" />
    </svg>
  );
}
import { PRIORITIES, getPriority } from "@/lib/priority";
import { REPEAT_LABELS } from "@/lib/repeat-options";
import { motion, AnimatePresence } from "framer-motion";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  useDroppable,
  closestCorners,
} from "@dnd-kit/core";
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
  horizontalListSortingStrategy,
  arrayMove,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import NewTaskModal, { CustomDropdown, AssigneeDropdown } from "./NewTaskModal";
import DatePicker from "./DatePicker";
import TaskDetailModal from "./TaskDetailModal";
import LabelManagerModal from "./LabelManagerModal";
import SprintModal from "./SprintModal";
import CommandPalette from "./CommandPalette";
import { ToastContainer } from "./Toast";
import { subscribeChannel } from "@/lib/realtime-client";

function taskMatchesFilters(task, { labelIds = [], assigneeId = "", dueFrom = "", dueTo = "", columnIds = [], priority = "", sprintId = "" } = {}) {
  if (sprintId === "backlog") {
    if (task.sprintId) return false;
  } else if (sprintId && task.sprintId !== sprintId) return false;
  if (labelIds.length > 0 && !(task.labels || []).some((l) => labelIds.includes(l.id))) return false;
  if (assigneeId === "me") {
    if (!task.assigneeId) return false;
  } else if (assigneeId && task.assigneeId !== assigneeId) return false;
  if (priority && task.priority !== priority) return false;
  if (columnIds.length > 0 && !columnIds.includes(task.columnId)) return false;
  if (dueFrom) {
    if (!task.dueDate) return false;
    if (task.dueDate.slice(0, 10) < dueFrom) return false;
  }
  if (dueTo) {
    if (!task.dueDate) return false;
    if (task.dueDate.slice(0, 10) > dueTo) return false;
  }
  return true;
}

const PRIORITY_ORDER = { urgent: 0, high: 1, medium: 2, low: 3, none: 4 };

function sortTasks(tasks, sortBy, sortDir) {
  if (sortBy === "manual") return tasks;
  const dir = sortDir === "desc" ? -1 : 1;
  return [...tasks].sort((a, b) => {
    switch (sortBy) {
      case "dueDate": {
        if (!a.dueDate && !b.dueDate) return 0;
        if (!a.dueDate) return 1;
        if (!b.dueDate) return -1;
        return (new Date(a.dueDate) - new Date(b.dueDate)) * dir;
      }
      case "title":
        return a.title.localeCompare(b.title) * dir;
      case "createdAt":
        return (new Date(a.createdAt) - new Date(b.createdAt)) * dir;
      case "priority": {
        const pa = PRIORITY_ORDER[a.priority] ?? 4;
        const pb = PRIORITY_ORDER[b.priority] ?? 4;
        if (pa !== pb) return (pa - pb) * dir;
        return 0;
      }
      default:
        return 0;
    }
  });
}

function StatIcon({ type }) {
  if (type === "circle") {
    return (
      <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none">
        <circle cx="12" cy="12" r="10" stroke="#9CA3AF" strokeWidth="2" />
      </svg>
    );
  }
  if (type === "ring") {
    return (
      <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="#2563EB" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 12a9 9 0 1 1-6.219-8.56" />
      </svg>
    );
  }
  if (type === "check") {
    return (
      <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="#16A34A" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21.801 10A10 10 0 1 1 17 3.335" />
        <path d="m9 11 3 3L22 4" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="#DC2626" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" />
      <path d="M12 9v4" />
      <path d="M12 17h.01" />
    </svg>
  );
}

function TaskCard({ task, onClick, onToggleComplete, doneColumnId, currentColumnId, selected, onSelect, selectMode }) {
  const subtaskTotal = task.subtasks?.length || 0;
  const subtaskDone = task.subtasks?.filter((s) => s.done).length || 0;
  const labels = (task.labels || []).slice(0, 4);
  const prio = task.priority && task.priority !== "none" ? getPriority(task.priority) : null;
  const isDone = currentColumnId && doneColumnId && currentColumnId === doneColumnId;
  const isBlocked = (task.blockedBy || []).length > 0;
  const cardOverdue = !isDone && !!task.dueDate && isOverdueDate(task.dueDate);
  const [figmaErrSrc, setFigmaErrSrc] = useState(null);

  return (
    <div
      onClick={selectMode ? () => onSelect?.(task.id) : onClick}
      className={`group rounded-lg border p-3 transition-shadow ${selectMode ? "cursor-pointer" : ""} ${selected
          ? "border-brand ring-2 ring-brand/30 bg-card"
          : cardOverdue
            ? "border-red-200 bg-red-50/50 hover:shadow-md"
            : "border-line bg-card hover:shadow-md"
        } ${isBlocked ? "border-l-[3px] border-l-red-400" : ""}`}
    >
      {labels.length > 0 && (
        <div className="mb-2 flex gap-1">
          {labels.map((label) => (
            <span
              key={label.id}
              className="h-[3px] flex-1 rounded-full"
              style={{ backgroundColor: label.color }}
              title={label.name}
            />
          ))}
        </div>
      )}
      <div className="flex items-start gap-2">
        {onToggleComplete && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onToggleComplete(task);
            }}
            title={isDone ? "Mark as not complete" : "Mark complete"}
            className={`mt-[1px] flex h-[18px] w-[18px] flex-shrink-0 items-center justify-center rounded-full border transition-colors ${isDone
                ? "border-green-600 bg-green-600 text-white"
                : "border-strong bg-card text-transparent hover:border-green-600 hover:text-green-600"
              }`}
          >
            <Check size={12} strokeWidth={3} />
          </button>
        )}
        <p className={`text-[13px] font-medium leading-snug ${isDone ? "text-muted line-through" : "text-ink"}`}>
          {renderInline(task.title.replace(/^#+\s*/, ""))}
        </p>
      </div>
      {task.description && (
        <CardDescriptionPreview description={task.description} title={task.title} />
      )}
      {task.figmaUrl && (
        <a
          href={task.figmaUrl}
          target="_blank"
          rel="noreferrer"
          onClick={(e) => e.stopPropagation()}
          title={task.figmaTitle ? `${task.figmaTitle} - Figma design` : "Figma design"}
          className="mt-2 block overflow-hidden rounded-md border border-line bg-surface"
        >
          {task.figmaImage && task.figmaImage !== figmaErrSrc ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={task.figmaImage}
              alt={task.figmaTitle || "Figma design"}
              loading="lazy"
              onError={() => setFigmaErrSrc(task.figmaImage)}
              className="h-24 w-full object-cover object-top"
            />
          ) : (
            <span className="flex items-center gap-2 px-2.5 py-2">
              <span className="h-7 w-7 shrink-0 rounded-md bg-gradient-to-br from-[#F24E1E] to-[#A259FF]" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[11px] font-medium text-ink">
                  {task.figmaTitle || "Figma design"}
                </span>
                <span className="block text-[10px] text-muted">Figma design</span>
              </span>
              <FigmaIcon className="h-3.5 w-3.5 shrink-0" />
            </span>
          )}
        </a>
      )}
      {subtaskTotal > 0 && (
        <div className="mt-2 flex items-center gap-2 pl-[26px]">
          <div className="h-1 flex-1 overflow-hidden rounded-full bg-line">
            <div
              className="h-full rounded-full bg-brand transition-all duration-300"
              style={{ width: `${(subtaskDone / subtaskTotal) * 100}%` }}
            />
          </div>
          <span className="text-[10px] font-semibold text-muted">
            {subtaskDone}/{subtaskTotal}
          </span>
        </div>
      )}
      <div className="mt-3 flex items-center justify-between gap-1.5">
        <div className="flex min-w-0 items-center gap-1.5 overflow-hidden">
          {prio && (
            <span
              className="inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap text-[11px] font-medium"
              style={{ color: prio.color }}
              title={`Priority: ${prio.label}`}
            >
              <Flag size={11} className="shrink-0" />
              {prio.label}
            </span>
          )}
          {task.estimate != null && task.estimate !== "" && (
            <span
              className="inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap text-[11px] font-medium text-muted"
              title={`Estimate: ${task.estimate} pts`}
            >
              <FlagTriangleRight size={11} className="shrink-0" />
              {task.estimate}
            </span>
          )}
          {task.dueDate && (
            <span
              className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-[11px] ${cardOverdue ? "font-semibold text-red-600" : "text-muted"}`}
              title={cardOverdue ? "Overdue" : "Due date"}
            >
              {cardOverdue ? <AlertTriangle size={11} className="shrink-0" /> : <Calendar size={11} className="shrink-0" />}
              {new Date(task.dueDate).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
            </span>
          )}
          {task.repeat && (
            <span
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-[11px] text-muted"
              title={`Repeats ${REPEAT_LABELS[task.repeat] || task.repeat}`}
            >
              <Repeat size={11} className="shrink-0" />
            </span>
          )}
          {cardOverdue && (
            <span
              className="inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap rounded-full bg-red-100 px-1.5 py-0.5 text-[10px] font-bold text-red-700"
              title="Past due date"
            >
              Overdue
            </span>
          )}
          {task._count?.comments > 0 && (
            <span className="inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap text-[11px] text-muted">
              <MessageSquare size={11} className="shrink-0" />
              {task._count.comments}
            </span>
          )}
          {task._count?.attachments > 0 && (
            <span className="inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap text-[11px] text-muted">
              <Paperclip size={11} className="shrink-0" />
              {task._count.attachments}
            </span>
          )}
          {task.githubNumber != null && (
            <a
              href={task.githubUrl || undefined}
              target="_blank"
              rel="noreferrer"
              onClick={(e) => e.stopPropagation()}
              className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-semibold transition-transform hover:scale-105 ${task.githubState === "open"
                  ? "bg-green-100 text-green-800 dark:bg-green-950/40 dark:text-green-300"
                  : task.githubState === "merged"
                    ? "bg-purple-100 text-purple-800 dark:bg-purple-950/40 dark:text-purple-300"
                    : "bg-surface text-muted"
                }`}
              title={`${task.githubType === "pr" ? "Pull request" : "Issue"} #${task.githubNumber} (${task.githubState}) · Click to open on GitHub`}
            >
              {task.githubType === "pr" ? <GitPullRequest size={11} className="shrink-0" /> : <CircleDot size={11} className="shrink-0" />}
              <span>#{task.githubNumber}</span>
              <span className="capitalize opacity-80">· {task.githubState || "open"}</span>
            </a>
          )}
          {task.linearIdentifier && (
            <a
              href={task.linearUrl || undefined}
              target="_blank"
              rel="noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-[#5E6AD2]/15 px-2 py-0.5 text-[10px] font-semibold text-[#5E6AD2] transition-transform hover:scale-105"
              title={`Linear issue ${task.linearIdentifier} (${task.linearState || "Open"}) · Click to open in Linear`}
            >
              <span>{task.linearIdentifier}</span>
              {task.linearState && <span className="opacity-80">· {task.linearState}</span>}
            </a>
          )}
          {task.sprint && (
            <span
              className="inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap rounded-full bg-brand/10 px-1.5 py-0.5 text-[10px] font-semibold text-brand"
              title={`Sprint: ${task.sprint.name}`}
            >
              <Zap size={10} className="shrink-0" />
              {task.sprint.name}
            </span>
          )}
          {isBlocked && (
            <span
              className="inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap rounded-full bg-red-50 px-1.5 py-0.5 text-[10px] font-semibold text-red-600"
              title={`Blocked by: ${task.blockedBy.map((b) => b.title).join(", ")}`}
            >
              <Ban size={10} className="shrink-0" />
              Blocked
            </span>
          )}
          {task.approvalStatus === "pending" && (
            <span
              className="inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap rounded-full bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700"
              title="Waiting for approval"
            >
              <Clock size={10} className="shrink-0" />
              Approval
            </span>
          )}
          {task.approvalStatus === "approved" && (
            <span
              className="inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap rounded-full bg-green-50 px-1.5 py-0.5 text-[10px] font-semibold text-green-700"
              title="Approved"
            >
              <Check size={10} strokeWidth={3} className="shrink-0" />
              Approved
            </span>
          )}
          {task.approvalStatus === "changes_requested" && (
            <span
              className="inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap rounded-full bg-orange-50 px-1.5 py-0.5 text-[10px] font-semibold text-orange-700"
              title="Changes requested"
            >
              <Ban size={10} className="shrink-0" />
              Changes
            </span>
          )}
        </div>
        {task.assignee ? (
          <span
            className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand text-[9px] font-semibold text-white"
            title={task.assignee.name || task.assignee.email}
          >
            {task.assignee.name?.charAt(0)?.toUpperCase() || task.assignee.email?.charAt(0)?.toUpperCase() || "?"}
          </span>
        ) : (
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#E5E7EB] dark:bg-[#1a1a1a] text-[9px] font-semibold text-muted">
            ?
          </span>
        )}
      </div>
    </div>
  );
}

function SortableTask({ task, disabled, onOpen, onToggleComplete, doneColumnId, currentColumnId, selected, onSelect, selectMode }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
    disabled: disabled || selectMode,
  });

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.35 : 1,
      }}
      className={`touch-none ${selectMode ? "cursor-default" : disabled ? "cursor-default" : "cursor-grab active:cursor-grabbing"}`}
      {...attributes}
      {...(!disabled && !selectMode && listeners)}
    >
      <TaskCard
        task={task}
        onClick={onOpen}
        onToggleComplete={onToggleComplete}
        doneColumnId={doneColumnId}
        currentColumnId={currentColumnId}
        selected={selected}
        onSelect={onSelect}
        selectMode={selectMode}
      />
    </div>
  );
}

function Column({ column, onAddTask, canCreateTask, stretch, canDragTask, onOpenTask, onToggleComplete, doneColumnId, filters = {}, sortBy = "manual", sortDir = "asc", canManageColumns = false, canDeleteFullColumns = false, onUpdateColumn, onDeleteColumn, columnPalette, collapsed = false, onToggleCollapse, selectMode, selectedIds, onToggleSelect }) {
  const { setNodeRef: setDroppableRef, isOver } = useDroppable({ id: column.id });
  const {
    attributes,
    listeners,
    setNodeRef: setSortableRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: column.id, disabled: !canManageColumns });
  const [menuOpen, setMenuOpen] = useState(false);
  const [colorPickerOpen, setColorPickerOpen] = useState(false);
  const [wipOpen, setWipOpen] = useState(false);
  const [wipDraft, setWipDraft] = useState("");
  const [renaming, setRenaming] = useState(null); // draft name while renaming
  const [typeOpen, setTypeOpen] = useState(false);
  const menuAreaRef = useRef(null);
  const renameRef = useRef(null);

  const setNodeRef = (node) => {
    setDroppableRef(node);
    setSortableRef(node);
  };

  const columnStyle = {
    transform: CSS.Translate.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : undefined,
  };

  useEffect(() => {
    if (renaming !== null && renameRef.current) {
      renameRef.current.focus();
      renameRef.current.select();
    }
  }, [renaming]);

  // Close this column's menu when clicking outside it
  useEffect(() => {
    if (!menuOpen && !colorPickerOpen && !wipOpen && !typeOpen && renaming === null) return;
    function onDown(e) {
      if (menuAreaRef.current && !menuAreaRef.current.contains(e.target)) {
        setMenuOpen(false);
        setColorPickerOpen(false);
        setWipOpen(false);
        setTypeOpen(false);
        setRenaming(null);
      }
    }
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [menuOpen, colorPickerOpen, wipOpen, typeOpen, renaming]);

  function commitRename() {
    if (renaming?.trim() && renaming !== column.name) {
      onUpdateColumn?.(column.id, { name: renaming.trim() });
    }
    setRenaming(null);
  }

  const hasFilters = (filters.labelIds?.length || 0) > 0 || !!filters.assigneeId || !!filters.dueFrom || !!filters.dueTo || (filters.columnIds?.length || 0) > 0 || !!filters.priority;
  const tasks = sortTasks(
    hasFilters ? column.tasks.filter((t) => taskMatchesFilters(t, filters)) : column.tasks,
    sortBy,
    sortDir
  );
  const dragDisabled = hasFilters || sortBy !== "manual";
  const wipLimit = column.wipLimit ?? null;
  const overWip = wipLimit !== null && column.tasks.length > wipLimit;
  const atWip = wipLimit !== null && column.tasks.length >= wipLimit;

  function commitWip() {
    const raw = wipDraft.trim();
    if (raw === "") {
      onUpdateColumn?.(column.id, { wipLimit: null });
    } else {
      const n = Number(raw);
      if (Number.isInteger(n) && n >= 1 && n <= 999) {
        onUpdateColumn?.(column.id, { wipLimit: n });
      }
    }
    setWipOpen(false);
  }

  // ---- Collapsed: narrow rail ----
  if (collapsed) {
    return (
      <div
        ref={setNodeRef}
        style={columnStyle}
        className={`flex w-[52px] shrink-0 flex-col items-center gap-3 rounded-xl py-3 snap-start transition-all duration-300 ease-in-out ${stretch ? "border border-line bg-card shadow-sm" : "bg-column"
          } ${isOver && !dragDisabled ? "ring-2 ring-brand/40" : ""} ${isDragging ? "z-10 shadow-lg" : ""}`}
      >
        <button
          ref={canManageColumns ? setActivatorNodeRef : undefined}
          {...(canManageColumns ? attributes : {})}
          {...(canManageColumns ? listeners : {})}
          onClick={() => onToggleCollapse?.(column.id)}
          title={`${column.name} (expand)`}
          className={`flex flex-col items-center gap-2 ${canManageColumns ? "cursor-grab active:cursor-grabbing" : ""}`}
        >
          <ChevronRight size={14} className="text-muted" />
          <span
            className="h-2.5 w-2.5 flex-shrink-0 rounded-full"
            style={{ backgroundColor: column.color }}
          />
          <span
            className={`flex h-5 min-w-[20px] items-center justify-center rounded-full px-1 text-[11px] font-medium ${overWip ? "bg-red-100 text-red-600" : "bg-pill text-muted"
              }`}
          >
            {column.tasks.length}
          </span>
        </button>
        <span
          className="min-h-0 flex-1 overflow-hidden text-[11px] font-semibold text-muted [writing-mode:vertical-rl]"
          style={{ writingMode: "vertical-rl" }}
        >
          {column.name}
        </span>
      </div>
    );
  }

  return (
    <div
      ref={setNodeRef}
      style={columnStyle}
      className={`flex flex-col rounded-xl p-3 transition-all duration-300 ease-in-out snap-start sm:snap-none ${stretch ? "min-w-[85vw] sm:min-w-[300px] shrink-0 grow basis-0 border border-line bg-card shadow-sm" : "shrink-0 grow-0 basis-[85vw] sm:basis-[300px] bg-column"
        } ${isOver ? "ring-2 ring-brand/40" : ""} ${isDragging ? "z-10 shadow-lg" : ""}`}
    >
      {/* Column header */}
      <div className="mb-3 flex items-center justify-between px-1" ref={menuAreaRef} data-column-menu-area>
        <div
          ref={canManageColumns ? setActivatorNodeRef : undefined}
          {...(canManageColumns ? attributes : {})}
          {...(canManageColumns ? listeners : {})}
          className={`flex min-w-0 flex-1 items-center gap-2 ${canManageColumns ? "cursor-grab active:cursor-grabbing" : ""}`}
        >
          <span
            className="h-2.5 w-2.5 flex-shrink-0 rounded-full"
            style={{ backgroundColor: column.color }}
          />
          {column.githubSync && (
            <GithubIcon size={12} className="flex-shrink-0 text-muted" />
          )}
          {renaming !== null ? (
            <input
              ref={renameRef}
              type="text"
              value={renaming}
              onChange={(e) => setRenaming(e.target.value)}
              onBlur={commitRename}
              onKeyDown={(e) => {
                if (e.key === "Enter") commitRename();
                if (e.key === "Escape") setRenaming(null);
              }}
              className="w-full min-w-0 rounded-md border border-brand bg-card px-1.5 py-0.5 text-[13px] font-semibold text-ink focus:outline-none"
            />
          ) : (
            <h3 className="truncate text-[13px] font-semibold text-ink">{column.name}</h3>
          )}
          <span
            className={`flex h-5 min-w-[20px] flex-shrink-0 items-center justify-center rounded-full px-1.5 text-[11px] font-medium ${overWip ? "bg-red-100 text-red-600" : "bg-pill text-muted"
              }`}
            title={wipLimit !== null ? `${column.tasks.length} of ${wipLimit} tasks (WIP limit)` : undefined}
          >
            {wipLimit !== null ? `${column.tasks.length}/${wipLimit}` : tasks.length}
          </span>
        </div>
        <div className="flex flex-shrink-0 items-center gap-1">
          <button
            onClick={() => onToggleCollapse?.(column.id)}
            title="Collapse column"
            className="flex h-6 w-6 items-center justify-center rounded-md text-muted transition-colors hover:bg-pill hover:text-ink"
          >
            <ChevronLeft size={14} />
          </button>
          {canCreateTask && (
            <button
              onClick={() => onAddTask(column.id)}
              disabled={atWip}
              title={atWip ? "WIP limit reached" : "Add task"}
              className="flex h-6 w-6 items-center justify-center rounded-md text-muted transition-colors hover:bg-pill hover:text-ink disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
            >
              <Plus size={14} />
            </button>
          )}
          {canManageColumns && (
            <div className="relative">
              <button
                onClick={() => { setColorPickerOpen(false); setWipOpen(false); setMenuOpen(!menuOpen); }}
                className={`flex h-6 w-6 items-center justify-center rounded-md transition-colors hover:bg-pill hover:text-ink ${menuOpen || colorPickerOpen || wipOpen ? "bg-pill text-ink" : "text-muted"
                  }`}
              >
                <MoreHorizontal size={14} />
              </button>

              {/* Main dropdown */}
              {menuOpen && (
                <div className="absolute right-0 top-full z-30 mt-1 w-48 overflow-hidden rounded-xl border border-line bg-card py-1 shadow-xl">
                  <button
                    onClick={() => { setMenuOpen(false); setRenaming(column.name); }}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] text-ink transition-colors hover:bg-surface"
                  >
                    <Pencil size={13} />
                    Rename
                  </button>
                  <button
                    onClick={() => { setMenuOpen(false); setColorPickerOpen(true); }}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] text-ink transition-colors hover:bg-surface"
                  >
                    <span className="h-3 w-3 rounded-full ring-1 ring-black/10" style={{ backgroundColor: column.color }} />
                    Change color
                  </button>
                  <button
                    onClick={() => { setMenuOpen(false); setWipDraft(wipLimit !== null ? String(wipLimit) : ""); setWipOpen(true); }}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] text-ink transition-colors hover:bg-surface"
                  >
                    <span className="flex h-3 w-3 items-center justify-center text-[9px] font-bold text-muted">#</span>
                    WIP limit
                    <span className="ml-auto text-[11px] text-muted">
                      {wipLimit !== null ? wipLimit : "Off"}
                    </span>
                  </button>
                  <button
                    onClick={() => { setMenuOpen(false); setTypeOpen(true); }}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] text-ink transition-colors hover:bg-surface"
                  >
                    <span className="flex h-3 w-3 items-center justify-center">
                      {column.type === "done" ? <Check size={12} className="text-green-600" /> : column.type === "in_progress" ? <span className="h-2 w-2 rounded-full bg-blue-500" /> : column.type === "todo" ? <span className="h-2 w-2 rounded-full border border-muted" /> : <span className="text-[10px] text-muted">—</span>}
                    </span>
                    Column type
                    <span className="ml-auto text-[11px] text-muted">
                      {column.type === "todo" ? "To Do" : column.type === "in_progress" ? "In Progress" : column.type === "done" ? "Done" : "None"}
                    </span>
                  </button>
                  <div className="my-1 border-t border-line" />
                  <button
                    onClick={() => { setMenuOpen(false); onDeleteColumn?.(column); }}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] text-red-600 transition-colors hover:bg-red-50"
                  >
                    <Trash2 size={13} />
                    Delete
                    {column.tasks.length > 0 && !canDeleteFullColumns && (
                      <span className="ml-auto text-[10px] text-muted">empty only</span>
                    )}
                  </button>
                </div>
              )}

              {/* WIP limit editor — separate panel, won't be clipped */}
              {wipOpen && (
                <div className="absolute right-0 top-full z-30 mt-1 w-56 rounded-xl border border-line bg-card p-3 shadow-xl">
                  <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted">WIP limit</p>
                  <p className="mb-2 text-[12px] leading-5 text-muted">
                    Max tasks in this column. Leave empty to remove the limit.
                  </p>
                  <input
                    type="number"
                    min={1}
                    max={999}
                    value={wipDraft}
                    onChange={(e) => setWipDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") commitWip();
                      if (e.key === "Escape") setWipOpen(false);
                    }}
                    placeholder="e.g. 5"
                    autoFocus
                    className="w-full rounded-lg border border-line px-2.5 py-1.5 text-[13px] text-ink placeholder:text-faint focus:border-brand focus:outline-none"
                  />
                  <div className="mt-3 flex gap-2">
                    <button
                      onClick={commitWip}
                      className="flex-1 rounded-lg bg-brand py-1.5 text-center text-[12px] font-semibold text-white transition-colors hover:bg-blue-700"
                    >
                      Save
                    </button>
                    <button
                      onClick={() => setWipOpen(false)}
                      className="rounded-lg px-3 py-1.5 text-center text-[12px] font-medium text-muted transition-colors hover:bg-surface hover:text-ink"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {/* Column type picker */}
              {typeOpen && (
                <div className="absolute right-0 top-full z-30 mt-1 w-48 rounded-xl border border-line bg-card p-3 shadow-xl">
                  <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted">Column type</p>
                  <p className="mb-2 text-[12px] leading-5 text-muted">
                    Controls which board stats this column feeds.
                  </p>
                  <div className="flex flex-col gap-1">
                    {[
                      { id: "todo", label: "To Do" },
                      { id: "in_progress", label: "In Progress" },
                      { id: "done", label: "Done" },
                      { id: null, label: "None" },
                    ].map((opt) => (
                      <button
                        key={opt.id || "none"}
                        onClick={() => {
                          onUpdateColumn?.(column.id, { type: opt.id });
                          setTypeOpen(false);
                        }}
                        className={`flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[13px] transition-colors ${column.type === opt.id ? "bg-brand/10 text-brand font-medium" : "text-ink hover:bg-surface"
                          }`}
                      >
                        {opt.id === "done" && <Check size={13} className="text-green-600" />}
                        {opt.id === "in_progress" && <span className="h-2 w-2 rounded-full bg-blue-500" />}
                        {opt.id === "todo" && <span className="h-2 w-2 rounded-full border border-muted" />}
                        {opt.id === null && <span className="w-2 text-center text-muted">—</span>}
                        {opt.label}
                        {column.type === opt.id && <Check size={13} className="ml-auto text-brand" />}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Color picker — separate panel, won't be clipped */}
              {colorPickerOpen && (
                <div className="absolute right-0 top-full z-30 mt-1 w-56 rounded-xl border border-line bg-card p-3 shadow-xl">
                  <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted">Column color</p>
                  <div className="grid grid-cols-6 gap-2.5">
                    {(columnPalette || []).map((c) => {
                      const active = column.color === c;
                      return (
                        <button
                          key={c}
                          onClick={() => { onUpdateColumn?.(column.id, { color: c }); setColorPickerOpen(false); }}
                          className={`flex h-7 w-7 items-center justify-center rounded-full transition-all duration-150 hover:scale-110 hover:shadow-md ${
                            active ? "scale-110 shadow-md" : "opacity-90 hover:opacity-100"
                          }`}
                          style={{ backgroundColor: c }}
                          title={c}
                        >
                          {active && <Check size={13} strokeWidth={3} className="text-white drop-shadow-sm" />}
                        </button>
                      );
                    })}
                  </div>
                  <button
                    onClick={() => setColorPickerOpen(false)}
                    className="mt-3 w-full rounded-lg py-1.5 text-center text-[12px] font-medium text-muted transition-colors hover:bg-surface hover:text-ink"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Tasks */}
      <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pr-0.5">
        <SortableContext items={tasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
          <AnimatePresence>
            {tasks.map((task) => (
              <motion.div
                key={task.id}
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ duration: 0.15 }}
              >
                <SortableTask
                  task={task}
                  disabled={!canDragTask(task) || dragDisabled}
                  onOpen={() => onOpenTask?.(task)}
                  onToggleComplete={onToggleComplete}
                  doneColumnId={doneColumnId}
                  currentColumnId={column.id}
                  selected={selectedIds?.has(task.id)}
                  onSelect={onToggleSelect}
                  selectMode={selectMode}
                />
              </motion.div>
            ))}
          </AnimatePresence>
        </SortableContext>
        {dragDisabled && column.tasks.length > 0 && tasks.length === 0 && (
          <p className="px-1 py-2 text-[12px] text-muted">No matching tasks.</p>
        )}
      </div>

      {/* Add task button */}
      {canCreateTask && (
        <button
          onClick={() => onAddTask(column.id)}
          disabled={atWip}
          title={atWip ? "WIP limit reached" : undefined}
          className="mt-2 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-[13px] text-muted transition-colors hover:bg-pill hover:text-ink disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
        >
          <Plus size={14} />
          Add task
        </button>
      )}
    </div>
  );
}

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const VIEWS = [
  { id: "kanban", Icon: Columns3, title: "Kanban view" },
  { id: "list", Icon: List, title: "List view" },
  { id: "calendar", Icon: CalendarDays, title: "Calendar view" },
  { id: "gantt", Icon: GanttChartIcon, title: "Gantt view" },
];

function isDueToday(date) {
  const [y, m, d] = String(date).slice(0, 10).split("-").map(Number);
  const t = new Date();
  return y === t.getFullYear() && m - 1 === t.getMonth() && d === t.getDate();
}

function isOverdueDate(date) {
  const [y, m, d] = String(date).slice(0, 10).split("-").map(Number);
  const due = new Date(y, m - 1, d);
  const t = new Date();
  t.setHours(0, 0, 0, 0);
  return due < t;
}

function progressOf(task) {
  if (task.column?.type === "done") return 100;
  const subs = task.subtasks;
  if (Array.isArray(subs) && subs.length > 0) {
    const done = subs.filter((s) => s.done).length;
    return Math.max(5, Math.min(95, Math.round((done / subs.length) * 100)));
  }
  const ty = task.column?.type;
  if (ty === "in_progress") return 55;
  if (ty === "todo") return 25;
  return 40;
}

function GanttView({ board, onOpenTask, filters = {} }) {
  const [range, setRange] = useState("month");
  const scrollRef = useRef(null);
  const autoScrolled = useRef(false);
  const isNarrow = useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia("(max-width: 639px)");
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia("(max-width: 639px)").matches,
    () => false
  );
  const LEFT = isNarrow ? 140 : 340;
  const TASK_H = 64;

  const hasFilters = (filters.labelIds?.length || 0) > 0 || !!filters.assigneeId || !!filters.dueFrom || !!filters.dueTo || (filters.columnIds?.length || 0) > 0 || !!filters.priority;

  const allTasks = board.columns.flatMap((col) =>
    col.tasks
      .filter((task) => !hasFilters || taskMatchesFilters(task, filters))
      .map((task) => ({ ...task, column: col }))
  );

  const dated = allTasks.filter((t) => t.startDate || t.dueDate);

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  let rangeStart, rangeEnd;
  if (range === "week") {
    const day = today.getDay();
    const monOffset = day === 0 ? -6 : 1 - day;
    rangeStart = new Date(today);
    rangeStart.setDate(today.getDate() + monOffset);
    rangeEnd = new Date(rangeStart);
    rangeEnd.setDate(rangeStart.getDate() + 6);
  } else {
    rangeStart = new Date(today.getFullYear(), today.getMonth(), 1);
    rangeEnd = new Date(today.getFullYear(), today.getMonth() + 1, 0);
  }

  for (const t of dated) {
    const s = t.startDate ? new Date(t.startDate) : null;
    const e = t.dueDate ? new Date(t.dueDate) : null;
    if (s && s < rangeStart) rangeStart = new Date(s);
    if (e && e > rangeEnd) rangeEnd = new Date(e);
  }
  rangeStart.setDate(rangeStart.getDate() - 1);
  rangeEnd.setDate(rangeEnd.getDate() + 1);

  const totalDays = Math.round((rangeEnd - rangeStart) / 86400000) + 1;
  const dayWidth = range === "week" ? 104 : 42;
  const gridWidth = totalDays * dayWidth;

  const days = [];
  for (let i = 0; i < totalDays; i++) {
    const d = new Date(rangeStart);
    d.setDate(rangeStart.getDate() + i);
    days.push(d);
  }

  const isSameDay = (a, b) =>
    a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

  function dayOffset(dateStr) {
    const [y, m, d] = dateStr.slice(0, 10).split("-").map(Number);
    const dt = new Date(y, m - 1, d);
    return Math.round((dt - rangeStart) / 86400000);
  }

  const weekSegs = [];
  for (const d of days) {
    const dow = (d.getDay() + 6) % 7;
    const last = weekSegs[weekSegs.length - 1];
    if (!last || dow === 0)
      weekSegs.push({
        span: 1,
        start: `${d.toLocaleDateString("en-US", { month: "short" })} ${d.getDate()}`,
      });
    else last.span += 1;
  }

  const byColumn = new Map();
  for (const t of dated) {
    if (!byColumn.has(t.column.id)) byColumn.set(t.column.id, []);
    byColumn.get(t.column.id).push(t);
  }
  for (const list of byColumn.values()) {
    list.sort((a, b) => {
      const aS = a.startDate ? new Date(a.startDate).getTime() : Infinity;
      const bS = b.startDate ? new Date(b.startDate).getTime() : Infinity;
      if (aS !== bS) return aS - bS;
      const aD = a.dueDate ? new Date(a.dueDate).getTime() : Infinity;
      const bD = b.dueDate ? new Date(b.dueDate).getTime() : Infinity;
      return aD - bD;
    });
  }

  const items = [];
  let cursorY = 0;
  for (const col of board.columns) {
    const list = byColumn.get(col.id);
    if (!list || list.length === 0) continue;
    for (const t of list) {
      items.push({ type: "task", task: t, y: cursorY });
      cursorY += TASK_H;
    }
  }
  const totalH = cursorY;

  const geo = new Map();
  for (const it of items) {
    if (it.type !== "task") continue;
    const t = it.task;
    const sOff = t.startDate ? dayOffset(t.startDate) : null;
    const eOff = t.dueDate ? dayOffset(t.dueDate) : null;
    let left, width, hasBar;
    if (sOff !== null && eOff !== null) {
      left = Math.min(sOff, eOff);
      width = Math.max(Math.abs(eOff - sOff) + 1, 2);
      hasBar = true;
    } else if (eOff !== null) {
      left = eOff;
      width = 2;
      hasBar = false;
    } else {
      left = sOff;
      width = 2;
      hasBar = false;
    }
    geo.set(t.id, {
      x1: left * dayWidth + 3,
      x2: (left + width) * dayWidth - 3,
      y: it.y + TASK_H / 2,
      left,
      width,
      hasBar,
    });
  }

  const connectors = [];
  for (const it of items) {
    if (it.type !== "task") continue;
    const t = it.task;
    if (!t.blockedBy?.length) continue;
    const to = geo.get(t.id);
    if (!to) continue;
    for (const dep of t.blockedBy) {
      const from = geo.get(dep.id);
      if (!from) continue;
      const x1 = from.x2;
      const y1 = from.y;
      const x2 = to.x1;
      const y2 = to.y;
      const midX = Math.max(x1 + 10, Math.min(x2 - 10, x1 + Math.max(12, (x2 - x1) / 2)));
      connectors.push({ key: `${dep.id}-${t.id}`, d: `M ${x1} ${y1} H ${midX} V ${y2} H ${x2 - 6}` });
    }
  }

  const todayOff = Math.round((today.getTime() - rangeStart.getTime()) / 86400000);
  const todayVisible = todayOff >= 0 && todayOff < totalDays;

  const scrollToToday = () => {
    const el = scrollRef.current;
    if (!el || !todayVisible) return;
    el.scrollTo({
      left: Math.max(0, LEFT + todayOff * dayWidth + dayWidth / 2 - el.clientWidth / 2),
      behavior: "smooth",
    });
  };

  useEffect(() => {
    if (autoScrolled.current || !scrollRef.current || !todayVisible) return;
    autoScrolled.current = true;
    const el = scrollRef.current;
    el.scrollLeft = Math.max(0, LEFT + todayOff * dayWidth - el.clientWidth * 0.4);
  }, [todayVisible, todayOff, dayWidth, LEFT]);

  const fmtShort = (s) => {
    const [y, m, d] = s.slice(0, 10).split("-").map(Number);
    return new Date(y, m - 1, d).toLocaleDateString("en-US", { month: "short", day: "numeric" });
  };
  const rangeLabel = (t) => {
    if (t.startDate && t.dueDate) return `${fmtShort(t.startDate)} – ${fmtShort(t.dueDate)}`;
    if (t.dueDate) return fmtShort(t.dueDate);
    return fmtShort(t.startDate);
  };

  return (
    <div className="flex flex-1 flex-col gap-4">
      {/* Controls */}
      <div className="flex flex-wrap items-center justify-end gap-3">
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-0.5 rounded-xl border border-line bg-card p-1">
            <button
              onClick={() => setRange("week")}
              className={`rounded-lg px-4 py-1.5 text-[12px] font-semibold transition-colors ${range === "week" ? "bg-brand text-white shadow-sm" : "text-muted hover:text-ink"
                }`}
            >
              Week
            </button>
            <button
              onClick={() => setRange("month")}
              className={`rounded-lg px-4 py-1.5 text-[12px] font-semibold transition-colors ${range === "month" ? "bg-brand text-white shadow-sm" : "text-muted hover:text-ink"
                }`}
            >
              Month
            </button>
          </div>
          <button
            onClick={scrollToToday}
            className="flex items-center gap-1.5 rounded-xl border border-brand/40 bg-card px-3.5 py-2 text-[12px] font-semibold text-brand transition-colors hover:bg-brand/5"
          >
            <CalendarDays size={14} />
            Today
          </button>
        </div>
      </div>

      {/* Timeline card */}
      <div ref={scrollRef} className="overflow-x-auto rounded-2xl border border-line bg-card shadow-sm">
        <div style={{ minWidth: gridWidth + LEFT }}>
          {/* Two-tier header */}
          <div className="flex border-b border-line">
            <div
              className="sticky left-0 z-30 flex flex-shrink-0 border-r border-line bg-card"
              style={{ width: LEFT }}
            >
              <span className="flex min-w-0 flex-1 items-center px-3.5 text-[12px] font-semibold text-muted sm:px-5">
                Task
              </span>
              <span className="hidden w-[96px] items-center text-[12px] font-semibold text-muted sm:flex">
                Assignee
              </span>
              <span className="hidden w-[124px] items-center pr-4 text-[12px] font-semibold text-muted sm:flex">
                Status
              </span>
            </div>
            <div className="relative" style={{ width: gridWidth }}>
              {todayVisible && (
                <div
                  className="absolute top-1.5 z-30 -translate-x-1/2 rounded-md bg-brand px-2 py-0.5 text-[9px] font-bold text-white shadow-sm"
                  style={{ left: todayOff * dayWidth + dayWidth / 2 }}
                >
                  Today
                </div>
              )}
              <div className="flex border-b border-line/60">
                {weekSegs.map((seg) => {
                  const w = seg.span * dayWidth;
                  const label = w >= 58 ? seg.start : "";
                  return (
                    <div
                      key={seg.start}
                      className="flex-shrink-0 overflow-hidden whitespace-nowrap border-r border-line/60 px-3 py-2 text-[12px] font-bold text-ink"
                      style={{ width: w }}
                    >
                      {label}
                    </div>
                  );
                })}
              </div>
              <div className="flex">
                {days.map((d, i) => {
                  const isToday = isSameDay(d, today);
                  const isWeekend = d.getDay() === 0 || d.getDay() === 6;
                  const letter = ["M", "T", "W", "T", "F", "S", "S"][(d.getDay() + 6) % 7];
                  return (
                    <div
                      key={i}
                      className={`flex flex-shrink-0 items-center justify-center border-r border-line/50 py-2 ${isWeekend ? "bg-[#F6F7F9] dark:bg-[#080808]" : ""
                        } ${isToday ? "bg-brand/5" : ""}`}
                      style={{ width: dayWidth }}
                    >
                      <span className={`text-[11px] font-bold ${isToday ? "text-brand" : "text-muted"}`}>
                        {letter}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Rows + overlays */}
          <div className="relative" style={{ height: totalH }}>
            {todayVisible && (
              <div
                className="pointer-events-none absolute top-0 z-10 w-[2px] bg-brand"
                style={{ left: LEFT + todayOff * dayWidth + dayWidth / 2 - 1, height: totalH }}
              />
            )}

            {items.map((it) => {
              const task = it.task;
              const g = geo.get(task.id);
              const colColor = task.column?.color || "#6B7280";
              const isDone = task.column?.type === "done";
              const isOverdue = task.dueDate && isOverdueDate(task.dueDate) && !isDone;
              const pct = progressOf(task);
              const barColor = isOverdue ? "#DC2626" : colColor;

              return (
                <div
                  key={task.id}
                  className="group absolute left-0 right-0 flex border-b border-line/50"
                  style={{ top: it.y, height: TASK_H }}
                >
                  {/* Left panel */}
                  <div
                    className="sticky left-0 z-20 flex flex-shrink-0 cursor-pointer border-r border-line bg-card transition-colors group-hover:bg-surface/60"
                    style={{ width: LEFT }}
                    onClick={() => onOpenTask?.(task.id)}
                  >
                    <span
                      className="flex min-w-0 flex-1 items-center truncate px-3.5 text-[12.5px] font-semibold text-ink sm:px-5"
                      title={task.title}
                    >
                      {task.title}
                    </span>
                    <span className="hidden w-[96px] items-center gap-1.5 sm:flex">
                      {task.assignee ? (
                        <>
                          <span
                            style={task.assignee.avatar?.startsWith("#") ? { backgroundColor: task.assignee.avatar, color: "#fff" } : {}}
                            className="flex h-5 w-5 flex-shrink-0 items-center justify-center overflow-hidden rounded-full bg-blue-100 text-[8.5px] font-bold text-brand"
                            title={task.assignee.name || task.assignee.email}
                          >
                            {task.assignee.avatar && !task.assignee.avatar.startsWith("#") ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={task.assignee.avatar} alt="" className="h-full w-full object-cover" />
                            ) : (
                              task.assignee.name?.charAt(0)?.toUpperCase() ||
                              task.assignee.email?.charAt(0)?.toUpperCase() ||
                              "?"
                            )}
                          </span>
                          <span className="truncate text-[11.5px] text-ink">
                            {(task.assignee.name || task.assignee.email || "").split(/[\s@]/)[0]}
                          </span>
                        </>
                      ) : (
                        <span className="text-[11.5px] text-muted">?</span>
                      )}
                    </span>
                    <span className="hidden w-[124px] items-center pr-4 sm:flex">
                      <span
                        className="inline-flex max-w-full items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold"
                        style={{ backgroundColor: `${task.column?.color || "#6B7280"}1F`, color: task.column?.color || "#6B7280" }}
                      >
                        <span
                          className="h-1.5 w-1.5 flex-shrink-0 rounded-full"
                          style={{ backgroundColor: task.column?.color || "#6B7280" }}
                        />
                        <span className="truncate">{task.column?.name}</span>
                      </span>
                    </span>
                  </div>

                  {/* Timeline cells */}
                  <div className="relative flex" style={{ width: gridWidth }}>
                    {days.map((d, i) => {
                      const isWeekend = d.getDay() === 0 || d.getDay() === 6;
                      const isToday = isSameDay(d, today);
                      return (
                        <div
                          key={i}
                          className={`flex-shrink-0 border-r border-line/40 ${isWeekend ? "bg-[#F8F9FB] dark:bg-[#070707]" : ""
                            } ${isToday ? "bg-brand/[0.04]" : ""}`}
                          style={{ width: dayWidth }}
                        />
                      );
                    })}

                    {/* Bar */}
                    {g.hasBar ? (
                      <div
                        className={`absolute top-1/2 flex h-11 -translate-y-1/2 cursor-pointer flex-col justify-center rounded-xl px-2.5 transition-shadow hover:shadow-md ${isDone ? "opacity-50" : ""
                          } ${isOverdue ? "ring-1 ring-red-300" : ""}`}
                        style={{
                          left: g.left * dayWidth + 2,
                          width: Math.max(g.width * dayWidth - 4, 44),
                          backgroundColor: `${barColor}1A`,
                        }}
                        title={`${task.title} · ${rangeLabel(task)} · ${pct}%`}
                        onClick={() => onOpenTask?.(task.id)}
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="truncate text-[10px] font-semibold" style={{ color: barColor }}>
                            {rangeLabel(task)}
                          </span>
                          <span className="flex-shrink-0 text-[10px] font-bold" style={{ color: barColor }}>
                            {pct}%
                          </span>
                        </div>
                        <div className="mt-1 h-1.5 overflow-hidden rounded-full" style={{ backgroundColor: `${barColor}33` }}>
                          <div
                            className="h-full rounded-full transition-all"
                            style={{ width: `${pct}%`, backgroundColor: barColor }}
                          />
                        </div>
                      </div>
                    ) : (
                      <div
                        className="absolute top-1/2 z-[5] flex cursor-pointer flex-col items-center"
                        style={{
                          left: g.left * dayWidth + dayWidth / 2,
                          transform: "translate(-50%, -50%)",
                        }}
                        title={`${task.title} · ${rangeLabel(task)}`}
                        onClick={() => onOpenTask?.(task.id)}
                      >
                        <span
                          className="h-3.5 w-3.5 rotate-45 rounded-[3px]"
                          style={{ backgroundColor: barColor, opacity: isDone ? 0.5 : 1 }}
                        />
                        <span className="mt-1.5 max-w-[130px] truncate text-[10.5px] font-bold text-ink">
                          {task.title}
                        </span>
                        <span className="text-[10px] text-muted">{rangeLabel(task)}</span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {/* Dependency connectors overlay */}
            <svg
              className="pointer-events-none absolute left-0 top-0 z-[15]"
              width={LEFT + gridWidth}
              height={totalH}
            >
              <defs>
                <marker id="gantt-arrow" markerWidth="7" markerHeight="7" refX="5" refY="3.5" orient="auto">
                  <path d="M0,0 L6,3.5 L0,7 z" fill="#94A3B8" />
                </marker>
              </defs>
              {connectors.map((c) => (
                <path
                  key={c.key}
                  d={c.d}
                  fill="none"
                  stroke="#94A3B8"
                  strokeWidth="1.5"
                  markerEnd="url(#gantt-arrow)"
                  transform={`translate(${LEFT},0)`}
                />
              ))}
            </svg>
          </div>

          {dated.length === 0 && (
            <div className="px-6 py-10 text-center text-[12px] text-muted">
              No tasks with dates. Set a start or due date on a task to see it here.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function toInputDate(value) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function CalendarView({
  board,
  onOpenTask,
  filters = {},
  canEdit = false,
  canCreate = false,
  onCreateOnDay,
  onDropOnDay,
}) {
  const today = new Date();
  const [month, setMonth] = useState(
    () => new Date(today.getFullYear(), today.getMonth(), 1)
  );
  const [dragTaskId, setDragTaskId] = useState(null);
  const [dragOverDay, setDragOverDay] = useState(null);
  const dragTaskIdRef = useRef(null);

  const year = month.getFullYear();
  const monthIndex = month.getMonth();
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const leadingBlanks = (new Date(year, monthIndex, 1).getDay() + 6) % 7;

  const hasFilters = (filters.labelIds?.length || 0) > 0 || !!filters.assigneeId || !!filters.dueFrom || !!filters.dueTo || (filters.columnIds?.length || 0) > 0 || !!filters.priority;

  const byDay = {};
  const overdue = [];

  board.columns.forEach((col) => {
    col.tasks
      .filter((task) => !hasFilters || taskMatchesFilters(task, filters))
      .forEach((task) => {
        const entry = { ...task, column: col };
        if (!task.dueDate) return;
        const d = new Date(task.dueDate);
        if (d.getFullYear() === year && d.getMonth() === monthIndex) {
          const day = d.getDate();
          (byDay[day] = byDay[day] || []).push(entry);
        } else if (d < today && col.type !== "done") {
          overdue.push(entry);
        }
      });
  });

  const monthLabel = month.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  const isSameDay = (d) =>
    d.getFullYear() === today.getFullYear() &&
    d.getMonth() === today.getMonth() &&
    d.getDate() === today.getDate();

  const shiftMonth = (delta) =>
    setMonth(new Date(year, monthIndex + delta, 1));

  function dayToIso(day) {
    const y = year;
    const m = String(monthIndex + 1).padStart(2, "0");
    const d = String(day).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  return (
    <div className="flex flex-1 flex-col gap-4">
      {/* Month navigation */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <button
            onClick={() => shiftMonth(-1)}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-card text-muted transition-colors hover:bg-surface hover:text-ink"
          >
            <ChevronLeft size={15} />
          </button>
          <button
            onClick={() => shiftMonth(1)}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-card text-muted transition-colors hover:bg-surface hover:text-ink"
          >
            <ChevronRight size={15} />
          </button>
          <h2 className="ml-1 text-[15px] font-semibold text-ink">{monthLabel}</h2>
        </div>
        <button
          onClick={() => setMonth(new Date(today.getFullYear(), today.getMonth(), 1))}
          className="flex h-8 items-center rounded-lg border border-line bg-card px-3 text-[12px] font-medium text-muted transition-colors hover:bg-surface hover:text-ink"
        >
          Today
        </button>
      </div>

      {/* Weekday header + day grid scroll together so cells stay drag-friendly on phones */}
      <div className="overflow-x-auto pb-1">
        <div className="min-w-[720px]">
          <div className="grid grid-cols-7 gap-px overflow-hidden rounded-t-xl border border-line bg-line">
            {WEEKDAYS.map((day) => (
              <div key={day} className="bg-surface px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-muted">
                {day}
              </div>
            ))}
          </div>

          {/* Day grid */}
          <div className="grid grid-cols-7 gap-px overflow-hidden rounded-b-xl border border-t-0 border-line bg-line">
            {Array.from({ length: leadingBlanks }).map((_, i) => (
              <div key={`blank-${i}`} className="min-h-[110px] bg-[#FAFAFA] dark:bg-[#050505]" />
            ))}
            {Array.from({ length: daysInMonth }).map((_, i) => {
              const day = i + 1;
              const tasks = byDay[day] || [];
              const todayCell = isSameDay(new Date(year, monthIndex, day));
              const iso = dayToIso(day);
              const isDropTarget = dragOverDay === day;
              return (
                <div
                  key={day}
                  className={`group/cell relative flex min-h-[110px] flex-col gap-1.5 p-2 transition-colors ${isDropTarget ? "bg-brand/5 ring-2 ring-inset ring-brand/30" : "bg-card"
                    } ${canCreate ? "cursor-pointer" : ""}`}
                  onClick={(e) => {
                    if (!canCreate || !onCreateOnDay) return;
                    if (e.target.closest("[data-task-chip]")) return;
                    onCreateOnDay(iso);
                  }}
                  onDragOver={(e) => {
                    if (!canEdit) return;
                    e.preventDefault();
                    e.dataTransfer.dropEffect = "move";
                    if (dragTaskIdRef.current) setDragOverDay(day);
                  }}
                  onDragLeave={() => {
                    if (dragOverDay === day) setDragOverDay(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragOverDay(null);
                    const taskId =
                      e.dataTransfer.getData("text/plain") ||
                      e.dataTransfer.getData("text/task-id") ||
                      dragTaskIdRef.current;
                    dragTaskIdRef.current = null;
                    setDragTaskId(null);
                    if (canEdit && taskId && onDropOnDay) onDropOnDay(taskId, iso);
                  }}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`flex h-6 w-6 items-center justify-center rounded-full text-[12px] font-medium ${todayCell ? "bg-brand text-white" : "text-muted"
                        }`}
                    >
                      {day}
                    </span>
                    {canCreate && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onCreateOnDay?.(iso);
                        }}
                        className="flex h-5 w-5 items-center justify-center rounded-md text-muted opacity-0 transition-opacity hover:bg-surface hover:text-ink group-hover/cell:opacity-100"
                        aria-label="Add task on this day"
                      >
                        <Plus size={12} />
                      </button>
                    )}
                  </div>
                  {tasks.map((task) => {
                    const t0 = new Date();
                    const todayStr = `${t0.getFullYear()}-${String(t0.getMonth() + 1).padStart(2, "0")}-${String(t0.getDate()).padStart(2, "0")}`;
                    const chipOverdue = task.column?.type !== "done" && iso < todayStr;
                    return (
                      <div
                        key={task.id}
                        data-task-chip
                        draggable={canEdit}
                        onDragStart={(e) => {
                          if (!canEdit) return;
                          e.dataTransfer.setData("text/plain", task.id);
                          e.dataTransfer.setData("text/task-id", task.id);
                          e.dataTransfer.effectAllowed = "move";
                          dragTaskIdRef.current = task.id;
                          setDragTaskId(task.id);
                        }}
                        onDragEnd={() => {
                          dragTaskIdRef.current = null;
                          setDragTaskId(null);
                          setDragOverDay(null);
                        }}
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenTask(task.id);
                        }}
                        title={`${task.title} · ${task.column.name}${chipOverdue ? " · Overdue" : ""}${canEdit ? " · drag to reschedule" : ""}`}
                        className={`flex items-center gap-1.5 rounded-md border px-2 py-1 shadow-sm transition-shadow hover:shadow-md ${chipOverdue ? "border-red-200 bg-red-50" : "border-line bg-card"
                          } ${canEdit ? "cursor-grab active:cursor-grabbing" : "cursor-pointer"} ${dragTaskId === task.id ? "opacity-50" : ""}`}
                      >
                        <span
                          className="h-1.5 w-1.5 flex-shrink-0 rounded-full"
                          style={{ backgroundColor: task.column.color }}
                        />
                        <span className={`truncate text-[11px] font-medium ${chipOverdue ? "text-red-700" : "text-ink"}`}>
                          {task.title}
                        </span>
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Overdue */}
      {overdue.length > 0 && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {overdue.length > 0 && (
            <div className="rounded-xl border border-red-100 bg-red-50/50 p-4">
              <p className="text-[12px] font-semibold uppercase tracking-wider text-red-500">
                Overdue · {overdue.length}
              </p>
              <div className="mt-2 flex flex-col gap-1.5">
                {overdue.slice(0, 6).map((task) => (
                  <div
                    key={task.id}
                    data-task-chip
                    draggable={canEdit}
                    onDragStart={(e) => {
                      if (!canEdit) return;
                      e.dataTransfer.setData("text/plain", task.id);
                      e.dataTransfer.setData("text/task-id", task.id);
                      e.dataTransfer.effectAllowed = "move";
                      dragTaskIdRef.current = task.id;
                      setDragTaskId(task.id);
                    }}
                    onDragEnd={() => {
                      dragTaskIdRef.current = null;
                      setDragTaskId(null);
                    }}
                    onClick={() => onOpenTask(task.id)}
                    className={`flex items-center gap-2 text-[13px] ${canEdit ? "cursor-grab" : "cursor-pointer"}`}
                  >
                    <span className="h-1.5 w-1.5 flex-shrink-0 rounded-full" style={{ backgroundColor: task.column.color }} />
                    <span className="truncate text-ink">{task.title}</span>
                    <span className="ml-auto flex-shrink-0 text-[11px] text-red-500">
                      {new Date(task.dueDate).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                    </span>
                  </div>
                ))}
                {overdue.length > 6 && (
                  <p className="text-[12px] text-muted">+{overdue.length - 6} more</p>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function ListView({ board, members = [], filters = {}, sortBy = "manual", sortDir = "asc", canEditTask, onOpenTask, onPatchTask }) {
  const hasFilters = (filters.labelIds?.length || 0) > 0 || !!filters.assigneeId || !!filters.dueFrom || !!filters.dueTo || (filters.columnIds?.length || 0) > 0 || !!filters.priority;
  const rows = sortTasks(
    board.columns.flatMap((col) =>
      col.tasks
        .filter((task) => !hasFilters || taskMatchesFilters(task, filters))
        .map((task) => ({ task, col }))
    ),
    sortBy,
    sortDir
  );

  return (
    <div className="overflow-x-auto rounded-xl border border-line bg-card">
      <table className="w-full min-w-[720px]">
        <thead>
          <tr className="border-b border-line bg-surface text-left">
            <th className="px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted">Task</th>
            <th className="px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted">Status</th>
            <th className="px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted">Priority</th>
            <th className="px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted">Due</th>
            <th className="px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted">Assignee</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ task, col }) => {
            const canEdit = canEditTask(task);
            const isOverdue = col.type !== "done" && !!task.dueDate && isOverdueDate(task.dueDate);
            return (
              <tr
                key={task.id}
                className={`border-b border-line last:border-0 ${isOverdue ? "bg-red-50/70 hover:bg-red-50" : "hover:bg-surface/60"
                  }`}
              >
                {/* Title (inline edit) */}
                <td className="px-3 py-2">
                  <InlineTitleCell
                    task={task}
                    canEdit={canEdit}
                    onSave={(title) => onPatchTask(task.id, { title })}
                    onOpen={() => onOpenTask(task.id)}
                  />
                </td>

                {/* Status (column select) */}
                <td className="px-3 py-2">
                  <CustomDropdown
                    compact
                    disabled={!canEdit}
                    value={col.id}
                    options={board.columns.map((c) => ({
                      id: c.id,
                      name: c.name,
                      color: c.color,
                    }))}
                    onChange={(columnId) => onPatchTask(task.id, { columnId }, { moveToColumn: columnId })}
                    renderLeading={(opt) => (
                      <span className="h-2 w-2 flex-shrink-0 rounded-full" style={{ backgroundColor: opt.color }} />
                    )}
                  />
                </td>

                {/* Priority select */}
                <td className="px-3 py-2">
                  <PrioritySelectCell
                    value={task.priority || "none"}
                    canEdit={canEdit}
                    onChange={(priority) => onPatchTask(task.id, { priority })}
                  />
                </td>

                {/* Due date */}
                <td className="px-3 py-2">
                  <div className="flex flex-nowrap items-center gap-1.5">
                    <DatePicker
                      compact
                      value={toInputDate(task.dueDate)}
                      onChange={(iso) => {
                        if (!canEdit) return;
                        onPatchTask(task.id, { dueDate: iso || null });
                      }}
                    />
                    {isOverdue && (
                      <span className="flex-shrink-0 whitespace-nowrap rounded-full bg-red-100 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-red-700">
                        Overdue
                      </span>
                    )}
                  </div>
                </td>

                {/* Assignee */}
                <td className="px-3 py-2">
                  <AssigneeSelectCell
                    task={task}
                    members={members}
                    canEdit={canEdit}
                    onChange={(assigneeId) => onPatchTask(task.id, { assigneeId: assigneeId || null })}
                  />
                </td>
              </tr>
            );
          })}
          {rows.length === 0 && (
            <tr>
              <td colSpan={5} className="px-3 py-10 text-center text-[13px] text-muted">
                No tasks match the current filters.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

function InlineTitleCell({ task, canEdit, onSave, onOpen }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(task.title);
  const inputRef = useRef(null);

  useEffect(() => {
    (async () => {
      await Promise.resolve(); // yield so setState is not synchronous within the effect
      if (!editing) setValue(task.title);
    })();
  }, [task.title, editing]);

  useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editing]);

  function commit() {
    const next = value.trim();
    setEditing(false);
    if (!next || next === task.title) {
      setValue(task.title);
      return;
    }
    onSave(next);
  }

  if (editing) {
    return (
      <input
        ref={inputRef}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") commit();
          if (e.key === "Escape") {
            setValue(task.title);
            setEditing(false);
          }
        }}
        className="w-full rounded-lg border border-brand/40 bg-card px-2 py-1.5 text-[13px] font-medium text-ink focus:outline-none focus:ring-2 focus:ring-brand/20"
      />
    );
  }

  return (
    <button
      type="button"
      onClick={() => (canEdit ? setEditing(true) : onOpen())}
      onDoubleClick={() => canEdit && setEditing(true)}
      className={`block w-full truncate rounded-lg px-2 py-1.5 text-left text-[13px] font-medium text-ink ${canEdit
          ? "cursor-text hover:bg-card hover:ring-1 hover:ring-line"
          : "cursor-pointer hover:underline"
        }`}
      title={canEdit ? "Click to edit" : task.title}
    >
      {task.title}
    </button>
  );
}

function PrioritySelectCell({ value, canEdit, onChange }) {
  return (
    <CustomDropdown
      compact
      disabled={!canEdit}
      value={value}
      options={PRIORITIES}
      onChange={onChange}
      renderLeading={(opt) =>
        opt.color ? (
          <span className="h-2 w-2 flex-shrink-0 rounded-full" style={{ backgroundColor: opt.color }} />
        ) : (
          <Flag size={11} className="flex-shrink-0 text-muted" />
        )
      }
    />
  );
}

function AssigneeSelectCell({ task, members, canEdit, onChange }) {
  return (
    <AssigneeDropdown
      compact
      disabled={!canEdit || members.length === 0}
      members={members}
      value={task.assignee?.id || ""}
      onChange={onChange}
    />
  );
}

export default function BoardView({ boardId, workspaceId, workspaceRole, canCreateTask = true, currentUserId = null, focusMode = false, setFocusMode, boards = [], onSelectBoard, onBoardsRefresh }) {
  const searchParams = useSearchParams();
  const [board, setBoard] = useState(null);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState("kanban");
  const [showAddTask, setShowAddTask] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [addTaskColumn, setAddTaskColumn] = useState(null);
  const [addTaskDueDate, setAddTaskDueDate] = useState("");
  const [focusMenu, setFocusMenu] = useState(null);
  const [activeTask, setActiveTask] = useState(null);
  const [detailTaskId, setDetailTaskId] = useState(null);
  const pendingTaskIdRef = useRef(null);
  const initialTaskRef = useRef(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [activeLabelIds, setActiveLabelIds] = useState([]);
  const [filterAssigneeId, setFilterAssigneeId] = useState("");
  const [filterDueFrom, setFilterDueFrom] = useState("");
  const [filterDueTo, setFilterDueTo] = useState("");
  const [filterColumnIds, setFilterColumnIds] = useState([]);
  const [filterPriority, setFilterPriority] = useState("");
  const [filterSprintId, setFilterSprintId] = useState("");
  const [sprintMenuOpen, setSprintMenuOpen] = useState(false);
  const [sprintModalOpen, setSprintModalOpen] = useState(false);
  const sprintMenuRef = useRef(null);
  const [sortBy, setSortBy] = useState("manual");
  const [sortDir, setSortDir] = useState("asc");
  const [savedViews, setSavedViews] = useState([]);
  const [viewsOpen, setViewsOpen] = useState(false);
  const [viewNameInput, setViewNameInput] = useState("");
  const [savingView, setSavingView] = useState(false);
  const viewsMenuRef = useRef(null);
  const urlInitRef = useRef(false);
  const syncSkippedRef = useRef(false);
  const [labelManagerOpen, setLabelManagerOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [addColumnOpen, setAddColumnOpen] = useState(false);
  const [newColumnName, setNewColumnName] = useState("");
  const [newColumnColor, setNewColumnColor] = useState("#6B7280");
  const [collapsedCols, setCollapsedCols] = useState({});
  const [toast, setToast] = useState(null);
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [bulkAction, setBulkAction] = useState(null); // "move" | "priority" | "assignee" | null
  const [bulkBusy, setBulkBusy] = useState(false);
  const [moreViewsOpen, setMoreViewsOpen] = useState(false);
  const moreViewsRef = useRef(null);
  const pillRef = useRef(null);
  const filterRef = useRef(null);
  const filterMenuRef = useRef(null);
  const draggingRef = useRef(false);
  const startColumnIdRef = useRef(null);
  const refreshTimerRef = useRef(null);

  const canManageLabels = workspaceRole === "owner" || workspaceRole === "admin";
  const canManageColumns = workspaceRole === "owner" || workspaceRole === "admin" || workspaceRole === "editor";
  const canDeleteFullColumns = workspaceRole === "owner" || workspaceRole === "admin";

  const COLUMN_PALETTE = [
    "#6B7280", "#2563EB", "#16A34A", "#D97706", "#DC2626", "#7C3AED",
    "#0891B2", "#DB2777", "#65A30D", "#4F46E5", "#EA580C", "#0D9488",
  ];

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } })
  );

  const toggleFocus = useCallback(() => setFocusMode && setFocusMode(!focusMode), [focusMode, setFocusMode]);
  const exitFocus = () => setFocusMode && setFocusMode(false);

  const loadBoard = useCallback(async () => {
    if (!boardId) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/boards/${boardId}`);
      if (res.ok) {
        const data = await res.json();
        setBoard(data.board);
        if (data.members) setMembers(data.members);
      } else {
        setBoard(null);
      }
    } catch {
      setBoard(null);
    }
    setLoading(false);
  }, [boardId]);

  // Silent refresh for realtime: never flips the loading spinner, so open
  // modals and in-progress edits survive the update.
  const refreshBoard = useCallback(async () => {
    if (!boardId) return;
    try {
      const res = await fetch(`/api/boards/${boardId}`);
      if (res.ok) {
        const data = await res.json();
        setBoard(data.board);
        if (data.members) setMembers(data.members);
      } else if (res.status === 404) {
        // Board was deleted or access revoked
        setBoard(null);
      }
    } catch { }
  }, [boardId]);

  // Instantly apply a Pusher payload so remote edits show without a refetch.
  // Returns true if the payload was fully handled (no refetch needed).
  const applyBoardEvent = useCallback((data) => {
    if (!data) return false;

    // Full task create/update/move
    if (data.task && data.task.id && data.task.columnId) {
      const task = data.task;
      setBoard((prev) => {
        if (!prev) return prev;
        let found = false;
        const columns = prev.columns.map((col) => {
          const has = col.tasks.some((t) => t.id === task.id);
          if (col.id === task.columnId) {
            found = true;
            const without = col.tasks.filter((t) => t.id !== task.id);
            // Insert at payload position index when provided, else append
            const insertAt =
              typeof data.position === "number"
                ? Math.max(0, Math.min(data.position, without.length))
                : without.length;
            const tasks = [...without];
            tasks.splice(insertAt, 0, task);
            return { ...col, tasks };
          }
          if (has) {
            return { ...col, tasks: col.tasks.filter((t) => t.id !== task.id) };
          }
          return col;
        });
        if (!found) {
          // If the task was newly created in a column on this board
          const colExists = prev.columns.some((c) => c.id === task.columnId);
          if (colExists) {
            return {
              ...prev,
              columns: prev.columns.map((c) =>
                c.id === task.columnId ? { ...c, tasks: [...c.tasks, task] } : c
              ),
            };
          }
          return prev;
        }
        return { ...prev, columns };
      });
      return true;
    }

    // Task deleted
    if (data.deletedTaskId) {
      setBoard((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          columns: prev.columns.map((col) =>
            col.tasks.some((t) => t.id === data.deletedTaskId)
              ? { ...col, tasks: col.tasks.filter((t) => t.id !== data.deletedTaskId) }
              : col
          ),
        };
      });
      return true;
    }

    // Subtask ops: patch the task's subtasks array in place
    if (data.taskId && data.subtaskOp) {
      setBoard((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          columns: prev.columns.map((col) => {
            if (!col.tasks.some((t) => t.id === data.taskId)) return col;
            return {
              ...col,
              tasks: col.tasks.map((t) => {
                if (t.id !== data.taskId) return t;
                const subs = t.subtasks || [];
                if (data.subtaskOp === "added") {
                  return { ...t, subtasks: [...subs, data.subtask] };
                }
                if (data.subtaskOp === "updated" && data.subtask) {
                  return {
                    ...t,
                    subtasks: subs.map((s) => (s.id === data.subtask.id ? data.subtask : s)),
                  };
                }
                if (data.subtaskOp === "removed" && data.subtaskId) {
                  return { ...t, subtasks: subs.filter((s) => s.id !== data.subtaskId) };
                }
                return t;
              }),
            };
          }),
        };
      });
      return true;
    }

    return false;
  }, []);

  // Short debounce so bursts collapse; skip our own Pusher echo entirely
  // (we already refetch optimistically after each local mutation).
  // If the event carries an entity payload, patch instantly and schedule a
  // delayed reconcile refetch so ordering/positions settle without lag.
  const scheduleRefresh = useCallback((data) => {
    if (draggingRef.current) return;
    if (data?.actorId && currentUserId && data.actorId === currentUserId) return;

    if (applyBoardEvent(data)) {
      clearTimeout(refreshTimerRef.current);
      refreshTimerRef.current = setTimeout(() => {
        if (!draggingRef.current) refreshBoard();
      }, 1500);
      return;
    }

    clearTimeout(refreshTimerRef.current);
    refreshTimerRef.current = setTimeout(() => {
      if (!draggingRef.current) refreshBoard();
    }, 40);
  }, [refreshBoard, currentUserId, applyBoardEvent]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await Promise.resolve(); // yield so setState is not synchronous within the effect
      if (cancelled) return;
      await loadBoard();
    })();
    return () => { cancelled = true; };
  }, [loadBoard]);

  // Auto-sync GitHub every 30s while the board is open, and on window focus
  const shouldSyncGitHub = Boolean(board?.githubTarget || board?.columns?.some((c) => c.githubSync));
  const ghSyncingRef = useRef(false);

  const syncGitHub = useCallback(async () => {
    if (!shouldSyncGitHub || !workspaceId || !boardId || ghSyncingRef.current) return;
    ghSyncingRef.current = true;
    try {
      const res = await fetch("/api/github/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workspaceId, boardId }),
      });
      if (res.ok) {
        const data = await res.json();
        if ((data.created > 0 || data.updated > 0 || data.closed > 0) && !draggingRef.current) {
          refreshBoard();
        }
      }
    } catch { }
    ghSyncingRef.current = false;
  }, [shouldSyncGitHub, workspaceId, boardId, refreshBoard]);

  // Sync on load, on window focus, and poll periodically
  useEffect(() => {
    if (!shouldSyncGitHub) return;
    (async () => {
      await Promise.resolve(); // yield so the sync call is not synchronous within the effect
      syncGitHub();
    })();
    const interval = setInterval(syncGitHub, 30000);

    function onWindowFocus() {
      syncGitHub();
    }
    window.addEventListener("focus", onWindowFocus);

    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", onWindowFocus);
    };
  }, [shouldSyncGitHub, syncGitHub]);

  // Auto-sync Linear every 30s while the board is open, and on window focus
  const shouldSyncLinear = Boolean(board?.linearTarget || board?.columns?.some((c) => c.linearSync));
  const linearSyncingRef = useRef(false);

  const syncLinear = useCallback(async () => {
    if (!shouldSyncLinear || !workspaceId || !boardId || linearSyncingRef.current) return;
    linearSyncingRef.current = true;
    try {
      const res = await fetch("/api/linear/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workspaceId, boardId }),
      });
      if (res.ok) {
        const data = await res.json();
        if ((data.created > 0 || data.updated > 0 || data.closed > 0) && !draggingRef.current) {
          refreshBoard();
        }
      }
    } catch { }
    linearSyncingRef.current = false;
  }, [shouldSyncLinear, workspaceId, boardId, refreshBoard]);

  useEffect(() => {
    if (!shouldSyncLinear) return;
    (async () => {
      await Promise.resolve(); // yield so the sync call is not synchronous within the effect
      syncLinear();
    })();
    const interval = setInterval(syncLinear, 30000);
    function onWindowFocus() {
      syncLinear();
    }
    window.addEventListener("focus", onWindowFocus);
    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", onWindowFocus);
    };
  }, [shouldSyncLinear, syncLinear]);

  // Column collapse state: persisted per board in localStorage
  useEffect(() => {
    if (!boardId) return;
    (async () => {
      await Promise.resolve(); // yield so setState is not synchronous within the effect
      try {
        const raw = window.localStorage.getItem(`relay-collapsed-${boardId}`);
        setCollapsedCols(raw ? JSON.parse(raw) : {});
      } catch {
        setCollapsedCols({});
      }
    })();
  }, [boardId]);

  const toggleCollapse = useCallback((colId) => {
    setCollapsedCols((prev) => {
      const next = { ...prev, [colId]: !prev[colId] };
      try {
        if (boardId) window.localStorage.setItem(`relay-collapsed-${boardId}`, JSON.stringify(next));
      } catch { }
      return next;
    });
  }, [boardId]);

  // Close More-views dropdown on outside click
  useEffect(() => {
    if (!moreViewsOpen) return;
    function handleClick(e) {
      if (moreViewsRef.current && !moreViewsRef.current.contains(e.target)) {
        setMoreViewsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [moreViewsOpen]);

  // Live updates from other tabs / teammates on this board
  useEffect(() => {
    if (!boardId) return;
    const unsub = subscribeChannel(`private-board-${boardId}`, "board:changed", scheduleRefresh);
    return () => {
      clearTimeout(refreshTimerRef.current);
      unsub();
    };
  }, [boardId, scheduleRefresh]);

  // Open a pending task once its board has loaded (cross-board search navigation)
  useEffect(() => {
    if (!board || !pendingTaskIdRef.current) return;
    const found = board.columns.some((c) => c.tasks.some((t) => t.id === pendingTaskIdRef.current));
    if (found) {
      setDetailTaskId(pendingTaskIdRef.current);
      pendingTaskIdRef.current = null;
    }
  }, [board]);

  // Permalink: open task from ?task= once the board loads
  useEffect(() => {
    if (!board || initialTaskRef.current) return;
    const t = searchParams.get("task");
    if (t) {
      initialTaskRef.current = true;
      const found = board.columns.some((c) => c.tasks.some((x) => x.id === t));
      if (found) {
        (async () => {
          await Promise.resolve(); // yield so setState is not synchronous within the effect
          setDetailTaskId(t);
        })();
      } else if (pendingTaskIdRef.current === null) pendingTaskIdRef.current = null;
    } else {
      initialTaskRef.current = true;
    }
  }, [board, searchParams]);

  // Permalink: keep ?task= in sync with the open modal
  useEffect(() => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (detailTaskId) url.searchParams.set("task", detailTaskId);
    else url.searchParams.delete("task");
    window.history.replaceState(null, "", url);
  }, [detailTaskId]);

  useEffect(() => {
    function handleRefresh() { loadBoard(); }
    window.addEventListener("boards:refresh", handleRefresh);
    window.addEventListener("relay:board-refresh", handleRefresh);

    function handleViewSwitch(e) {
      if (e.detail?.view) setView(e.detail.view);
    }
    window.addEventListener("relay:board-view-switch", handleViewSwitch);

    function handleFilterFocus() {
      setFilterOpen((prev) => !prev);
    }
    window.addEventListener("relay:board-filter-focus", handleFilterFocus);

    function handleZenToggle() {
      toggleFocus();
    }
    window.addEventListener("relay:board-zen-toggle", handleZenToggle);

    function handleOpenNewTask() {
      setAddTaskColumn(board?.columns?.[0]?.id || null);
      setShowAddTask(true);
    }
    window.addEventListener("relay:open-new-task", handleOpenNewTask);

    function handleOpenExport() {
      setExportModalOpen(true);
    }
    window.addEventListener("relay:export-board", handleOpenExport);

    return () => {
      window.removeEventListener("boards:refresh", handleRefresh);
      window.removeEventListener("relay:board-refresh", handleRefresh);
      window.removeEventListener("relay:board-view-switch", handleViewSwitch);
      window.removeEventListener("relay:board-filter-focus", handleFilterFocus);
      window.removeEventListener("relay:board-zen-toggle", handleZenToggle);
      window.removeEventListener("relay:open-new-task", handleOpenNewTask);
      window.removeEventListener("relay:export-board", handleOpenExport);
    };
  }, [loadBoard, toggleFocus, board?.columns]);

  // Escape closes an open pill menu first, otherwise exits focus mode
  useEffect(() => {
    if (!focusMode) {
      (async () => {
        await Promise.resolve(); // yield so setState is not synchronous within the effect
        setFocusMenu(null);
      })();
      return;
    }
    function onKey(e) {
      if (e.key === "Escape") {
        if (focusMenu) setFocusMenu(null);
        else exitFocus();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusMode, focusMenu]);

  // Close pill menus on outside click
  useEffect(() => {
    if (!focusMenu) return;
    function onDown(e) {
      if (pillRef.current && !pillRef.current.contains(e.target)) setFocusMenu(null);
    }
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [focusMenu]);

  // Close filter dropdown on outside click
  useEffect(() => {
    if (!filterOpen) return;
    function onDown(e) {
      if (filterRef.current && !filterRef.current.contains(e.target)) setFilterOpen(false);
    }
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [filterOpen]);

  // Close sprint menu on outside click
  useEffect(() => {
    if (!sprintMenuOpen) return;
    function onDown(e) {
      if (sprintMenuRef.current && !sprintMenuRef.current.contains(e.target)) setSprintMenuOpen(false);
    }
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [sprintMenuOpen]);

  // Close views dropdown on outside click
  useEffect(() => {
    if (!viewsOpen) return;
    function onDown(e) {
      if (viewsMenuRef.current && !viewsMenuRef.current.contains(e.target)) setViewsOpen(false);
    }
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [viewsOpen]);

  // Load this user's saved views for the board
  useEffect(() => {
    if (!boardId) return;
    fetch(`/api/boards/${boardId}/views`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.views) setSavedViews(data.views);
      })
      .catch(() => { });
  }, [boardId]);

  // Apply filters from the URL once on mount (shareable links)
  useEffect(() => {
    if (urlInitRef.current) return;
    urlInitRef.current = true;
    (async () => {
      await Promise.resolve(); // yield so setState is not synchronous within the effect
      const sp = new URLSearchParams(window.location.search);
      if (sp.get("f_labels")) setActiveLabelIds(sp.get("f_labels").split(",").filter(Boolean));
      if (sp.get("f_assignee")) setFilterAssigneeId(sp.get("f_assignee"));
      if (sp.get("f_priority")) setFilterPriority(sp.get("f_priority"));
      if (sp.get("f_due_from")) setFilterDueFrom(sp.get("f_due_from"));
      if (sp.get("f_due_to")) setFilterDueTo(sp.get("f_due_to"));
      if (sp.get("f_cols")) setFilterColumnIds(sp.get("f_cols").split(",").filter(Boolean));
      if (sp.get("f_sort")) setSortBy(sp.get("f_sort"));
      if (sp.get("f_dir")) setSortDir(sp.get("f_dir") === "desc" ? "desc" : "asc");
    })();
  }, []);

  // Keep f_* params in the URL so the current view is always shareable
  useEffect(() => {
    if (!urlInitRef.current) return;
    if (!syncSkippedRef.current) {
      syncSkippedRef.current = true;
      return;
    }
    const url = new URL(window.location.href);
    const setOrDel = (key, val) => {
      if (val) url.searchParams.set(key, val);
      else url.searchParams.delete(key);
    };
    setOrDel("f_labels", activeLabelIds.join(","));
    setOrDel("f_assignee", filterAssigneeId);
    setOrDel("f_priority", filterPriority);
    setOrDel("f_due_from", filterDueFrom);
    setOrDel("f_due_to", filterDueTo);
    setOrDel("f_cols", filterColumnIds.join(","));
    setOrDel("f_sort", sortBy !== "manual" ? sortBy : "");
    setOrDel("f_dir", sortBy !== "manual" ? sortDir : "");
    window.history.replaceState(null, "", url);
  }, [activeLabelIds, filterAssigneeId, filterPriority, filterDueFrom, filterDueTo, filterColumnIds, sortBy, sortDir]);

  // ⌘K / Ctrl+K or topbar Search opens the command palette
  useEffect(() => {
    function onKey(e) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
      if (e.key === "Escape" && paletteOpen) setPaletteOpen(false);
    }
    function onOpenSearch() { setPaletteOpen(true); }
    window.addEventListener("keydown", onKey);
    window.addEventListener("open-search", onOpenSearch);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("open-search", onOpenSearch);
    };
  }, [paletteOpen]);

  function toggleFilterLabel(labelId) {
    setActiveLabelIds((ids) =>
      ids.includes(labelId) ? ids.filter((id) => id !== labelId) : [...ids, labelId]
    );
  }

  function toggleFilterColumn(colId) {
    setFilterColumnIds((ids) =>
      ids.includes(colId) ? ids.filter((id) => id !== colId) : [...ids, colId]
    );
  }

  const activeFilters = {
    labelIds: activeLabelIds,
    assigneeId: filterAssigneeId,
    dueFrom: filterDueFrom,
    dueTo: filterDueTo,
    columnIds: filterColumnIds,
    priority: filterPriority,
    sprintId: filterSprintId,
  };
  const hasActiveFilters =
    activeLabelIds.length > 0 ||
    !!filterAssigneeId ||
    !!filterDueFrom ||
    !!filterDueTo ||
    filterColumnIds.length > 0 ||
    !!filterPriority ||
    !!filterSprintId;

  function clearAllFilters() {
    setActiveLabelIds([]);
    setFilterAssigneeId("");
    setFilterDueFrom("");
    setFilterDueTo("");
    setFilterColumnIds([]);
    setFilterPriority("");
    setFilterSprintId("");
  }

  // ---- Saved views ----
  function applySavedView(view) {
    const f = view.filters || {};
    setActiveLabelIds(Array.isArray(f.labelIds) ? f.labelIds : []);
    setFilterAssigneeId(f.assigneeId || "");
    setFilterPriority(f.priority || "");
    setFilterDueFrom(f.dueFrom || "");
    setFilterDueTo(f.dueTo || "");
    setFilterColumnIds(Array.isArray(f.columnIds) ? f.columnIds : []);
    setSortBy(f.sortBy || "manual");
    setSortDir(f.sortDir === "desc" ? "desc" : "asc");
    setViewsOpen(false);
    setToast(`Applied "${view.name}"`);
  }

  async function saveCurrentView() {
    const name = viewNameInput.trim();
    if (!name || savingView) return;
    setSavingView(true);
    try {
      const res = await fetch(`/api/boards/${boardId}/views`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, filters: { ...activeFilters, sortBy, sortDir } }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setToast(data.error || "Could not save view.");
      } else {
        setSavedViews((prev) => [data.view, ...prev.filter((v) => v.id !== data.view.id)]);
        setViewNameInput("");
        setToast(`Saved view "${name}"`);
      }
    } catch {
      setToast("Could not save view.");
    }
    setSavingView(false);
  }

  async function deleteSavedView(view) {
    try {
      const res = await fetch(`/api/views/${view.id}`, { method: "DELETE" });
      if (res.ok) {
        setSavedViews((prev) => prev.filter((v) => v.id !== view.id));
        setToast("View deleted");
      }
    } catch { }
  }

  function copyViewLink() {
    navigator.clipboard
      ?.writeText(window.location.href)
      .then(() => setToast("View link copied"))
      .catch(() => setToast("Could not copy link"));
  }

  // ---- Column management ----
  async function createColumn() {
    const name = newColumnName.trim();
    if (!name || !canManageColumns) return;
    try {
      const res = await fetch(`/api/boards/${boardId}/columns`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, color: newColumnColor }),
      });
      if (res.ok) {
        setNewColumnName("");
        setNewColumnColor("#6B7280");
        setAddColumnOpen(false);
        refreshBoard();
        setToast("Column created");
      }
    } catch { }
  }

  async function updateColumn(colId, data) {
    try {
      const res = await fetch(`/api/columns/${colId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (res.ok) {
        refreshBoard();
        if (data.name) setToast("Column renamed");
        if (data.color) setToast("Color updated");
        if (data.wipLimit !== undefined) setToast(data.wipLimit === null ? "WIP limit removed" : `WIP limit set to ${data.wipLimit}`);
      } else {
        const text = await res.text();
        const parsed = text ? JSON.parse(text) : {};
        setToast(parsed.error || "Failed to update column.");
      }
    } catch { }
  }

  async function deleteColumn(col, force) {
    try {
      const res = await fetch(`/api/columns/${col.id}${force ? "?force=1" : ""}`, {
        method: "DELETE",
      });
      const text = await res.text();
      const data = text ? JSON.parse(text) : {};
      if (res.ok) {
        refreshBoard();
        setToast("Column deleted");
      } else if (data.taskCount > 0 && !force) {
        if (
          window.confirm(
            `"${col.name}" has ${data.taskCount} task(s). Deleting it will also delete them. Continue?`
          )
        ) {
          deleteColumn(col, true);
        }
      }
    } catch { }
  }

  // ---- Drag and drop ----
  const findColumnOfTask = (taskId) =>
    board?.columns.find((c) => c.tasks.some((t) => t.id === taskId));
  const findColumnById = (colId) => board?.columns.find((c) => c.id === colId);

  const canDragTask = (task) => {
    if (workspaceRole === "owner" || workspaceRole === "admin" || workspaceRole === "editor") return true;
    return false;
  };

  const setColumns = (updater) =>
    setBoard((prev) => (prev ? { ...prev, columns: updater(prev.columns) } : prev));

  const updateTaskLocally = useCallback((taskId, patchOrUpdater) => {
    setBoard((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        columns: prev.columns.map((col) => {
          if (!col.tasks.some((t) => t.id === taskId)) return col;
          return {
            ...col,
            tasks: col.tasks.map((t) => {
              if (t.id !== taskId) return t;
              const patch =
                typeof patchOrUpdater === "function"
                  ? patchOrUpdater(t)
                  : patchOrUpdater;
              return { ...t, ...patch };
            }),
          };
        }),
      };
    });
  }, []);

  // Move a task between columns locally (optimistic), then persist columnId.
  const moveTaskLocally = useCallback((taskId, destColumnId) => {
    setBoard((prev) => {
      if (!prev) return prev;
      let moved = null;
      const stripped = prev.columns.map((col) => {
        const idx = col.tasks.findIndex((t) => t.id === taskId);
        if (idx === -1) return col;
        moved = col.tasks[idx];
        return { ...col, tasks: col.tasks.filter((t) => t.id !== taskId) };
      });
      if (!moved) return prev;
      return {
        ...prev,
        columns: stripped.map((col) =>
          col.id === destColumnId
            ? { ...col, tasks: [...col.tasks, { ...moved, columnId: destColumnId }] }
            : col
        ),
      };
    });
  }, []);

  const patchTask = useCallback(
    async (taskId, body) => {
      const { moveToColumn, ...fields } = body;
      const payload = { ...fields };
      if (moveToColumn) payload.columnId = moveToColumn;

      if (moveToColumn) {
        moveTaskLocally(taskId, moveToColumn);
        updateTaskLocally(taskId, fields);
      } else {
        updateTaskLocally(taskId, fields);
      }
      try {
        const res = await fetch(`/api/tasks/${taskId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (!res.ok) {
          loadBoard();
          const text = await res.text();
          const data = text ? JSON.parse(text) : {};
          setToast(data.error || "Failed to update task.");
        }
      } catch {
        loadBoard();
      }
    },
    [moveTaskLocally, updateTaskLocally, loadBoard]
  );

  // Can a task move into this column? (WIP limit, checked client-side for snappy UX;
  // the server enforces the same rule.)
  function columnAcceptsTask(destCol, movingTaskId) {
    if (!destCol) return false;
    if (destCol.wipLimit === null || destCol.wipLimit === undefined) return true;
    const count = destCol.tasks.filter((t) => t.id !== movingTaskId).length;
    return count < destCol.wipLimit;
  }

  function handleDragStart({ active }) {
    draggingRef.current = true;
    // Column drag: nothing to set for the overlay
    if (board?.columns.some((c) => c.id === active.id)) {
      setActiveTask(null);
      startColumnIdRef.current = null;
      return;
    }
    const col = findColumnOfTask(active.id);
    startColumnIdRef.current = col ? col.id : null;
    setActiveTask(col?.tasks.find((t) => t.id === active.id) || null);
  }

  function handleDragOver({ active, over }) {
    if (!over || !board) return;
    // Ignore while dragging a column
    if (board.columns.some((c) => c.id === active.id)) return;
    const activeId = active.id;
    const overId = over.id;
    if (activeId === overId) return;

    const source = findColumnOfTask(activeId);
    if (!source) return;

    const overColumn = findColumnById(overId);
    const dest = overColumn || findColumnOfTask(overId);
    if (!dest || source.id === dest.id) return;

    const task = source.tasks.find((t) => t.id === activeId);
    if (!task) return;

    // WIP limit: don't live-move into a full column
    if (!columnAcceptsTask(dest, activeId)) return;

    // Live move across columns (optimistic; persisted on drag end)
    setColumns((cols) => {
      const next = cols.map((c) => ({ ...c, tasks: c.tasks.filter((t) => t.id !== activeId) }));
      const idx = next.findIndex((c) => c.id === dest.id);
      if (idx === -1) return cols;
      const tasks = [...next[idx].tasks];
      const insertAt = overColumn
        ? tasks.length
        : Math.max(0, tasks.findIndex((t) => t.id === overId));
      tasks.splice(insertAt, 0, task);
      next[idx] = { ...next[idx], tasks };
      return next;
    });
  }

  function handleDragEnd({ active, over }) {
    setActiveTask(null);
    draggingRef.current = false;
    const initialColumnId = startColumnIdRef.current;
    startColumnIdRef.current = null;

    // Column reorder (dragging a column by its header)
    if (board?.columns.some((c) => c.id === active.id)) {
      if (!over) return;
      // Dropping over a task resolves to that task's column
      const overColId = board.columns.some((c) => c.id === over.id)
        ? over.id
        : findColumnOfTask(over.id)?.id;
      if (!overColId || active.id === overColId) return;
      const cols = [...board.columns].sort((a, b) => a.position - b.position);
      const from = cols.findIndex((c) => c.id === active.id);
      const to = cols.findIndex((c) => c.id === overColId);
      if (from === -1 || to === -1 || from === to) return;
      const reordered = arrayMove(cols, from, to);
      // Optimistic: renumber positions immediately
      setBoard((prev) =>
        prev
          ? { ...prev, columns: reordered.map((c, i) => ({ ...c, position: i })) }
          : prev
      );
      updateColumn(active.id, { position: to });
      return;
    }

    if (!over || !board) {
      if (initialColumnId) loadBoard();
      return;
    }

    const activeId = active.id;
    const overId = over.id;
    const overColumn = findColumnById(overId);
    const dest = overColumn || findColumnOfTask(overId);

    if (!dest) {
      loadBoard();
      return;
    }

    // Did the task change column?
    const isCrossColumn = initialColumnId && initialColumnId !== dest.id;

    if (isCrossColumn && !columnAcceptsTask(dest, activeId)) {
      // WIP limit reached: bounce back
      loadBoard();
      if (dest.wipLimit != null) {
        setToast(`"${dest.name}" has reached its WIP limit of ${dest.wipLimit}.`);
      }
      return;
    }

    if (isCrossColumn && dest.type === "done") {
      const movingTask = board.columns.flatMap((c) => c.tasks).find((t) => t.id === activeId);
      if (movingTask?.approvalStatus === "pending") {
        loadBoard();
        setToast("This task is waiting for approval and cannot be moved to Done yet.");
        return;
      }
    }

    if (isCrossColumn) {
      // The task was moved to a different column
      const currentInDest = dest.tasks.findIndex((t) => t.id === activeId);
      let targetPosition;

      if (currentInDest !== -1) {
        // If dropped over a specific other task in the dest column, reorder to that position
        if (!overColumn && overId !== activeId) {
          const targetIdx = dest.tasks.findIndex((t) => t.id === overId);
          if (targetIdx !== -1 && targetIdx !== currentInDest) {
            const reordered = arrayMove(dest.tasks, currentInDest, targetIdx);
            setColumns((cols) =>
              cols.map((c) => (c.id === dest.id ? { ...c, tasks: reordered } : c))
            );
            targetPosition = targetIdx;
          } else {
            targetPosition = currentInDest;
          }
        } else {
          targetPosition = currentInDest;
        }
      } else {
        // handleDragOver didn't move it in state yet (e.g. quick drop)
        const sourceCol = findColumnOfTask(activeId);
        const task = sourceCol?.tasks.find((t) => t.id === activeId);
        if (task) {
          const insertAt = overColumn
            ? dest.tasks.length
            : Math.max(0, dest.tasks.findIndex((t) => t.id === overId));
          setColumns((cols) => {
            const next = cols.map((c) => ({ ...c, tasks: c.tasks.filter((t) => t.id !== activeId) }));
            const idx = next.findIndex((c) => c.id === dest.id);
            if (idx === -1) return cols;
            const tasks = [...next[idx].tasks];
            tasks.splice(insertAt, 0, task);
            next[idx] = { ...next[idx], tasks };
            return next;
          });
          targetPosition = insertAt;
        } else {
          targetPosition = dest.tasks.length;
        }
      }

      // Persist the cross-column move to the backend
      persistTask(activeId, dest.id, targetPosition);
      return;
    }

    // Same-column reorder (initialColumnId === dest.id):
    if (overColumn || overId === activeId) {
      // Dropped on the same column's empty space or onto itself: nothing to change
      return;
    }

    const from = dest.tasks.findIndex((t) => t.id === activeId);
    const to = dest.tasks.findIndex((t) => t.id === overId);
    if (from === -1 || to === -1 || from === to) {
      return;
    }

    const reordered = arrayMove(dest.tasks, from, to);
    setColumns((cols) =>
      cols.map((c) => (c.id === dest.id ? { ...c, tasks: reordered } : c))
    );
    persistTask(activeId, dest.id, to);
  }

  function handleDragCancel() {
    setActiveTask(null);
    draggingRef.current = false;
    startColumnIdRef.current = null;
    loadBoard();
  }

  async function persistTask(taskId, columnId, position) {
    try {
      const res = await fetch(`/api/tasks/${taskId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ columnId, position }),
      });
      if (res.ok) {
        const text = await res.text();
        const data = text ? JSON.parse(text) : {};
        if (data.unblocked > 0) {
          setToast(`Unblocked ${data.unblocked} task${data.unblocked === 1 ? "" : "s"}`);
          refreshBoard();
        }
      } else {
        // Permission denied, WIP limit, or stale state: resync with the server
        loadBoard();
        const text = await res.text();
        const data = text ? JSON.parse(text) : {};
        if (data.error) setToast(data.error);
      }
    } catch {
      loadBoard();
    }
  }

  // ---- Bulk select ----
  function toggleSelectTask(taskId) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(taskId)) next.delete(taskId);
      else next.add(taskId);
      return next;
    });
  }

  function selectAllVisible() {
    const allIds = board.columns.flatMap((c) => c.tasks.map((t) => t.id));
    setSelectedIds(new Set(allIds));
  }

  function clearSelection() {
    setSelectedIds(new Set());
  }

  async function runBulkAction(action, value) {
    if (selectedIds.size === 0 || bulkBusy) return;
    setBulkBusy(true);
    try {
      const res = await fetch("/api/tasks/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ taskIds: [...selectedIds], action, value, boardId }),
      });
      const text = await res.text();
      const data = text ? JSON.parse(text) : {};
      if (res.ok) {
        if (data.unblocked > 0) {
          setToast(`${data.count} task${data.count === 1 ? "" : "s"} updated, ${data.unblocked} unblocked`);
        } else {
          setToast(`${data.count} task${data.count === 1 ? "" : "s"} updated`);
        }
        setSelectedIds(new Set());
        setBulkAction(null);
        setSelectMode(false);
        refreshBoard();
      } else {
        setToast(data.error || "Bulk action failed.");
      }
    } catch {
      setToast("Bulk action failed.");
    }
    setBulkBusy(false);
  }

  // Mark complete: move to the Done column (or back to the first non-done column)
  async function toggleComplete(task) {
    if (!board) return;
    const cols = [...board.columns].sort((a, b) => a.position - b.position);
    const doneCol = cols.find((c) => c.type === "done") || cols.find((c) => c.name.toLowerCase() === "done");
    const currentCol = cols.find((c) => c.tasks.some((t) => t.id === task.id));
    if (!currentCol) return;
    const isDone = doneCol && currentCol.id === doneCol.id;
    let target;
    if (isDone) {
      target = cols.find((c) => c.id !== doneCol.id);
    } else {
      target = doneCol || cols[cols.length - 1];
    }
    if (!target || target.id === currentCol.id) return;
    const insertAt = isDone ? 0 : target.tasks.length;
    // Optimistic move
    setColumns((c) => {
      const next = c.map((col) => ({ ...col, tasks: col.tasks.filter((t) => t.id !== task.id) }));
      const idx = next.findIndex((col) => col.id === target.id);
      if (idx === -1) return c;
      const tasks = [...next[idx].tasks];
      tasks.splice(insertAt, 0, task);
      next[idx] = { ...next[idx], tasks };
      return next;
    });
    persistTask(task.id, target.id, insertAt);
  }

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-brand border-t-transparent" />
      </div>
    );
  }

  if (!board) {
    return (
      <div className="flex h-full items-center justify-center">
        <p className="text-[14px] text-muted">Board not found.</p>
      </div>
    );
  }

  const totalTasks = board.columns.reduce((sum, col) => sum + col.tasks.length, 0);

  // Compute stats from column types (not names, so renames don't break them)
  const toDoCol = board.columns.find((c) => c.type === "todo");
  const inProgressCol = board.columns.find((c) => c.type === "in_progress");
  const doneCol = board.columns.find((c) => c.type === "done");

  const todoCount = toDoCol?.tasks.length || 0;
  const inProgressCount = inProgressCol?.tasks.length || 0;
  const doneCount = doneCol?.tasks.length || 0;
  const overdueCount = board.columns
    .filter((c) => c.type !== "done")
    .reduce((sum, col) => sum + col.tasks.filter((t) => t.dueDate && isOverdueDate(t.dueDate)).length, 0);

  const stats = [
    { value: String(todoCount), label: "To Do", sub: "This week", subColor: "#6B6B6B", icon: "circle", missing: !toDoCol },
    { value: String(inProgressCount), label: "In Progress", sub: "On track", subColor: "#2563EB", icon: "ring", missing: !inProgressCol },
    { value: String(doneCount), label: "Completed", sub: `${doneCount} total`, subColor: "#16A34A", icon: "check", missing: !doneCol },
    { value: String(overdueCount), label: "Overdue", sub: overdueCount > 0 ? "Needs attention" : "All clear", subColor: "#DC2626", icon: "alert", missing: false },
  ];

  // Inbox: overdue or due today (excluding done columns), soonest first
  const attentionTasks = board.columns
    .filter((c) => c.type !== "done")
    .flatMap((c) =>
      c.tasks
        .filter((t) => t.dueDate && (isDueToday(t.dueDate) || isOverdueDate(t.dueDate)))
        .map((t) => ({ ...t, column: c }))
    )
    .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));

  return (
    <div className="relative flex h-full flex-col">
      {/* Task detail modal (derived from board so it stays fresh after reloads) */}
      {board && detailTaskId && (
        <TaskDetailModal
          open={!!detailTaskId}
          task={board.columns.flatMap((c) => c.tasks).find((t) => t.id === detailTaskId) || null}
          column={
            board.columns.find(
              (c) => c.tasks.some((t) => t.id === detailTaskId)
            ) || null
          }
          canEdit={
            (() => {
              const t = board.columns.flatMap((c) => c.tasks).find((x) => x.id === detailTaskId);
              return t ? canDragTask(t) : false;
            })()
          }
          boardId={boardId}
          boards={boards}
          sprints={board.sprints || []}
          boardLabels={board.labels || []}
          members={members}
          onClose={() => setDetailTaskId(null)}
          onChanged={refreshBoard}
          onTaskUpdate={updateTaskLocally}
          onToast={setToast}
          onDeleted={() => { setDetailTaskId(null); refreshBoard(); }}
          onDuplicated={() => refreshBoard()}
          onMovedBoard={() => refreshBoard()}
        />
      )}

      {/* Label manager modal (admin+) */}
      <SprintModal
        open={sprintModalOpen}
        onClose={() => setSprintModalOpen(false)}
        boardId={boardId}
        sprints={board.sprints || []}
        tasks={board.columns.flatMap((c) => c.tasks)}
        doneColumnIds={board.columns.filter((c) => c.type === "done" || c.name.toLowerCase() === "done").map((c) => c.id)}
        canEdit={canCreateTask}
        onChanged={refreshBoard}
        onSelectSprintFilter={(id) => setFilterSprintId(id)}
        onToast={setToast}
      />

      <LabelManagerModal
        open={labelManagerOpen}
        boardId={boardId}
        labels={board.labels || []}
        onClose={() => setLabelManagerOpen(false)}
        onUpdated={refreshBoard}
      />

      {/* Command palette */}
      <CommandPalette
        open={paletteOpen}
        workspaceId={workspaceId}
        boards={boards}
        onClose={() => setPaletteOpen(false)}
        onOpenBoard={(id) => { onSelectBoard?.(id); setPaletteOpen(false); }}
        onOpenTask={(boardIdForTask, taskId) => {
          setPaletteOpen(false);
          if (boardIdForTask !== boardId) {
            pendingTaskIdRef.current = taskId;
            onSelectBoard?.(boardIdForTask);
          } else {
            setDetailTaskId(taskId);
          }
        }}
      />

      {/* Focus mode floating tool pill */}
      <AnimatePresence>
        {focusMode && (
          <motion.div
            key="focus-pill"
            ref={pillRef}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="absolute bottom-[max(1.5rem,calc(env(safe-area-inset-bottom)+1rem))] left-1/2 z-40 -translate-x-1/2"
          >
            <div className="flex items-center rounded-xl border border-line bg-card/90 p-1.5 shadow-[0_8px_24px_-8px_rgba(0,0,0,0.18)] backdrop-blur">
              {/* Project switcher */}
              <div className="relative">
                <button
                  onClick={() => setFocusMenu(focusMenu === "boards" ? null : "boards")}
                  title="Switch project"
                  className="flex h-8 items-center gap-1 rounded-lg px-2.5 text-muted transition-colors hover:bg-surface hover:text-ink"
                >
                  <FolderKanban size={16} />
                  <ChevronDown
                    size={11}
                    className={`transition-transform duration-200 ${focusMenu === "boards" ? "rotate-180" : ""}`}
                  />
                </button>
                {focusMenu === "boards" && (
                  <div className="absolute bottom-full left-0 z-50 mb-2 w-56 overflow-hidden rounded-xl border border-line bg-card py-1.5 shadow-lg">
                    <p className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted">
                      Projects
                    </p>
                    <div className="max-h-[260px] overflow-y-auto">
                      {boards.length === 0 && (
                        <p className="px-3 py-3 text-[13px] text-muted">No other projects.</p>
                      )}
                      {boards.map((b) => (
                        <button
                          key={b.id}
                          onClick={() => { onSelectBoard?.(b.id); setFocusMenu(null); }}
                          className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] text-ink transition-colors hover:bg-surface"
                        >
                          <span className="flex-1 truncate">{b.name}</span>
                          {b.id === boardId && <Check size={14} className="flex-shrink-0 text-brand" />}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <span className="mx-1 h-5 w-px bg-line" />

              {/* View switcher */}
              {VIEWS.map(({ id, Icon, title }) => (
                <button
                  key={id}
                  onClick={() => setView(id)}
                  title={title}
                  className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${view === id ? "bg-surface text-ink" : "text-muted hover:bg-surface hover:text-ink"
                    }`}
                >
                  <Icon size={16} />
                </button>
              ))}

              <span className="mx-1 h-5 w-px bg-line" />

              {/* Inbox */}
              <div className="relative">
                <button
                  onClick={() => setFocusMenu(focusMenu === "inbox" ? null : "inbox")}
                  title="Inbox: overdue and due today"
                  className="relative flex h-8 w-8 items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface hover:text-ink"
                >
                  <Inbox size={16} />
                  {attentionTasks.length > 0 && (
                    <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-bold leading-none text-white">
                      {attentionTasks.length > 9 ? "9+" : attentionTasks.length}
                    </span>
                  )}
                </button>
                {focusMenu === "inbox" && (
                  <div className="absolute bottom-full right-0 mb-2 w-72 overflow-hidden rounded-xl border border-line bg-card shadow-lg">
                    <div className="flex items-center justify-between border-b border-line px-3 py-2">
                      <p className="text-[12px] font-semibold text-ink">Inbox</p>
                      <p className="text-[11px] text-muted">
                        {attentionTasks.length === 0
                          ? "All clear"
                          : `${attentionTasks.length} need attention`}
                      </p>
                    </div>
                    <div className="max-h-[280px] overflow-y-auto p-1.5">
                      {attentionTasks.length === 0 ? (
                        <p className="px-2.5 py-5 text-center text-[13px] text-muted">
                          You&apos;re all caught up.
                        </p>
                      ) : (
                        attentionTasks.map((task) => (
                          <div
                            key={task.id}
                            className="flex items-start gap-2 rounded-lg px-2.5 py-2 transition-colors hover:bg-surface"
                          >
                            <span
                              className="mt-1.5 h-1.5 w-1.5 flex-shrink-0 rounded-full"
                              style={{ backgroundColor: task.column.color }}
                            />
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-[13px] font-medium text-ink">{task.title}</p>
                              <p
                                className="text-[11px] font-medium"
                                style={{ color: isDueToday(task.dueDate) ? "#6B6B6B" : "#DC2626" }}
                              >
                                {isDueToday(task.dueDate)
                                  ? "Due today"
                                  : `Overdue · ${new Date(task.dueDate).toLocaleDateString("en-US", { month: "short", day: "numeric" })}`}
                              </p>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              <span className="mx-1 h-5 w-px bg-line" />

              {/* New task */}
              {canCreateTask && (
                <button
                  onClick={() => { setAddTaskColumn(board.columns[0]?.id); setShowAddTask(true); }}
                  title="New task"
                  className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand text-white transition-colors hover:bg-blue-700"
                >
                  <Plus size={17} strokeWidth={2.5} />
                </button>
              )}

              {/* Exit focus mode */}
              <button
                onClick={exitFocus}
                title="Exit focus mode (Esc)"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface hover:text-ink"
              >
                <Minimize2 size={16} />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Board header */}
      <motion.div
        initial={false}
        animate={{ height: focusMode ? 0 : "auto", opacity: focusMode ? 0 : 1 }}
        transition={{ duration: 0.35, ease: [0.4, 0, 0.2, 1] }}
        className={`relative z-30 ${focusMode ? "overflow-hidden" : ""}`}
        inert={focusMode || undefined}
      >
        <div className="border-b border-line bg-card px-4 py-3 sm:px-6 sm:py-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <h1 className="flex items-center gap-2 text-[20px] font-bold tracking-[-0.01em] text-ink">
                {board.emoji && <span className="text-[22px] leading-none">{board.emoji}</span>}
                <span className="truncate">{board.name}</span>
              </h1>
              {board.description ? (
                <p className="mt-0.5 max-w-[560px] truncate text-[13px] text-muted" title={board.description}>
                  {board.description}
                </p>
              ) : null}
              <p className="mt-0.5 text-[13px] text-muted">
                {totalTasks} tasks · Updated just now
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              {/* Export board */}
              <button
                type="button"
                onClick={() => setExportModalOpen(true)}
                title="Export board to CSV or JSON"
                className="flex h-8 items-center gap-1.5 rounded-lg border border-line bg-card px-2.5 text-[12px] font-medium text-muted transition-colors hover:bg-surface hover:text-ink"
              >
                <Download size={13} />
                <span className="hidden sm:inline">Export</span>
              </button>

              {/* Board settings */}
              <Link
                href={`/dashboard/settings/board?b=${boardId}`}
                title="Board settings"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-card text-muted transition-colors hover:bg-surface hover:text-ink"
              >
                <Settings size={14} />
              </Link>
              {/* View toggle */}
              <div className="flex items-center rounded-lg border border-line bg-card p-0.5">
                <button
                  onClick={() => setView("kanban")}
                  className={`flex items-center gap-1.5 rounded-md px-2 py-1.5 text-[12px] font-medium transition-colors sm:px-3 ${view === "kanban" ? "bg-surface text-ink" : "text-muted hover:text-ink"
                    }`}
                >
                  <Columns3 size={14} />
                  <span className="hidden sm:inline">Kanban</span>
                </button>
                <button
                  onClick={() => setView("list")}
                  className={`flex items-center gap-1.5 rounded-md px-2 py-1.5 text-[12px] font-medium transition-colors sm:px-3 ${view === "list" ? "bg-surface text-ink" : "text-muted hover:text-ink"
                    }`}
                >
                  <List size={14} />
                  <span className="hidden sm:inline">List</span>
                </button>
                <button
                  onClick={() => setView("calendar")}
                  className={`flex items-center gap-1.5 rounded-md px-2 py-1.5 text-[12px] font-medium transition-colors sm:px-3 ${view === "calendar" ? "bg-surface text-ink" : "text-muted hover:text-ink"
                    }`}
                >
                  <CalendarDays size={14} />
                  <span className="hidden sm:inline">Calendar</span>
                </button>
                <button
                  onClick={() => setView("gantt")}
                  className={`flex items-center gap-1.5 rounded-md px-2 py-1.5 text-[12px] font-medium transition-colors sm:px-3 ${view === "gantt" ? "bg-surface text-ink" : "text-muted hover:text-ink"
                    }`}
                >
                  <GanttChartIcon size={14} />
                  <span className="hidden sm:inline">Gantt</span>
                </button>
              </div>

              {/* Bulk select toggle */}
              {view === "kanban" && (
                <button
                  onClick={() => { setSelectMode(!selectMode); setSelectedIds(new Set()); setBulkAction(null); }}
                  title={selectMode ? "Exit select mode" : "Select multiple tasks"}
                  className={`flex h-8 items-center gap-1.5 rounded-lg border px-2 text-[12px] font-medium transition-colors sm:px-3 ${selectMode
                      ? "border-brand bg-brand/5 text-brand"
                      : "border-line bg-card text-muted hover:bg-surface hover:text-ink"
                    }`}
                >
                  {selectMode ? <CheckSquare size={13} /> : <Square size={13} />}
                  <span className="hidden sm:inline">{selectMode ? "Done" : "Select"}</span>
                </button>
              )}

              {/* Focus mode */}
              <button
                onClick={toggleFocus}
                title="Focus mode"
                className="flex h-8 items-center gap-1.5 rounded-lg border border-line bg-card px-2 text-[12px] font-medium text-muted transition-colors hover:bg-surface hover:text-ink sm:px-3"
              >
                <Maximize2 size={13} />
                <span className="hidden sm:inline">Focus</span>
              </button>

              {/* Sprints */}
              <div className="relative" ref={sprintMenuRef}>
                <button
                  onClick={() => setSprintMenuOpen(!sprintMenuOpen)}
                  className={`flex h-8 items-center gap-1.5 rounded-lg border px-2 text-[12px] font-medium transition-colors sm:px-3 ${
                    filterSprintId || sprintMenuOpen
                      ? "border-brand/40 bg-brand/5 text-brand"
                      : "border-line bg-card text-muted hover:bg-surface hover:text-ink"
                  }`}
                >
                  <Zap size={13} />
                  <span className="hidden sm:inline">
                    {filterSprintId === "backlog"
                      ? "Backlog"
                      : filterSprintId
                        ? (board.sprints || []).find((s) => s.id === filterSprintId)?.name || "Sprint"
                        : "Sprints"}
                  </span>
                  {!filterSprintId && (board.sprints || []).some((s) => s.status === "active") && (
                    <span className="h-1.5 w-1.5 rounded-full bg-green-500" title="Active sprint running" />
                  )}
                </button>
                {sprintMenuOpen && (
                  <div className="absolute right-0 top-full z-50 mt-1.5 w-60 rounded-xl border border-line bg-card py-1 shadow-lg">
                    <p className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wide text-muted">
                      Filter by Sprint
                    </p>
                    <button
                      onClick={() => { setFilterSprintId(""); setSprintMenuOpen(false); }}
                      className={`flex w-full items-center justify-between px-3 py-1.5 text-left text-[12px] hover:bg-surface ${!filterSprintId ? "font-semibold text-brand" : "text-ink"}`}
                    >
                      <span>All tasks</span>
                      {!filterSprintId && <Check size={12} className="text-brand" />}
                    </button>
                    <button
                      onClick={() => { setFilterSprintId("backlog"); setSprintMenuOpen(false); }}
                      className={`flex w-full items-center justify-between px-3 py-1.5 text-left text-[12px] hover:bg-surface ${filterSprintId === "backlog" ? "font-semibold text-brand" : "text-ink"}`}
                    >
                      <span>Backlog (No sprint)</span>
                      {filterSprintId === "backlog" && <Check size={12} className="text-brand" />}
                    </button>
                    {(board.sprints || []).length > 0 && <div className="my-1 border-t border-line" />}
                    {(board.sprints || []).map((s) => (
                      <button
                        key={s.id}
                        onClick={() => { setFilterSprintId(s.id); setSprintMenuOpen(false); }}
                        className={`flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left text-[12px] hover:bg-surface ${filterSprintId === s.id ? "font-semibold text-brand" : "text-ink"}`}
                      >
                        <span className="flex items-center gap-1.5 truncate">
                          {s.status === "active" && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-green-500" />}
                          <span className="truncate">{s.name}</span>
                        </span>
                        <span className="text-[10px] capitalize text-muted">{s.status}</span>
                      </button>
                    ))}
                    <div className="my-1 border-t border-line" />
                    <button
                      onClick={() => { setSprintMenuOpen(false); setSprintModalOpen(true); }}
                      className="flex w-full items-center gap-1.5 px-3 py-2 text-left text-[12px] font-semibold text-brand hover:bg-surface"
                    >
                      <Zap size={12} />
                      Manage sprints...
                    </button>
                  </div>
                )}
              </div>

              {/* Saved views */}
              <div className="relative" ref={viewsMenuRef}>
                <button
                  onClick={() => setViewsOpen(!viewsOpen)}
                  className={`flex h-8 items-center gap-1.5 rounded-lg border bg-card px-2 text-[12px] font-medium transition-colors sm:px-3 ${viewsOpen
                      ? "border-brand/40 bg-brand/5 text-brand"
                      : "border-line text-muted hover:bg-surface hover:text-ink"
                    }`}
                >
                  <Bookmark size={13} />
                  <span className="hidden sm:inline">Views</span>
                  {savedViews.length > 0 && (
                    <span className="flex h-4 min-w-[16px] items-center justify-center rounded-full bg-surface px-1 text-[10px] font-bold text-muted">
                      {savedViews.length}
                    </span>
                  )}
                </button>
                {viewsOpen && (
                  <div className="absolute right-0 top-full z-50 mt-1.5 w-72 rounded-xl border border-line bg-card py-1 shadow-lg">
                    <p className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wide text-muted">
                      Saved views
                    </p>
                    {savedViews.length === 0 && (
                      <p className="px-3 pb-2 text-[12px] text-muted">No saved views yet.</p>
                    )}
                    {savedViews.map((v) => (
                      <div key={v.id} className="group flex items-center">
                        <button
                          onClick={() => applySavedView(v)}
                          className="min-w-0 flex-1 truncate px-3 py-1.5 text-left text-[12px] font-medium text-ink transition-colors hover:bg-surface"
                          title={v.name}
                        >
                          {v.name}
                        </button>
                        <button
                          onClick={() => deleteSavedView(v)}
                          title="Delete view"
                          className="mr-2 flex h-6 w-6 flex-shrink-0 items-center justify-center rounded text-muted opacity-0 transition-opacity hover:bg-red-50 hover:text-red-500 group-hover:opacity-100"
                        >
                          <X size={12} />
                        </button>
                      </div>
                    ))}
                    {hasActiveFilters && (
                      <div className="mt-1 border-t border-line px-3 py-2">
                        <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">
                          Save current filters
                        </p>
                        <input
                          value={viewNameInput}
                          onChange={(e) => setViewNameInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") saveCurrentView();
                          }}
                          placeholder="e.g. My urgent work"
                          maxLength={50}
                          className="mt-1.5 w-full rounded-lg border border-line bg-card px-2.5 py-1.5 text-[12px] text-ink placeholder:text-faint focus:border-brand focus:outline-none"
                        />
                        <button
                          onClick={saveCurrentView}
                          disabled={!viewNameInput.trim() || savingView}
                          className="mt-1.5 w-full rounded-lg bg-brand px-3 py-1.5 text-[12px] font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-40"
                        >
                          {savingView ? "Saving..." : "Save view"}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Filter */}
              <div className="relative" ref={filterRef}>
                <button
                  onClick={() => setFilterOpen(!filterOpen)}
                  className={`flex h-8 items-center gap-1.5 rounded-lg border bg-card px-2 text-[12px] font-medium transition-colors sm:px-3 ${hasActiveFilters
                      ? "border-brand/40 bg-brand/5 text-brand"
                      : "border-line text-muted hover:bg-surface hover:text-ink"
                    }`}
                >
                  <SlidersHorizontal size={13} />
                  <span className="hidden sm:inline">Filter</span>
                  {hasActiveFilters && (
                    <span className="flex h-4 min-w-[16px] items-center justify-center rounded-full bg-brand px-1 text-[10px] font-bold text-white">
                      {[activeLabelIds.length, filterAssigneeId ? 1 : 0, (filterDueFrom || filterDueTo) ? 1 : 0, filterColumnIds.length, filterPriority ? 1 : 0].reduce((a, b) => a + b, 0)}
                    </span>
                  )}
                </button>
                {filterOpen && (
                  <div ref={filterMenuRef} className="absolute right-0 top-full z-50 mt-1.5 max-h-[70vh] w-80 overflow-x-hidden overflow-y-auto rounded-xl border border-line bg-card py-2 shadow-lg">
                    {hasActiveFilters && (
                      <div className="flex items-center justify-between border-b border-line px-3 pb-2">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Filters</p>
                        <button onClick={clearAllFilters} className="text-[11px] font-medium text-brand hover:underline">Clear all</button>
                      </div>
                    )}

                    {/* Assignee */}
                    <div className="px-3 pt-2 pb-1">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Assignee</p>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        <button
                          onClick={() => setFilterAssigneeId("")}
                          className={`rounded-full border px-2 py-0.5 text-[11px] font-medium transition-colors ${!filterAssigneeId ? "border-transparent bg-brand/10 text-brand" : "border-line bg-card text-muted hover:border-strong hover:text-ink"}`}
                        >All</button>
                        {currentUserId && (
                          <button
                            onClick={() => setFilterAssigneeId(filterAssigneeId === "me" ? "" : "me")}
                            className={`rounded-full border px-2 py-0.5 text-[11px] font-medium transition-colors ${filterAssigneeId === "me" ? "border-transparent bg-brand/10 text-brand" : "border-line bg-card text-muted hover:border-strong hover:text-ink"}`}
                          >Me</button>
                        )}
                        {members.filter((m) => m.id !== currentUserId).map((m) => (
                          <button
                            key={m.id}
                            onClick={() => setFilterAssigneeId(filterAssigneeId === m.id ? "" : m.id)}
                            className={`rounded-full border px-2 py-0.5 text-[11px] font-medium transition-colors ${filterAssigneeId === m.id ? "border-transparent bg-brand/10 text-brand" : "border-line bg-card text-muted hover:border-strong hover:text-ink"}`}
                            title={m.email}
                          >{m.name || m.email}</button>
                        ))}
                      </div>
                    </div>

                    {/* Priority */}
                    <div className="px-3 pt-3 pb-1">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Priority</p>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {PRIORITIES.map((p) => (
                          <button
                            key={p.id}
                            onClick={() => setFilterPriority(filterPriority === p.id ? "" : p.id)}
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium transition-colors ${filterPriority === p.id ? "border-transparent" : "border-line bg-card text-muted hover:border-strong hover:text-ink"}`}
                            style={filterPriority === p.id && p.color ? { backgroundColor: `${p.color}15`, color: p.color } : filterPriority === p.id ? { backgroundColor: "#0a0a0a0d", color: "#6b6b6b" } : undefined}
                          >
                            {p.color ? <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: p.color }} /> : <Flag size={10} />}
                            {p.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Due date range */}
                    <div className="px-3 pt-3 pb-1">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Due date</p>
                      <div className="mt-1.5 flex items-center gap-2">
                        <div className="flex-1">
                          <DatePicker compact value={filterDueFrom} onChange={setFilterDueFrom} />
                        </div>
                        <span className="text-[11px] text-muted">to</span>
                        <div className="flex-1">
                          <DatePicker compact value={filterDueTo} onChange={setFilterDueTo} />
                        </div>
                      </div>
                      {(filterDueFrom || filterDueTo) && (
                        <button
                          onClick={() => { setFilterDueFrom(""); setFilterDueTo(""); }}
                          className="mt-1.5 text-[11px] font-medium text-brand hover:underline"
                        >
                          Clear dates
                        </button>
                      )}
                    </div>

                    {/* Column / Status */}
                    <div className="px-3 pt-3 pb-1">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Status</p>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {board.columns.map((col) => {
                          const active = filterColumnIds.includes(col.id);
                          return (
                            <button
                              key={col.id}
                              onClick={() => toggleFilterColumn(col.id)}
                              className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium transition-colors ${active ? "border-transparent" : "border-line bg-card text-muted hover:border-strong hover:text-ink"}`}
                              style={active ? { backgroundColor: `${col.color}15`, color: col.color } : undefined}
                            >
                              <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: col.color }} />
                              {col.name}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Labels */}
                    <div className="px-3 pt-3 pb-1">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Labels</p>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {(board.labels || []).map((label) => {
                          const active = activeLabelIds.includes(label.id);
                          return (
                            <button
                              key={label.id}
                              onClick={() => toggleFilterLabel(label.id)}
                              className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium transition-colors ${active ? "border-transparent" : "border-line bg-card text-muted hover:border-strong hover:text-ink"}`}
                              style={active ? { backgroundColor: `${label.color}15`, color: label.color } : undefined}
                            >
                              <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: label.color }} />
                              {label.name}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Sort */}
                    <div className="mt-2 border-t border-line px-3 pt-2 pb-1">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Sort by</p>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {[
                          { id: "manual", label: "Manual" },
                          { id: "dueDate", label: "Due date" },
                          { id: "title", label: "Title" },
                          { id: "createdAt", label: "Created" },
                          { id: "priority", label: "Priority" },
                        ].map((opt) => (
                          <button
                            key={opt.id}
                            onClick={() => setSortBy(opt.id)}
                            className={`rounded-full border px-2 py-0.5 text-[11px] font-medium transition-colors ${sortBy === opt.id ? "border-transparent bg-brand/10 text-brand" : "border-line bg-card text-muted hover:border-strong hover:text-ink"}`}
                          >{opt.label}</button>
                        ))}
                      </div>
                      {sortBy !== "manual" && (
                        <button
                          onClick={() => setSortDir((d) => (d === "asc" ? "desc" : "asc"))}
                          className="mt-2 flex items-center gap-1 text-[12px] font-medium text-muted hover:text-ink"
                        >
                          <ArrowUpDown size={12} />
                          {sortDir === "asc" ? "Ascending" : "Descending"}
                        </button>
                      )}
                    </div>

                    {canManageLabels && (
                      <div className="mt-1 border-t border-line pt-2">
                        <button
                          onClick={() => { setFilterOpen(false); setLabelManagerOpen(true); }}
                          className="flex w-full items-center px-3 py-2 text-left text-[13px] text-ink transition-colors hover:bg-surface"
                        >
                          Edit labels...
                        </button>
                      </div>
                    )}

                    {/* Share */}
                    <div className="mt-2 border-t border-line px-3 pt-2 pb-1">
                      <button
                        onClick={copyViewLink}
                        className="flex w-full items-center gap-1.5 rounded-lg px-2 py-1.5 text-left text-[12px] font-medium text-muted transition-colors hover:bg-surface hover:text-ink"
                      >
                        <Bookmark size={12} />
                        Copy view link
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Stats */}
      <motion.div
        initial={false}
        animate={{ height: focusMode ? 0 : "auto", opacity: focusMode ? 0 : 1 }}
        transition={{ duration: 0.35, ease: [0.4, 0, 0.2, 1] }}
        className="overflow-hidden"
        inert={focusMode || undefined}
      >
        <div className="grid grid-cols-2 gap-3 border-b border-line bg-card px-4 py-3 sm:grid-cols-4 sm:px-6 sm:py-4">
          {stats.map((stat) => (
            <div
              key={stat.label}
              className={`flex items-center justify-between rounded-xl border px-3 py-2.5 sm:px-4 sm:py-3 ${stat.missing ? "border-dashed border-line bg-surface/50" : "border-line"
                }`}
            >
              <div>
                <p className={`text-[26px] font-bold leading-none sm:text-[32px] ${stat.missing ? "text-[#C4C8CF]" : "text-ink"}`}>{stat.value}</p>
                <p className={`mt-2 text-xs sm:mt-3 ${stat.missing ? "text-muted" : "text-ink"}`}>{stat.label}</p>
                {stat.missing ? (
                  <p className="text-xs text-muted italic">No column</p>
                ) : (
                  <p className="text-xs font-medium" style={{ color: stat.subColor }}>{stat.sub}</p>
                )}
              </div>
              <div className={stat.missing ? "opacity-30" : ""}>
                <StatIcon type={stat.icon} />
              </div>
            </div>
          ))}
        </div>
      </motion.div>

      {/* Board content */}
      {view === "kanban" ? (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCorners}
          onDragStart={handleDragStart}
          onDragOver={handleDragOver}
          onDragEnd={handleDragEnd}
          onDragCancel={handleDragCancel}
        >
          <div className={`flex min-h-0 flex-1 gap-4 overflow-x-auto snap-x snap-mandatory sm:snap-none scroll-p-4 sm:scroll-p-6 transition-[padding,background-color] duration-300 ease-in-out ${focusMode ? "focus-canvas p-4 pb-24 sm:p-6" : "p-4 sm:p-6"}`}>
            <SortableContext
              items={[...board.columns]
                .filter((c) => !(c.githubSync && c.tasks.length === 0) && !(c.linearSync && c.tasks.length === 0))
                .sort((a, b) => a.position - b.position)
                .map((c) => c.id)}
              strategy={horizontalListSortingStrategy}
            >
              {[...board.columns]
                .filter((c) => !(c.githubSync && c.tasks.length === 0) && !(c.linearSync && c.tasks.length === 0))
                .sort((a, b) => a.position - b.position)
                .map((column) => (
                <Column
                  key={column.id}
                  column={{ ...column, boardId }}
                  canCreateTask={canCreateTask}
                  canDragTask={canDragTask}
                  stretch={focusMode}
                  filters={activeFilters}
                  sortBy={sortBy}
                  sortDir={sortDir}
                  onAddTask={(colId) => { setAddTaskColumn(colId); setShowAddTask(true); }}
                  onOpenTask={(task) => setDetailTaskId(task.id)}
                  onToggleComplete={toggleComplete}
                  doneColumnId={board.columns.find((c) => c.type === "done" || c.name.toLowerCase() === "done")?.id || null}
                  canManageColumns={canManageColumns}
                  canDeleteFullColumns={canDeleteFullColumns}
                  onUpdateColumn={updateColumn}
                  onDeleteColumn={(col) => deleteColumn(col, false)}
                  columnPalette={COLUMN_PALETTE}
                  collapsed={!!collapsedCols[column.id]}
                  onToggleCollapse={toggleCollapse}
                  selectMode={selectMode}
                  selectedIds={selectedIds}
                  onToggleSelect={toggleSelectTask}
                />
              ))}
            </SortableContext>

            {/* Add column */}
            {canManageColumns && addColumnOpen ? (
              <div className="flex w-[85vw] max-w-[300px] flex-shrink-0 flex-col gap-3 rounded-xl border border-line bg-card p-4 shadow-sm snap-start sm:w-[300px]">
                <input
                  type="text"
                  value={newColumnName}
                  onChange={(e) => setNewColumnName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") createColumn();
                    if (e.key === "Escape") { setAddColumnOpen(false); setNewColumnName(""); }
                  }}
                  placeholder="Column name..."
                  className="w-full rounded-lg border border-input bg-card px-3 py-2 text-[13px] text-ink placeholder:text-faint focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/10"
                  autoFocus
                />
                <div className="flex items-center gap-2">
                  {COLUMN_PALETTE.slice(0, 8).map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setNewColumnColor(c)}
                      aria-label={`Color ${c}`}
                      className={`h-6 w-6 rounded-full transition-all hover:scale-110 ${newColumnColor === c
                          ? "ring-2 ring-offset-2 ring-ink"
                          : "ring-1 ring-black/5"
                        }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <button
                    onClick={createColumn}
                    disabled={!newColumnName.trim()}
                    className="flex-1 rounded-lg bg-brand px-3 py-2 text-[13px] font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-40"
                  >
                    Add column
                  </button>
                  <button
                    onClick={() => { setAddColumnOpen(false); setNewColumnName(""); }}
                    className="rounded-lg border border-line bg-card px-3 py-2 text-[13px] font-medium text-muted transition-colors hover:bg-surface hover:text-ink"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              canManageColumns && (
                <button
                  onClick={() => setAddColumnOpen(true)}
                  className="flex w-[85vw] max-w-[300px] flex-shrink-0 items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#D1D5DB] text-[13px] font-medium text-muted transition-colors hover:border-brand hover:text-brand snap-start sm:w-[300px]"
                >
                  <Plus size={16} />
                  Add Column
                </button>
              )
            )}
          </div>

          <DragOverlay>
            {activeTask ? (
              <div className="pointer-events-none w-[276px] rotate-2 rounded-lg shadow-[0_12px_32px_-8px_rgba(0,0,0,0.25)]">
                <TaskCard task={activeTask} />
              </div>
            ) : null}
          </DragOverlay>
        </DndContext>
      ) : view === "list" ? (
        <div className={`flex-1 overflow-y-auto transition-[padding,background-color] duration-300 ease-in-out ${focusMode ? "focus-canvas p-4 pb-24 sm:p-6" : "p-4 sm:p-6"}`}>
          <div className={focusMode ? "rounded-xl border border-line bg-card p-4 shadow-sm" : ""}>
            <ListView
              board={board}
              members={members}
              filters={activeFilters}
              sortBy={sortBy}
              sortDir={sortDir}
              canEditTask={canDragTask}
              onOpenTask={(id) => setDetailTaskId(id)}
              onPatchTask={patchTask}
            />
          </div>
        </div>
      ) : view === "gantt" ? (
        <div className={`flex-1 overflow-y-auto transition-[padding,background-color] duration-300 ease-in-out ${focusMode ? "focus-canvas p-4 pb-24 sm:p-6" : "p-4 sm:p-6"}`}>
          <GanttView
            board={board}
            onOpenTask={(id) => setDetailTaskId(id)}
            filters={activeFilters}
            canEdit={workspaceRole === "owner" || workspaceRole === "admin" || workspaceRole === "editor"}
            onPatchTask={patchTask}
          />
        </div>
      ) : (
        <div className={`flex-1 overflow-y-auto transition-[padding,background-color] duration-300 ease-in-out ${focusMode ? "focus-canvas p-4 pb-24 sm:p-6" : "p-4 sm:p-6"}`}>
          <CalendarView
            board={board}
            onOpenTask={(id) => setDetailTaskId(id)}
            filters={activeFilters}
            canEdit={workspaceRole === "owner" || workspaceRole === "admin" || workspaceRole === "editor"}
            canCreate={canCreateTask}
            onCreateOnDay={(iso) => {
              setAddTaskDueDate(iso);
              setAddTaskColumn(board.columns[0]?.id || null);
              setShowAddTask(true);
            }}
            onDropOnDay={(taskId, iso) => {
              const task = board.columns.flatMap((c) => c.tasks).find((t) => t.id === taskId);
              if (!task || !canDragTask(task)) return;
              patchTask(taskId, { dueDate: iso });
            }}
          />
        </div>
      )}

      {/* Add Task Modal */}
      <AnimatePresence>
        {showAddTask && (
          <NewTaskModal
            open={showAddTask}
            boardId={boardId}
            columns={board.columns}
            defaultColumnId={addTaskColumn}
            defaultDueDate={addTaskDueDate}
            members={members}
            boardLabels={board.labels || []}
            onClose={() => setShowAddTask(false)}
            onCreated={refreshBoard}
            onToast={setToast}
          />
        )}
      </AnimatePresence>

      {/* Bulk action bar */}
      {selectMode && (
        <div className="fixed bottom-[max(1.5rem,calc(env(safe-area-inset-bottom)+1rem))] left-1/2 z-50 -translate-x-1/2">
          <div className="flex items-center gap-2 rounded-xl border border-line bg-card px-4 py-2.5 shadow-[0_8px_24px_-8px_rgba(0,0,0,0.18)]">
            <span className="text-[13px] font-medium text-ink">
              {selectedIds.size === 0 ? "Select tasks" : `${selectedIds.size} selected`}
            </span>
            {selectedIds.size > 0 && (
              <>
                <span className="mx-1 h-5 w-px bg-line" />
                <button
                  onClick={selectAllVisible}
                  className="rounded-lg px-2.5 py-1.5 text-[12px] font-medium text-muted transition-colors hover:bg-surface hover:text-ink"
                >
                  All
                </button>
                <button
                  onClick={clearSelection}
                  className="rounded-lg px-2.5 py-1.5 text-[12px] font-medium text-muted transition-colors hover:bg-surface hover:text-ink"
                >
                  None
                </button>
                <span className="mx-1 h-5 w-px bg-line" />
                <div className="relative">
                  <button
                    onClick={() => setBulkAction(bulkAction === "move" ? null : "move")}
                    className="rounded-lg px-2.5 py-1.5 text-[12px] font-medium text-ink transition-colors hover:bg-surface"
                  >
                    Move to...
                  </button>
                  {bulkAction === "move" && (
                    <div className="absolute bottom-full left-0 mb-2 w-44 overflow-hidden rounded-xl border border-line bg-card py-1 shadow-xl">
                      {board.columns.map((col) => (
                        <button
                          key={col.id}
                          onClick={() => runBulkAction("move", col.id)}
                          disabled={bulkBusy}
                          className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] text-ink transition-colors hover:bg-surface disabled:opacity-50"
                        >
                          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: col.color }} />
                          {col.name}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <div className="relative">
                  <button
                    onClick={() => setBulkAction(bulkAction === "priority" ? null : "priority")}
                    className="rounded-lg px-2.5 py-1.5 text-[12px] font-medium text-ink transition-colors hover:bg-surface"
                  >
                    Priority...
                  </button>
                  {bulkAction === "priority" && (
                    <div className="absolute bottom-full left-0 mb-2 w-36 overflow-hidden rounded-xl border border-line bg-card py-1 shadow-xl">
                      {PRIORITIES.map((p) => (
                        <button
                          key={p.id}
                          onClick={() => runBulkAction("priority", p.id)}
                          disabled={bulkBusy}
                          className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] text-ink transition-colors hover:bg-surface disabled:opacity-50"
                        >
                          {p.color ? (
                            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: p.color }} />
                          ) : (
                            <Flag size={11} className="text-muted" />
                          )}
                          {p.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <div className="relative">
                  <button
                    onClick={() => setBulkAction(bulkAction === "assignee" ? null : "assignee")}
                    className="rounded-lg px-2.5 py-1.5 text-[12px] font-medium text-ink transition-colors hover:bg-surface"
                  >
                    Assignee...
                  </button>
                  {bulkAction === "assignee" && (
                    <div className="absolute bottom-full left-0 mb-2 w-48 max-h-60 overflow-y-auto rounded-xl border border-line bg-card py-1 shadow-xl">
                      <button
                        onClick={() => runBulkAction("assignee", null)}
                        disabled={bulkBusy}
                        className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] text-muted transition-colors hover:bg-surface disabled:opacity-50"
                      >
                        Unassigned
                      </button>
                      <div className="my-1 border-t border-line" />
                      {members.map((m) => (
                        <button
                          key={m.id}
                          onClick={() => runBulkAction("assignee", m.id)}
                          disabled={bulkBusy}
                          className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] text-ink transition-colors hover:bg-surface disabled:opacity-50"
                        >
                          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-brand text-[9px] font-bold text-white">
                            {m.name?.charAt(0)?.toUpperCase() || m.email?.charAt(0)?.toUpperCase() || "?"}
                          </span>
                          <span className="truncate">{m.name || m.email}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <span className="mx-1 h-5 w-px bg-line" />
                <button
                  onClick={() => {
                    if (window.confirm(`Delete ${selectedIds.size} task${selectedIds.size === 1 ? "" : "s"}?`)) {
                      runBulkAction("delete");
                    }
                  }}
                  disabled={bulkBusy}
                  className="rounded-lg px-2.5 py-1.5 text-[12px] font-medium text-red-600 transition-colors hover:bg-red-50 disabled:opacity-50"
                >
                  Delete
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* Export Board Modal */}
      <ExportProjectModal
        open={exportModalOpen}
        onClose={() => setExportModalOpen(false)}
        board={board}
        boardId={boardId}
      />

      <ToastContainer toast={toast} onDone={() => setToast(null)} />
    </div>
  );
}
