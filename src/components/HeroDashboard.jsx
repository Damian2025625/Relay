"use client";

import { motion, useReducedMotion } from "framer-motion";
import {
  AlertTriangle,
  Bell,
  Bookmark,
  Calendar,
  CalendarDays,
  Check,
  CheckSquare,
  ChevronDown,
  ChevronLeft,
  ClipboardList,
  Columns3,
  Flag,
  FolderKanban,
  Inbox,
  LayoutDashboard,
  List,
  Maximize2,
  MessageSquare,
  MoreHorizontal,
  Plus,
  Search,
  Settings,
  SlidersHorizontal,
  Square,
  UserPlus,
  Users,
} from "lucide-react";

const navTop = [
  { icon: LayoutDashboard, label: "Dashboard", active: true },
  { icon: CheckSquare, label: "My Tasks" },
  { icon: ClipboardList, label: "Forms" },
  { icon: FolderKanban, label: "Projects" },
];

const navBottom = [
  { icon: Users, label: "Teams" },
  { icon: Inbox, label: "Inbox" },
  { icon: Settings, label: "Settings" },
];

const viewBtns = [
  { icon: Columns3, label: "Kanban", active: true },
  { icon: List, label: "List" },
  { icon: CalendarDays, label: "Calendar" },
];

const stats = [
  {
    value: "4",
    label: "To Do",
    sub: "This week",
    subColor: "#6B6B6B",
    icon: "circle",
  },
  {
    value: "2",
    label: "In Progress",
    sub: "On track",
    subColor: "#2563EB",
    icon: "ring",
  },
  {
    value: "3",
    label: "Completed",
    sub: "3 total",
    subColor: "#16A34A",
    icon: "check",
  },
  {
    value: "1",
    label: "Overdue",
    sub: "Needs attention",
    subColor: "#DC2626",
    icon: "alert",
  },
];

const columns = [
  {
    title: "To Do",
    count: 4,
    dot: "#6B7280",
    cards: [
      {
        labels: ["#2563EB", "#7C3AED"],
        title: "Design landing page hero",
        due: "Oct 2",
        comments: 3,
        assignee: { letter: "A", name: "Ana" },
      },
      {
        labels: ["#F97316"],
        title: "Write launch email",
        due: "Oct 4",
        assignee: { letter: "M", name: "Maya" },
      },
      {
        title: "Fix mobile responsiveness",
        due: "Oct 1",
        overdue: true,
        assignee: { letter: "S", name: "Sara" },
      },
      {
        title: "Set up analytics events",
        assignee: { letter: "A", name: "Ana" },
      },
    ],
  },
  {
    title: "In Progress",
    count: 2,
    dot: "#2563EB",
    cards: [
      {
        labels: ["#2563EB"],
        title: "API Integration",
        progress: { done: 2, total: 4 },
        prio: { label: "High", color: "#DC2626" },
        assignee: { letter: "A", name: "Ana" },
        dragging: true,
      },
      {
        labels: ["#2563EB"],
        title: "Build pricing section",
        due: "Oct 5",
        assignee: { letter: "J", name: "James" },
      },
    ],
  },
  {
    title: "Review",
    count: 1,
    dot: "#7C3AED",
    cards: [
      {
        labels: ["#7C3AED"],
        title: "Review dashboard design",
        progress: { done: 3, total: 5 },
        comments: 2,
        assignee: { letter: "A", name: "Ana" },
      },
    ],
  },
  {
    title: "Done",
    count: 3,
    dot: "#16A34A",
    cards: [
      {
        done: true,
        title: "Create brand board",
        due: "Oct 5",
        assignee: { letter: "A", name: "Ana" },
      },
      {
        done: true,
        title: "Setup repository",
        due: "Oct 4",
        assignee: { letter: "D", name: "Damian" },
      },
      {
        done: true,
        title: "Define color palette",
        due: "Oct 3",
        assignee: { letter: "A", name: "Ana" },
      },
    ],
  },
];

