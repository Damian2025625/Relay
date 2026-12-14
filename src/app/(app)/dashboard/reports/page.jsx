"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ListChecks,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { useDashboard } from "../context";

const RANGES = [
  { id: 7, label: "7 days" },
  { id: 30, label: "30 days" },
  { id: 90, label: "90 days" },
];

const STAT_TONES = {
  neutral: { icon: "text-gray-400", sub: "text-muted" },
  brand: { icon: "text-brand", sub: "text-brand" },
  good: { icon: "text-green-500", sub: "text-green-500" },
  danger: { icon: "text-red-500", sub: "text-red-500" },
  warn: { icon: "text-amber-500", sub: "text-amber-500" },
};

/* ---------- helpers ---------- */

function niceMax(n) {
  if (n <= 4) return 4;
  return Math.ceil(n / 4) * 4;
}

function pctOf(part, whole) {
  return whole > 0 ? Math.round((part / whole) * 100) : 0;
}

/* ---------- primitives ---------- */

function Card({ title, hint, children, className = "" }) {
  return (
    <section className={`rounded-2xl border border-line bg-card p-4 sm:p-5 ${className}`}>
      <header className="mb-4 flex items-start justify-between gap-3">
        <h2 className="text-[13px] font-semibold text-ink">{title}</h2>
        {hint && <span className="text-right text-[11px] text-muted">{hint}</span>}
      </header>
      {children}
    </section>
  );
}

function StatCard({ icon: Icon, label, value, sub, tone = "neutral", className = "" }) {
  const t = STAT_TONES[tone];
  return (
    <div
      className={`flex items-center justify-between gap-3 rounded-2xl border border-line bg-card px-4 py-4 sm:px-5 ${className}`}
    >
      <div className="min-w-0">
        <div className="text-[28px] font-bold leading-none tracking-tight text-ink sm:text-[32px]">
          {value}
        </div>
        <div className="mt-3 truncate text-[13px] font-medium text-ink">{label}</div>
        <div className={`mt-0.5 truncate text-[12px] font-medium ${t.sub}`}>{sub}</div>
      </div>
      <Icon strokeWidth={2} className={`h-6 w-6 shrink-0 sm:h-7 sm:w-7 ${t.icon}`} />
    </div>
  );
}

function Skeleton({ className = "" }) {
  return <div className={`animate-pulse rounded-2xl bg-surface ${className}`} />;
}

/* ---------- charts ---------- */

function Donut({ segments, total, centerValue, centerLabel }) {
  const arcs = segments.reduce(
    (acc, s) => {
      const pct = total > 0 ? (s.value / total) * 100 : 0;
      return { sum: acc.sum + pct, arcs: [...acc.arcs, { ...s, pct, offset: -acc.sum }] };
    },
    { sum: 0, arcs: [] }
  ).arcs;

  return (
    <div className="relative mx-auto h-40 w-40 sm:h-44 sm:w-44">
      <svg viewBox="0 0 36 36" className="h-full w-full -rotate-90">
        <circle
          cx="18"
          cy="18"
          r="15.915"
          fill="none"
          strokeWidth="3.5"
          stroke="currentColor"
          className="text-surface"
        />
        {arcs.map(
          (a) =>
            a.pct > 0 && (
              <circle
                key={a.key}
                cx="18"
                cy="18"
                r="15.915"
                fill="none"
                strokeWidth="3.5"
                stroke="currentColor"
                strokeDasharray={`${a.pct} ${100 - a.pct}`}
                strokeDashoffset={a.offset}
                className={a.text}
              />
            )
        )}
      </svg>
      <div className="absolute inset-0 grid place-items-center">
        <div className="text-center">
          <div className="text-[28px] font-bold leading-none tracking-tight text-ink">{centerValue}</div>
          <div className="mt-1 text-[11px] text-muted">{centerLabel}</div>
        </div>
      </div>
    </div>
  );
}

function EmptyChart({ text }) {
  return (
    <div className="grid h-40 place-items-center rounded-xl border border-dashed border-line text-[12px] text-muted">
      {text}
    </div>
  );
}

