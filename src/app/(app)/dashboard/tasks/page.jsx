"use client";

import { useEffect, useState, useCallback, useMemo, useRef } from "react";
import Link from "next/link";
import {
  CalendarClock, CheckCircle2, SlidersHorizontal, ArrowUpDown, Flag, Calendar,
  MessageSquare, Paperclip, ListChecks, FolderKanban, Loader2, Inbox,
  AlertTriangle, Sun, Clock, ChevronDown, X, Search,
} from "lucide-react";
import { PRIORITIES, getPriority } from "@/lib/priority";
import { CustomDropdown } from "@/components/dashboard/NewTaskModal";
import DatePicker from "@/components/dashboard/DatePicker";
import TimeSummaryCard from "@/components/dashboard/TimeSummaryCard";

const PRIORITY_ORDER = { urgent: 0, high: 1, medium: 2, low: 3, none: 4 };

const STAT_TONES = {
  neutral: { icon: "text-gray-400", sub: "text-muted", ring: "ring-gray-400/40" },
  brand: { icon: "text-brand", sub: "text-brand", ring: "ring-brand/40" },
  good: { icon: "text-green-500", sub: "text-green-500", ring: "ring-green-500/40" },
  danger: { icon: "text-red-500", sub: "text-red-500", ring: "ring-red-500/40" },
  warn: { icon: "text-amber-500", sub: "text-amber-500", ring: "ring-amber-500/40" },
};

function dueParts(dueDate) {
  return String(dueDate).slice(0, 10).split("-").map(Number);
}

function isOverdue(task) {
  if (!task.dueDate) return false;
  if (task.column?.name?.toLowerCase() === "done") return false;
  const [y, m, d] = dueParts(task.dueDate);
  const due = new Date(y, m - 1, d);
  const t = new Date();
  t.setHours(0, 0, 0, 0);
  return due < t;
}

function isDueToday(task) {
  if (!task.dueDate) return false;
  const [y, m, d] = dueParts(task.dueDate);
  const now = new Date();
  return y === now.getFullYear() && m - 1 === now.getMonth() && d === now.getDate();
}