function Photo({ person, className = "h-7 w-7 text-[10px]" }) {
  if (person.img) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={person.img}
        alt={person.letter}
        className={`shrink-0 rounded-full border-2 border-white object-cover ${className}`}
      />
    );
  }
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-full border-2 border-white font-bold text-white ${className}`}
      style={{ background: `linear-gradient(135deg, ${person.from}, ${person.to})` }}
    >
      {person.letter}
    </span>
  );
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

function Card({ card }) {
  return (
    <div
      className={`group rounded-lg border p-3 transition-shadow ${
        card.overdue
          ? "border-red-200 bg-red-50/50 hover:shadow-md"
          : "border-line bg-card hover:shadow-md"
      } ${card.dragging ? "z-20 -rotate-2 shadow-[0_12px_32px_-8px_rgba(0,0,0,0.25)]" : ""}`}
    >
      {card.labels && (
        <div className="mb-2 flex gap-1">
          {card.labels.map((color) => (
            <span
              key={color}
              className="h-[3px] flex-1 rounded-full"
              style={{ backgroundColor: color }}
            />
          ))}
        </div>
      )}

      <div className="flex items-start gap-2">
        <span
          className={`mt-[1px] flex h-[18px] w-[18px] flex-shrink-0 items-center justify-center rounded-full border ${
            card.done
              ? "border-green-600 bg-green-600 text-white"
              : "border-strong bg-card text-transparent"
          }`}
        >
          {card.done && <Check size={12} strokeWidth={3} />}
        </span>
        <p
          className={`text-[13px] font-medium leading-snug ${
            card.done ? "text-muted line-through" : "text-ink"
          }`}
        >
          {card.title}
        </p>
      </div>

      {card.progress && (
        <div className="mt-2 flex items-center gap-2 pl-[26px]">
          <div className="h-1 flex-1 overflow-hidden rounded-full bg-line">
            <div
              className="h-full rounded-full bg-brand"
              style={{ width: `${(card.progress.done / card.progress.total) * 100}%` }}
            />
          </div>
          <span className="text-[10px] font-semibold text-muted">
            {card.progress.done}/{card.progress.total}
          </span>
        </div>
      )}

      <div className="mt-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          {card.prio && (
            <span
              className="inline-flex items-center gap-0.5 text-[11px] font-medium"
              style={{ color: card.prio.color }}
            >
              <Flag size={11} />
              {card.prio.label}
            </span>
          )}
          {card.due && (
            <span
              className={`inline-flex items-center gap-1 whitespace-nowrap text-[11px] ${
                card.overdue ? "font-semibold text-red-600" : "text-muted"
              }`}
            >
              {card.overdue ? <AlertTriangle size={11} /> : <Calendar size={11} />}
              {card.due}
            </span>
          )}
          {card.overdue && (
            <span className="inline-flex shrink-0 rounded-full bg-red-100 px-1.5 py-0.5 text-[10px] font-bold text-red-700">
              Overdue
            </span>
          )}
          {card.comments && (
            <span className="inline-flex items-center gap-0.5 whitespace-nowrap text-[11px] text-muted">
              <MessageSquare size={11} />
              {card.comments}
            </span>
          )}
        </div>
        {card.assignee && (
          <span
            className="flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full bg-brand text-[9px] font-semibold text-white"
            title={card.assignee.name}
          >
            {card.assignee.letter}
          </span>
        )}
      </div>
    </div>
  );
}

function Cursor({ color, name, className, delay = 0 }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={`pointer-events-none absolute z-30 flex items-start gap-1 ${className}`}
      animate={reduce ? {} : { x: [0, 10, -6, 0], y: [0, -8, 5, 0] }}
      transition={{ duration: 7, repeat: Infinity, ease: "easeInOut", delay }}
    >
      <svg width="18" height="18" viewBox="0 0 18 18" fill={color}>
        <path d="M2 2 L2 14.5 L6.1 10.8 L8.6 16 L11.2 14.9 L8.7 9.8 L13.4 9.8 Z" />
      </svg>
      <span
        className="mt-3 rounded-full px-2.5 py-1 text-[12px] font-medium text-white"
        style={{ backgroundColor: color }}
      >
        {name}
      </span>
    </motion.div>
  );
}

export default function HeroDashboard() {
  return (
    <div className="flex w-full bg-card text-left">
      {/* Sidebar */}
      <aside className="hidden w-[240px] shrink-0 flex-col border-r border-line bg-card md:flex">
        <div className="px-5 pt-5 pb-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/logo-full-black.png" alt="Relay" className="h-7 w-auto" />
        </div>

        {/* Workspace switcher */}
        <div className="px-3 pb-3">
          <div className="flex w-full items-center gap-3 rounded-lg bg-surface px-3 py-2.5">
            <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-brand text-[14px] font-bold text-white">
              A
            </span>
            <span className="flex-1 truncate text-left text-[14px] font-medium text-ink">
              Acme Team
            </span>
            <ChevronDown size={16} className="flex-shrink-0 text-muted" />
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-1">
          {navTop.map((item) => (
            <span
              key={item.label}
              className={`mb-0.5 flex items-center gap-3 rounded-lg px-3 py-2.5 text-[14px] font-medium ${
                item.active ? "bg-brand text-white" : "text-ink hover:bg-surface"
              }`}
            >
              <item.icon size={18} strokeWidth={item.active ? 2.2 : 2} className="flex-shrink-0" />
              {item.label}
            </span>
          ))}

          <div className="my-2" />

          {navBottom.map((item) => (
            <span
              key={item.label}
              className="mb-0.5 flex items-center gap-3 rounded-lg px-3 py-2.5 text-[14px] font-medium text-ink hover:bg-surface"
            >
              <item.icon size={18} className="flex-shrink-0" />
              {item.label}
            </span>
          ))}
        </nav>

        {/* Invite members */}
        <div className="px-3 pb-2">
          <div className="flex w-full items-center gap-3 rounded-lg border border-line px-3 py-3">
            <UserPlus size={18} className="flex-shrink-0 text-brand" />
            <div className="text-left">
              <p className="text-[13px] font-semibold text-brand">Invite members</p>
              <p className="text-[12px] text-muted">Collaborate with your team</p>
            </div>
          </div>
        </div>

        {/* User */}
        <div className="px-3 pb-4">
          <div className="flex items-center gap-3 rounded-lg px-3 py-2.5">
            <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-brand text-[12px] font-semibold text-white">
              D
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <p className="truncate text-[13px] font-medium text-ink">Damian N.</p>
                <span className="flex-shrink-0 rounded bg-brand/10 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-brand">
                  owner
                </span>
              </div>
              <p className="truncate text-[12px] text-muted">damian@acme.co</p>
            </div>
            <span className="flex-shrink-0 text-[16px] leading-none text-muted">···</span>
          </div>
        </div>
      </aside>

      {/* Right side */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top bar */}
        <header className="flex h-16 shrink-0 items-center justify-between gap-2 border-b border-line bg-card px-2  md:px-4">
          {/* Project switcher */}
          <div className="flex min-w-0 items-center gap-2 rounded-lg px-2 py-1.5">
            <span className="truncate text-[18px] font-semibold text-ink">Sprint 4</span>
            <ChevronDown size={16} className="flex-shrink-0 text-muted" />
          </div>

          {/* Right side */}
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="hidden h-9 w-[260px] items-center gap-2.5 rounded-lg border border-line bg-card px-3 sm:flex">
              <Search size={15} className="text-muted" />
              <span className="flex-1 text-[13px] text-muted">Search</span>
              <kbd className="rounded border border-line bg-surface px-1.5 py-0.5 text-[11px] font-medium text-muted">
                ⌘ + K
              </kbd>
            </div>

            {/* Notifications */}
            <div className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-card">
              <Bell size={17} className="text-ink" />
              <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-bold leading-none text-white">
                3
              </span>
            </div>

            {/* Avatar stack: board presence + me */}
            <div className="flex items-center -space-x-4" title="3 others viewing this board">
              <Photo person={{ letter: "S", img: "/images/avatars/sara.jpg" }} className="h-9 w-9 text-[11px]" />
              <Photo person={{ letter: "J", img: "/images/avatars/james.jpg" }} className="h-9 w-9 text-[11px]" />
              <Photo person={{ letter: "K", img: "/images/avatars/kira.jpg" }} className="h-9 w-9 text-[11px]" />
              <span className="relative">
                <Photo person={{ letter: "D", img: "/images/avatars/damian.jpg" }} className="h-9 w-9 text-[13px]" />
                <span className="absolute left-6 top-6.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-green-500" />
              </span>
            </div>

            {/* New Task */}
            <div className="flex h-9 items-center gap-2 rounded-lg bg-brand px-3 text-[13px] font-semibold text-white sm:px-4">
              <Plus size={15} strokeWidth={2.5} />
              <span className="hidden sm:inline">New Task</span>
            </div>
          </div>
        </header>

        {/* Board header */}
        <div className="border-b border-line bg-card px-4 py-3 sm:px-6 sm:py-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <h1 className="text-[20px] font-bold tracking-[-0.01em] text-ink">Sprint 4</h1>
              <p className="mt-0.5 max-w-[560px] truncate text-[13px] text-muted">
                Ship the new marketing site
              </p>
              <p className="mt-0.5 text-[13px] text-muted">10 tasks · Updated just now</p>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              {/* Board settings */}
              <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-card text-muted">
                <Settings size={14} />
              </span>

              {/* View toggle */}
              <div className="flex items-center rounded-lg border border-line bg-card p-0.5">
                {viewBtns.map(({ icon: Icon, label, active }) => (
                  <span
                    key={label}
                    className={`flex items-center gap-1.5 rounded-md px-2 py-1.5 text-[12px] font-medium sm:px-3 ${
                      active ? "bg-surface text-ink" : "text-muted hover:text-ink"
                    }`}
                  >
                    <Icon size={14} />
                    <span className="hidden sm:inline">{label}</span>
                  </span>
                ))}
                <span className="flex items-center gap-1 rounded-md px-2 py-1.5 text-[12px] font-medium text-muted">
                  <ChevronDown size={13} />
                </span>
              </div>

              {/* Select */}
              <span className="flex h-8 items-center gap-1.5 rounded-lg border border-line bg-card px-2 text-[12px] font-medium text-muted sm:px-3">
                <Square size={13} />
                <span className="hidden sm:inline">Select</span>
              </span>

              {/* Focus */}
              <span className="flex h-8 items-center gap-1.5 rounded-lg border border-line bg-card px-2 text-[12px] font-medium text-muted sm:px-3">
                <Maximize2 size={13} />
                <span className="hidden sm:inline">Focus</span>
              </span>

              {/* Views */}
              <span className="flex h-8 items-center gap-1.5 rounded-lg border border-line bg-card px-2 text-[12px] font-medium text-muted sm:px-3">
                <Bookmark size={13} />
                <span className="hidden sm:inline">Views</span>
              </span>

              {/* Filter */}
              <span className="flex h-8 items-center gap-1.5 rounded-lg border border-line bg-card px-2 text-[12px] font-medium text-muted sm:px-3">
                <SlidersHorizontal size={13} />
                <span className="hidden sm:inline">Filter</span>
              </span>
            </div>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 gap-3 border-b border-line bg-card px-4 py-3 sm:grid-cols-4 sm:px-6 sm:py-4">
          {stats.map((stat) => (
            <div
              key={stat.label}
              className="flex items-center justify-between rounded-xl border border-line px-3 py-2.5 sm:px-4 sm:py-3"
            >
              <div>
                <p className="text-[26px] font-bold leading-none text-ink sm:text-[32px]">
                  {stat.value}
                </p>
                <p className="mt-2 text-xs text-ink sm:mt-3">{stat.label}</p>
                <p className="text-xs font-medium" style={{ color: stat.subColor }}>
                  {stat.sub}
                </p>
              </div>
              <StatIcon type={stat.icon} />
            </div>
          ))}
        </div>

        {/* Board */}
        <main className="relative min-h-0 flex-1 overflow-hidden p-4 sm:p-6">
          <div className="flex gap-4 overflow-x-auto pb-1">
            {columns.map((col) => (
              <div
                key={col.title}
                className="flex min-h-[300px] min-w-0 shrink-0 grow-0 basis-[70vw] flex-col rounded-xl bg-column p-3 sm:basis-[280px] lg:min-h-[420px]"
              >
                {/* Column header */}
                <div className="mb-3 flex items-center justify-between px-1">
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 flex-shrink-0 rounded-full"
                      style={{ backgroundColor: col.dot }}
                    />
                    <span className="truncate text-[13px] font-semibold text-ink">
                      {col.title}
                    </span>
                    <span className="flex h-5 min-w-[20px] flex-shrink-0 items-center justify-center rounded-full bg-pill px-1.5 text-[11px] font-medium text-muted">
                      {col.count}
                    </span>
                  </div>
                  <div className="flex flex-shrink-0 items-center gap-1">
                    <span className="flex h-6 w-6 items-center justify-center rounded-md text-muted">
                      <ChevronLeft size={14} />
                    </span>
                    <span className="flex h-6 w-6 items-center justify-center rounded-md text-muted">
                      <Plus size={14} />
                    </span>
                    <span className="flex h-6 w-6 items-center justify-center rounded-md text-muted">
                      <MoreHorizontal size={14} />
                    </span>
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  {col.cards.map((card) => (
                    <Card key={card.title} card={card} />
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Cursors */}
          <Cursor color="#A855F7" name="Ana" className="left-[38%] top-[30%]" />
          <Cursor color="#22C55E" name="Ben" className="left-[16%] top-[72%]" delay={1.2} />
        </main>
      </div>
    </div>
  );
}