function BarChart({ items, barClass = "bg-brand", empty }) {
  const rawMax = Math.max(0, ...items.map((i) => i.value));
  if (!items.length || rawMax === 0) {
    return <EmptyChart text={empty} />;
  }
  const max = niceMax(rawMax);
  const step = items.length <= 8 ? 1 : Math.ceil(items.length / 6);

  return (
    <div>
      <div className="flex">
        <div className="flex h-40 w-7 shrink-0 flex-col justify-between pr-2 text-right text-[10px] leading-none text-muted">
          <span>{max}</span>
          <span>{max / 2}</span>
          <span>0</span>
        </div>
        <div className="relative min-w-0 flex-1">
          <div className="pointer-events-none absolute inset-0 flex h-40 flex-col justify-between">
            <div className="border-t border-line" />
            <div className="border-t border-dashed border-line" />
            <div className="border-t border-line" />
          </div>
          <div className="relative flex h-40 items-end gap-[2px] sm:gap-1">
            {items.map((item) => {
              const pct = item.value > 0 ? Math.max((item.value / max) * 100, 3) : 0;
              return (
                <div key={item.key} className="group relative flex h-full min-w-0 flex-1 items-end">
                  <div
                    className={`w-full rounded-t-md transition-[height] duration-500 group-hover:opacity-80 ${barClass}`}
                    style={{ height: `${pct}%` }}
                  />
                  <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 whitespace-nowrap rounded-md bg-ink px-2 py-1 text-[10px] font-medium text-card group-hover:block">
                    {item.label}: {item.value}
                  </span>
                </div>
              );
            })}
          </div>
          <div className="mt-2 flex gap-[2px] sm:gap-1">
            {items.map((item, i) => (
              <div key={item.key} className="flex min-w-0 flex-1 justify-center">
                {i % step === 0 && (
                  <span className="whitespace-nowrap text-[10px] leading-none text-muted">{item.label}</span>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function AreaChart({ items, empty }) {
  const rawMax = Math.max(0, ...items.map((i) => i.value));
  if (items.length < 2 || rawMax === 0) {
    return <EmptyChart text={empty} />;
  }
  const max = niceMax(rawMax);
  const n = items.length;
  const pts = items.map((it, i) => [(i / (n - 1)) * 100, 100 - (it.value / max) * 100]);
  const line = pts.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(2)},${y.toFixed(2)}`).join(" ");
  const area = `${line} L100,100 L0,100 Z`;
  const mid = items[Math.floor(n / 2)];

  return (
    <div>
      <div className="flex">
        <div className="flex h-40 w-7 shrink-0 flex-col justify-between pr-2 text-right text-[10px] leading-none text-muted">
          <span>{max}</span>
          <span>{max / 2}</span>
          <span>0</span>
        </div>
        <div className="relative min-w-0 flex-1">
          <div className="pointer-events-none absolute inset-0 flex h-40 flex-col justify-between">
            <div className="border-t border-line" />
            <div className="border-t border-dashed border-line" />
            <div className="border-t border-line" />
          </div>
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="relative h-40 w-full text-brand"
          >
            <defs>
              <linearGradient id="burndown-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="currentColor" stopOpacity="0.35" />
                <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path d={area} fill="url(#burndown-fill)" />
            <path
              d={line}
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          <div className="absolute inset-x-0 top-0 flex h-40">
            {items.map((item) => (
              <div key={item.key} className="h-full flex-1" title={`${item.label}: ${item.value} left`} />
            ))}
          </div>
          <div className="mt-2 flex justify-between text-[10px] leading-none text-muted">
            <span>{items[0].label}</span>
            <span className="hidden sm:inline">{mid.label}</span>
            <span>{items[n - 1].label}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------- page ---------- */

export default function ReportsPage() {
  const { activeWorkspaceId, activeWorkspace } = useDashboard();
  const [range, setRange] = useState(30);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [fetching, setFetching] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!activeWorkspaceId) return;
    let cancelled = false;
    (async () => {
      await Promise.resolve(); // yield so setState is not synchronous within the effect
      if (cancelled) return;
      setFetching(true);
      try {
        const res = await fetch(
          `/api/reports?workspaceId=${encodeURIComponent(activeWorkspaceId)}&range=${range}`
        );
        if (!res.ok) throw new Error();
        const json = await res.json();
        if (!cancelled) {
          setData(json);
          setError(null);
        }
      } catch {
        if (!cancelled) setError("Could not load reports. Try again.");
      } finally {
        if (!cancelled) setFetching(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [activeWorkspaceId, range, reloadKey]);

  const noWorkspace = !activeWorkspaceId;
  const loading = !noWorkspace && !data && !error;
  const summary = data?.summary;
  const status = data?.status;

  const statusSegments = [
    { key: "todo", label: "To Do", value: status?.todo ?? 0, bg: "bg-gray-400", text: "text-gray-400" },
    { key: "in_progress", label: "In Progress", value: status?.in_progress ?? 0, bg: "bg-brand", text: "text-brand" },
    { key: "done", label: "Completed", value: status?.done ?? 0, bg: "bg-green-600", text: "text-green-600" },
    {
      key: "other",
      label: "Other",
      value: status?.other ?? 0,
      bg: "bg-gray-200 dark:bg-gray-700",
      text: "text-gray-200 dark:text-gray-700",
    },
  ];
  const statusTotal = statusSegments.reduce((a, s) => a + s.value, 0);
  const completionPct = summary ? pctOf(summary.completed || 0, summary.total || 0) : 0;

  const throughputItems = (data?.throughput || []).map((b) => ({
    key: b.from,
    label: b.label,
    value: b.completed,
  }));
  const throughputTotal = throughputItems.reduce((a, b) => a + b.value, 0);

  const burndownItems = (data?.burndown || []).map((d) => ({
    key: d.date,
    label: d.date.slice(5),
    value: d.remaining,
  }));

  const workload = data?.workload || [];
  const maxWorkload = workload.length ? Math.max(...workload.map((w) => w.total)) : 0;

  const overdue = summary?.overdue || 0;
  const dueToday = summary?.dueToday || 0;

  return (
    <div className="flex h-full min-h-0 flex-col bg-card">
      {/* Header */}
      <header className="shrink-0 border-b border-line px-4 py-3 sm:px-6 sm:py-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h1 className="text-[22px] font-bold tracking-[-0.02em] text-ink sm:text-[26px]">Reports</h1>
            <p className="mt-0.5 truncate text-[12px] text-muted">
              {activeWorkspace?.name || "Workspace"} · last {range} days
            </p>
          </div>
          <div
            role="tablist"
            aria-label="Date range"
            className="grid w-full grid-cols-3 gap-1 rounded-xl bg-surface p-1 sm:w-auto"
          >
            {RANGES.map((r) => {
              const active = r.id === range;
              return (
                <button
                  key={r.id}
                  role="tab"
                  aria-selected={active}
                  onClick={() => setRange(r.id)}
                  className={`rounded-lg px-4 py-1.5 text-[12px] font-medium transition-colors ${
                    active
                      ? "border border-line bg-card text-ink shadow-sm"
                      : "border border-transparent text-muted hover:text-ink"
                  }`}
                >
                  {r.label}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Body */}
      <main className="flex-1 overflow-y-auto bg-surface/40 p-4 sm:p-6">
        <div className="mx-auto w-full max-w-6xl">
          {noWorkspace && (
            <div className="grid place-items-center py-20 text-center text-[13px] text-muted">
              Select a workspace to see its reports.
            </div>
          )}

          {loading && (
            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Skeleton key={i} className={`h-[104px] ${i === 4 ? "col-span-2 sm:col-span-1" : ""}`} />
                ))}
              </div>
              <div className="grid gap-4 lg:grid-cols-3">
                <Skeleton className="h-72" />
                <Skeleton className="h-72 lg:col-span-2" />
              </div>
            </div>
          )}

          {error && (
            <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-red-200 bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2 text-[13px] text-red-600">
                <AlertTriangle size={16} className="shrink-0" /> {error}
              </div>
              <button
                onClick={() => setReloadKey((k) => k + 1)}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-[12px] font-medium text-ink hover:bg-surface"
              >
                <RefreshCw size={12} /> Retry
              </button>
            </div>
          )}

          {data && summary && (
            <div
              className={`flex flex-col gap-4 transition-opacity duration-200 ${
                fetching ? "opacity-60" : "opacity-100"
              }`}
            >
              {(overdue > 0 || dueToday > 0) && (
                <div className="flex flex-col gap-1 rounded-2xl border border-line bg-card px-4 py-3 text-[12px] sm:flex-row sm:items-center sm:gap-3">
                  <span className="inline-flex items-center gap-2 font-semibold text-ink">
                    <span className="relative flex h-2 w-2">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500 opacity-60" />
                      <span className="relative inline-flex h-2 w-2 rounded-full bg-red-600" />
                    </span>
                    Needs attention
                  </span>
                  <span className="text-muted">
                    {overdue > 0 && `${overdue} overdue`}
                    {overdue > 0 && dueToday > 0 && " · "}
                    {dueToday > 0 && `${dueToday} due today`}
                  </span>
                </div>
              )}

              {/* KPIs */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
                <StatCard
                  icon={ListChecks}
                  tone="neutral"
                  label="Total tasks"
                  value={summary.total || 0}
                  sub="In this workspace"
                />
                <StatCard
                  icon={Loader2}
                  tone="brand"
                  label="Open"
                  value={summary.open || 0}
                  sub="Still to finish"
                />
                <StatCard
                  icon={CheckCircle2}
                  tone="good"
                  label="Completed"
                  value={summary.completed || 0}
                  sub={`${completionPct}% of all tasks`}
                />
                <StatCard
                  icon={AlertTriangle}
                  tone="danger"
                  label="Overdue"
                  value={overdue}
                  sub={overdue > 0 ? "Past the due date" : "All clear"}
                />
                <StatCard
                  icon={CalendarClock}
                  tone="warn"
                  label="Due today"
                  value={dueToday}
                  sub={dueToday > 0 ? "Needs attention" : "Nothing due"}
                  className="col-span-2 sm:col-span-1"
                />
              </div>

              {/* Status + Throughput */}
              <div className="grid gap-4 lg:grid-cols-3">
                <Card title="Status" hint={`${statusTotal} tasks`}>
                  <Donut
                    segments={statusSegments}
                    total={statusTotal}
                    centerValue={`${completionPct}%`}
                    centerLabel="complete"
                  />
                  <ul className="mt-5 grid grid-cols-2 gap-x-4 gap-y-2 lg:grid-cols-1 xl:grid-cols-2">
                    {statusSegments.map((s) => (
                      <li key={s.key} className="flex items-center justify-between gap-2 text-[12px]">
                        <span className="flex items-center gap-2 text-muted">
                          <span className={`h-2 w-2 rounded-full ${s.bg}`} aria-hidden />
                          {s.label}
                        </span>
                        <span className="font-semibold text-ink">
                          {s.value}
                          <span className="ml-1 font-normal text-muted">{pctOf(s.value, statusTotal)}%</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                </Card>

                <Card
                  title="Throughput"
                  hint={`Completed in the last ${range} days`}
                  className="lg:col-span-2"
                >
                  <div className="mb-4 flex items-baseline gap-2">
                    <span className="text-[28px] font-bold leading-none tracking-tight text-ink">
                      {throughputTotal}
                    </span>
                    <span className="text-[12px] text-muted">tasks completed</span>
                  </div>
                  <BarChart items={throughputItems} barClass="bg-brand" empty="Nothing completed yet." />
                </Card>
              </div>

              {/* Burndown + Workload */}
              <div className="grid gap-4 lg:grid-cols-3">
                <Card title="Burndown" hint="Work remaining per day" className="lg:col-span-2">
                  {burndownItems.length > 1 && (
                    <div className="mb-4 flex items-baseline gap-2">
                      <span className="text-[28px] font-bold leading-none tracking-tight text-ink">
                        {burndownItems[burndownItems.length - 1].value}
                      </span>
                      <span className="text-[12px] text-muted">
                        left now, from {burndownItems[0].value} at the start
                      </span>
                    </div>
                  )}
                  <AreaChart items={burndownItems} empty="No activity yet." />
                </Card>

                <Card title="Workload" hint="Tasks per person">
                  {workload.length === 0 ? (
                    <div className="grid h-40 place-items-center rounded-xl border border-dashed border-line text-[12px] text-muted">
                      No tasks in this workspace yet.
                    </div>
                  ) : (
                    <ul className="flex flex-col gap-4">
                      {workload.map((row) => {
                        const initial = (row.name || "?").trim().charAt(0).toUpperCase();
                        const totalPct = maxWorkload ? (row.total / maxWorkload) * 100 : 0;
                        const donePct = row.total ? (row.completed / row.total) * 100 : 0;
                        return (
                          <li key={row.userId || "unassigned"} className="flex items-center gap-3">
                            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-surface text-[11px] font-semibold text-ink">
                              {initial}
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="truncate text-[12px] font-medium text-ink">{row.name}</span>
                                <span className="shrink-0 text-[11px] text-muted">
                                  {row.completed}/{row.total}
                                  {row.overdue > 0 && (
                                    <span className="ml-1.5 rounded-full bg-red-600 px-1.5 py-0.5 text-[9px] font-semibold text-white">
                                      {row.overdue} late
                                    </span>
                                  )}
                                </span>
                              </div>
                              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-surface">
                                <div
                                  className="h-full overflow-hidden rounded-full bg-gray-300 transition-[width] duration-500 dark:bg-gray-600"
                                  style={{ width: `${totalPct}%` }}
                                >
                                  <div className="h-full bg-brand" style={{ width: `${donePct}%` }} />
                                </div>
                              </div>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </Card>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}