function formatDue(task) {
  if (!task.dueDate) return null;
  const d = new Date(task.dueDate);
  if (isOverdue(task)) {
    const days = Math.floor((Date.now() - d.getTime()) / 86400000);
    if (days === 0) return "Due yesterday";
    return `${days}d overdue`;
  }
  if (isDueToday(task)) return "Due today";
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function StatCard({ icon: Icon, label, value, sub, tone = "neutral", active = false, clickable = false, onClick }) {
  const t = STAT_TONES[tone];
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!clickable}
      className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3.5 py-3 text-left transition-all disabled:cursor-default ${
        active
          ? `border-transparent bg-card ring-2 ${t.ring}`
          : clickable
          ? "border-line bg-card hover:border-strong hover:shadow-sm"
          : "border-line bg-card"
      }`}
    >
      <div className="min-w-0">
        <div className="text-[22px] font-bold leading-none tracking-tight text-ink">{value}</div>
        <div className="mt-2 truncate text-[12px] font-medium text-ink">{label}</div>
        <div className={`mt-px truncate text-[11px] font-medium ${t.sub}`}>{sub}</div>
      </div>
      <Icon strokeWidth={2} className={`h-5 w-5 shrink-0 ${t.icon}`} />
    </button>
  );
}

function PriorityDot({ value }) {
  const p = getPriority(value);
  if (!p.color) return <span className="h-1.5 w-1.5 rounded-full bg-[#D1D5DB] dark:bg-[#2e2e2e]" />;
  return <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: p.color }} />;
}

function LabelChip({ label }) {
  return (
    <span
      className="inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-medium"
      style={{ backgroundColor: `${label.color}18`, color: label.color }}
    >
      {label.name}
    </span>
  );
}

function TaskRow({ task }) {
  const overdue = isOverdue(task);
  const today = isDueToday(task);
  const due = formatDue(task);
  const priority = getPriority(task.priority);
  const subtasksDone = task._count?.subtasks || 0;

  return (
    <Link
      href={`/dashboard?b=${task.boardId}&task=${task.id}`}
      className="group relative flex items-center gap-3 border-t border-line px-4 py-3 transition-colors hover:bg-surface/60"
    >
      {overdue && <span className="absolute inset-y-0 left-0 w-0.5 bg-red-500" />}
      <span className="mt-0.5 flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-md border border-line bg-card transition-colors group-hover:border-brand/40">
        <PriorityDot value={task.priority} />
      </span>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="truncate text-[13px] font-medium text-ink group-hover:text-brand">{task.title}</span>
          {task.labels?.slice(0, 3).map((l) => <LabelChip key={l.id} label={l} />)}
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted">
          <span className="inline-flex items-center gap-1">
            <FolderKanban size={10} />
            {task.board?.emoji ? `${task.board.emoji} ` : ""}{task.board?.name || "Unknown"}
          </span>
          <span className="text-[#D1D5DB]">·</span>
          <span className="inline-flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: task.column?.color || "#9CA3AF" }} />
            {task.column?.name || "?"}
          </span>
          {subtasksDone > 0 && (
            <>
              <span className="text-[#D1D5DB]">·</span>
              <span className="inline-flex items-center gap-1"><ListChecks size={10} />{subtasksDone}</span>
            </>
          )}
          {(task._count?.comments || 0) > 0 && (
            <>
              <span className="text-[#D1D5DB]">·</span>
              <span className="inline-flex items-center gap-1"><MessageSquare size={10} />{task._count.comments}</span>
            </>
          )}
          {(task._count?.attachments || 0) > 0 && (
            <>
              <span className="text-[#D1D5DB]">·</span>
              <span className="inline-flex items-center gap-1"><Paperclip size={10} />{task._count.attachments}</span>
            </>
          )}
        </div>
      </div>

      {due && (
        <span
          className={`inline-flex flex-shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
            overdue ? "bg-red-50 text-red-600" : today ? "bg-amber-50 text-amber-700" : "bg-surface text-muted"
          }`}
        >
          <Calendar size={10} />
          {due}
        </span>
      )}

      <span
        className="hidden flex-shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium sm:inline-flex"
        style={priority.color ? { backgroundColor: `${priority.color}15`, color: priority.color } : { color: "#9CA3AF" }}
      >
        <Flag size={10} />
        {priority.label}
      </span>
    </Link>
  );
}

function GroupHeader({ icon: Icon, label, count, color, bg }) {
  return (
    <div className="flex items-center gap-2 border-t border-line bg-surface/50 px-4 py-2 first:border-t-0">
      <span className="flex h-5 w-5 items-center justify-center rounded" style={{ backgroundColor: bg, color }}>
        <Icon size={12} />
      </span>
      <span className="text-[12px] font-semibold text-ink">{label}</span>
      <span className="rounded-full bg-card px-1.5 py-0.5 text-[10px] font-semibold text-muted">{count}</span>
    </div>
  );
}

const SORT_OPTIONS = [
  { id: "dueDate", label: "Due date" },
  { id: "priority", label: "Priority" },
  { id: "title", label: "Title" },
  { id: "createdAt", label: "Created" },
  { id: "board", label: "Project" },
];

export default function MyTasksPage() {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [workspaces, setWorkspaces] = useState([]);
  const [workspaceId, setWorkspaceId] = useState("");
  const [filterOpen, setFilterOpen] = useState(false);
  const [sortOpen, setSortOpen] = useState(false);
  const [filterPriority, setFilterPriority] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [filterBoardId, setFilterBoardId] = useState("");
  const [filterDueFrom, setFilterDueFrom] = useState("");
  const [filterDueTo, setFilterDueTo] = useState("");
  const [quickFilter, setQuickFilter] = useState(""); // overdue | today
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState("dueDate");
  const [sortDir, setSortDir] = useState("asc");
  const filterRef = useRef(null);
  const sortRef = useRef(null);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.workspaces) {
          setWorkspaces(data.workspaces);
          setWorkspaceId(data.workspaces[0]?.id || "");
        }
      })
      .catch(() => {});
  }, []);

  const loadTasks = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (workspaceId) params.set("workspaceId", workspaceId);
      const res = await fetch(`/api/tasks/mine?${params}`);
      if (res.ok) {
        const data = await res.json();
        setTasks(data.tasks || []);
      }
    } catch {}
    setLoading(false);
  }, [workspaceId]);

  useEffect(() => {
    (async () => {
      await Promise.resolve(); // yield so setState is not synchronous within the effect
      await loadTasks();
    })();
  }, [loadTasks]);

  // Close dropdowns on outside click
  useEffect(() => {
    function handleClick(e) {
      if (filterRef.current && !filterRef.current.contains(e.target)) setFilterOpen(false);
      if (sortRef.current && !sortRef.current.contains(e.target)) setSortOpen(false);
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const boards = useMemo(() => {
    const seen = new Map();
    tasks.forEach((t) => { if (t.board && !seen.has(t.board.id)) seen.set(t.board.id, t.board); });
    return [...seen.values()];
  }, [tasks]);

  const columns = useMemo(() => {
    const seen = new Map();
    tasks.forEach((t) => { if (t.column && !seen.has(t.column.id)) seen.set(t.column.id, t.column); });
    return [...seen.values()];
  }, [tasks]);

  const filtered = useMemo(() => {
    let list = tasks;
    if (quickFilter === "overdue") list = list.filter(isOverdue);
    else if (quickFilter === "today") list = list.filter(isDueToday);
    if (filterPriority) list = list.filter((t) => t.priority === filterPriority);
    if (filterStatus) list = list.filter((t) => t.column?.name?.toLowerCase() === filterStatus.toLowerCase());
    if (filterBoardId) list = list.filter((t) => t.boardId === filterBoardId);
    if (filterDueFrom) list = list.filter((t) => t.dueDate && new Date(t.dueDate) >= new Date(filterDueFrom + "T00:00:00"));
    if (filterDueTo) list = list.filter((t) => t.dueDate && new Date(t.dueDate) <= new Date(filterDueTo + "T23:59:59"));
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      list = list.filter((t) => t.title.toLowerCase().includes(q));
    }

    const dir = sortDir === "desc" ? -1 : 1;
    return [...list].sort((a, b) => {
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
        case "board":
          return (a.board?.name || "").localeCompare(b.board?.name || "") * dir;
        default:
          return 0;
      }
    });
  }, [tasks, quickFilter, filterPriority, filterStatus, filterBoardId, filterDueFrom, filterDueTo, searchQuery, sortBy, sortDir]);

  // Group by due bucket (only when default sort is active)
  const grouped = useMemo(() => {
    if (sortBy !== "dueDate" || sortDir !== "asc") return null;
    const groups = { overdue: [], today: [], upcoming: [], none: [] };
    filtered.forEach((t) => {
      if (!t.dueDate) groups.none.push(t);
      else if (isOverdue(t)) groups.overdue.push(t);
      else if (isDueToday(t)) groups.today.push(t);
      else groups.upcoming.push(t);
    });
    return groups;
  }, [filtered, sortBy, sortDir]);

  const hasFilters = !!quickFilter || !!filterPriority || !!filterStatus || !!filterBoardId || !!filterDueFrom || !!filterDueTo || !!searchQuery.trim();

  function clearFilters() {
    setQuickFilter("");
    setFilterPriority("");
    setFilterStatus("");
    setFilterBoardId("");
    setFilterDueFrom("");
    setFilterDueTo("");
    setSearchQuery("");
  }

  const overdueCount = tasks.filter(isOverdue).length;
  const todayCount = tasks.filter(isDueToday).length;
  const doneCount = tasks.filter((t) => t.column?.name?.toLowerCase() === "done").length;
  const donePct = tasks.length ? Math.round((doneCount / tasks.length) * 100) : 0;

  const statCards = [
    {
      id: "",
      icon: ListChecks,
      tone: "neutral",
      label: "Total",
      value: tasks.length,
      sub: "Assigned to you",
    },
    {
      id: "today",
      icon: CalendarClock,
      tone: "warn",
      label: "Due today",
      value: todayCount,
      sub: todayCount > 0 ? "Needs attention" : "Nothing due",
    },
    {
      id: "overdue",
      icon: AlertTriangle,
      tone: "danger",
      label: "Overdue",
      value: overdueCount,
      sub: overdueCount > 0 ? "Past the due date" : "All clear",
    },
    {
      id: "",
      icon: CheckCircle2,
      tone: "good",
      label: "Done",
      value: doneCount,
      sub: `${donePct}% of all tasks`,
    },
  ];

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="mx-auto w-full max-w-6xl p-4 sm:p-6">
        {/* Header */}
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-[24px] font-bold tracking-tight text-ink">My Tasks</h1>
            <p className="mt-1 text-[13px] text-muted">
              Everything assigned to you, across all projects.
            </p>
          </div>
          {workspaces.length > 1 && (
            <CustomDropdown
              compact
              value={workspaceId}
              options={workspaces.map((w) => ({ id: w.id, name: w.name }))}
              onChange={setWorkspaceId}
              placeholder="Workspace"
            />
          )}
        </div>

        {/* Stat cards */}
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {statCards.map((s) => {
            const clickable = s.id === "overdue" || s.id === "today";
            const active = clickable && quickFilter === s.id;
            return (
              <StatCard
                key={s.label}
                icon={s.icon}
                tone={s.tone}
                label={s.label}
                value={s.value}
                sub={s.sub}
                active={active}
                clickable={clickable}
                onClick={() => clickable && setQuickFilter(quickFilter === s.id ? "" : s.id)}
              />
            );
          })}
        </div>

        {/* Toolbar */}
        <div className="mt-6 flex flex-wrap items-center gap-2">
          {/* Search */}
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#B9BDC6]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search tasks..."
              className="h-9 w-full rounded-lg border border-line bg-card pl-8 pr-3 text-[13px] text-ink placeholder:text-faint focus:border-brand focus:outline-none"
            />
          </div>

          {/* Filter */}
          <div className="relative" ref={filterRef}>
            <button
              onClick={() => { setFilterOpen(!filterOpen); setSortOpen(false); }}
              className={`flex h-9 items-center gap-1.5 rounded-lg border px-3 text-[13px] font-medium transition-colors ${
                hasFilters
                  ? "border-brand/40 bg-brand/5 text-brand"
                  : "border-line bg-card text-muted hover:bg-surface hover:text-ink"
              }`}
            >
              <SlidersHorizontal size={14} />
              Filter
            </button>
            {filterOpen && (
              <div className="absolute left-0 top-full z-50 mt-1.5 max-h-[70vh] w-80 overflow-x-hidden overflow-y-auto rounded-xl border border-line bg-card py-2 shadow-lg">
                {hasFilters && (
                  <div className="flex items-center justify-between border-b border-line px-3 pb-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Filters</p>
                    <button onClick={clearFilters} className="text-[11px] font-medium text-brand hover:underline">Clear all</button>
                  </div>
                )}

                <div className="px-3 pt-2 pb-1">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Project</p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    <button
                      onClick={() => setFilterBoardId("")}
                      className={`rounded-full border px-2 py-0.5 text-[11px] font-medium transition-colors ${!filterBoardId ? "border-transparent bg-brand/10 text-brand" : "border-line bg-card text-muted hover:border-strong hover:text-ink"}`}
                    >All</button>
                    {boards.map((b) => (
                      <button
                        key={b.id}
                        onClick={() => setFilterBoardId(filterBoardId === b.id ? "" : b.id)}
                        className={`rounded-full border px-2 py-0.5 text-[11px] font-medium transition-colors ${filterBoardId === b.id ? "border-transparent bg-brand/10 text-brand" : "border-line bg-card text-muted hover:border-strong hover:text-ink"}`}
                      >{b.emoji ? `${b.emoji} ` : ""}{b.name}</button>
                    ))}
                  </div>
                </div>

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

                <div className="px-3 pt-3 pb-1">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Status</p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {columns.map((col) => (
                      <button
                        key={col.id}
                        onClick={() => setFilterStatus(filterStatus === col.name ? "" : col.name)}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium transition-colors ${filterStatus === col.name ? "border-transparent" : "border-line bg-card text-muted hover:border-strong hover:text-ink"}`}
                        style={filterStatus === col.name ? { backgroundColor: `${col.color}15`, color: col.color } : undefined}
                      >
                        <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: col.color }} />
                        {col.name}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="px-3 pt-3 pb-1">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Due date</p>
                  <div className="mt-1.5 flex items-center gap-2">
                    <div className="flex-1"><DatePicker compact value={filterDueFrom} onChange={setFilterDueFrom} /></div>
                    <span className="text-[11px] text-muted">to</span>
                    <div className="flex-1"><DatePicker compact value={filterDueTo} onChange={setFilterDueTo} /></div>
                  </div>
                  {(filterDueFrom || filterDueTo) && (
                    <button onClick={() => { setFilterDueFrom(""); setFilterDueTo(""); }} className="mt-1.5 text-[11px] font-medium text-brand hover:underline">
                      Clear dates
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Sort */}
          <div className="relative" ref={sortRef}>
            <button
              onClick={() => { setSortOpen(!sortOpen); setFilterOpen(false); }}
              className="flex h-9 items-center gap-1.5 rounded-lg border border-line bg-card px-3 text-[13px] font-medium text-muted transition-colors hover:bg-surface hover:text-ink"
            >
              <ArrowUpDown size={14} />
              {SORT_OPTIONS.find((o) => o.id === sortBy)?.label}
              <ChevronDown size={13} className={`transition-transform ${sortOpen ? "rotate-180" : ""}`} />
            </button>
            {sortOpen && (
              <div className="absolute left-0 top-full z-50 mt-1.5 w-44 rounded-xl border border-line bg-card py-1.5 shadow-lg">
                {SORT_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    onClick={() => { setSortBy(opt.id); setSortOpen(false); }}
                    className={`flex w-full items-center px-3 py-1.5 text-left text-[13px] transition-colors hover:bg-surface ${
                      sortBy === opt.id ? "font-semibold text-brand" : "text-ink"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
                <div className="my-1 border-t border-line" />
                <button
                  onClick={() => setSortDir((d) => (d === "asc" ? "desc" : "asc"))}
                  className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[13px] text-muted transition-colors hover:bg-surface hover:text-ink"
                >
                  <ArrowUpDown size={12} />
                  {sortDir === "asc" ? "Ascending" : "Descending"}
                </button>
              </div>
            )}
          </div>

          {/* Active filter chips */}
          {hasFilters && (
            <div className="flex flex-wrap items-center gap-1.5">
              {quickFilter && (
                <button onClick={() => setQuickFilter("")} className="inline-flex items-center gap-1 rounded-full bg-brand/10 px-2.5 py-1 text-[11px] font-medium text-brand">
                  {quickFilter === "overdue" ? "Overdue" : "Due today"} <X size={11} />
                </button>
              )}
              {filterPriority && (
                <button onClick={() => setFilterPriority("")} className="inline-flex items-center gap-1 rounded-full bg-brand/10 px-2.5 py-1 text-[11px] font-medium text-brand">
                  {PRIORITIES.find((p) => p.id === filterPriority)?.label} <X size={11} />
                </button>
              )}
              {filterStatus && (
                <button onClick={() => setFilterStatus("")} className="inline-flex items-center gap-1 rounded-full bg-brand/10 px-2.5 py-1 text-[11px] font-medium text-brand">
                  {filterStatus} <X size={11} />
                </button>
              )}
              {filterBoardId && (
                <button onClick={() => setFilterBoardId("")} className="inline-flex items-center gap-1 rounded-full bg-brand/10 px-2.5 py-1 text-[11px] font-medium text-brand">
                  {boards.find((b) => b.id === filterBoardId)?.name} <X size={11} />
                </button>
              )}
              <button onClick={clearFilters} className="text-[11px] font-medium text-muted hover:text-ink">Clear all</button>
            </div>
          )}
        </div>

        {/* Task list */}
        {loading ? (
          <div className="mt-16 flex items-center justify-center gap-2 text-[13px] text-muted">
            <Loader2 size={16} className="animate-spin" />
            Loading tasks...
          </div>
        ) : filtered.length === 0 ? (
          <div className="mt-16 flex flex-col items-center gap-3 rounded-2xl border border-dashed border-line bg-card/50 py-16 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-surface">
              <Inbox size={22} className="text-[#B9BDC6]" />
            </span>
            <p className="text-[14px] font-medium text-ink">
              {hasFilters ? "No tasks match these filters." : "No tasks assigned to you."}
            </p>
            <p className="text-[13px] text-muted">
              {hasFilters ? "Try adjusting your filters or search." : "Tasks assigned to you will show up here."}
            </p>
          </div>
        ) : grouped ? (
          <div className="mt-4 overflow-hidden rounded-xl border border-line bg-card">
            {grouped.overdue.length > 0 && (
              <>
                <GroupHeader icon={AlertTriangle} label="Overdue" count={grouped.overdue.length} color="#DC2626" bg="#DC262615" />
                {grouped.overdue.map((task) => <TaskRow key={task.id} task={task} />)}
              </>
            )}
            {grouped.today.length > 0 && (
              <>
                <GroupHeader icon={Sun} label="Today" count={grouped.today.length} color="#D97706" bg="#D9770615" />
                {grouped.today.map((task) => <TaskRow key={task.id} task={task} />)}
              </>
            )}
            {grouped.upcoming.length > 0 && (
              <>
                <GroupHeader icon={Calendar} label="Upcoming" count={grouped.upcoming.length} color="#2563EB" bg="#2563EB15" />
                {grouped.upcoming.map((task) => <TaskRow key={task.id} task={task} />)}
              </>
            )}
            {grouped.none.length > 0 && (
              <>
                <GroupHeader icon={Clock} label="No due date" count={grouped.none.length} color="#6B6B6B" bg="#0a0a0a10" />
                {grouped.none.map((task) => <TaskRow key={task.id} task={task} />)}
              </>
            )}
          </div>
        ) : (
          <div className="mt-4 overflow-hidden rounded-xl border border-line bg-card">
            {filtered.map((task) => <TaskRow key={task.id} task={task} />)}
          </div>
        )}

        {/* Estimate vs actual */}
        {!loading && <TimeSummaryCard scope={workspaceId ? "workspace" : "mine"} workspaceId={workspaceId || undefined} />}
      </div>
    </div>
  );
}