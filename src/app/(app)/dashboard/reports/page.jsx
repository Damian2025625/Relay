"use client";

import { useEffect, useState } from "react";
import { Loader2, AlertTriangle, ChevronDown } from "lucide-react";
import { useDashboard } from "../context";
import { CustomDropdown } from "@/components/dashboard/NewTaskModal";

/* ── Range picker ─────────────────────────────────────────────────────── */
const RANGES = [
  { id: 7, label: "Last 7 days" },
  { id: 30, label: "Last 30 days" },
  { id: 90, label: "Last 90 days" },
];

/* ── UI components ────────────────────────────────────────────────────── */

function StatCard({ label, value, sub, subColor }) {
  return (
    <div className="rounded-2xl border border-line bg-card px-5 py-4 sm:px-6 sm:py-5">
      <div className="text-[11px] font-medium text-muted">{label}</div>
      <div className="mt-2 text-[28px] font-bold leading-tight tracking-tight text-ink">{value}</div>
      <div className="mt-2.5 text-[12px] font-medium" style={{ color: subColor }}>
        {sub}
      </div>
    </div>
  );
}

function SectionHeader({ title, hint }) {
  return (
    <header className="flex items-baseline justify-between gap-3 mb-4">
      <h2 className="text-[13px] font-semibold text-ink">{title}</h2>
      {hint && <span className="text-[10px] text-muted">{hint}</span>}
    </header>
  );
}

function StatusBars({ status, total }) {
  if (!total || total === 0) {
    return <p className="text-[12px] text-muted sm:text-[13px]">No tasks yet.</p>;
  }

  const bars = [
    { key: "todo", color: "bg-gray-400", label: "To Do" },
    { key: "in_progress", color: "bg-brand", label: "In Progress" },
    { key: "done", color: "bg-green-600", label: "Completed" },
    { key: "other", color: "bg-gray-200 dark:bg-gray-700", label: "Other" },
  ];

  return (
    <>
      <div className="flex h-3 w-full overflow-hidden rounded-full bg-surface mb-3">
        {bars.map((b) => {
          const count = status[b.key] || 0;
          if (count === 0) return null;
          return (
            <div
              key={b.key}
              className={`flex-1 rounded-t-md transition-[height] duration-300`}
              style={{ height: "100%", backgroundColor: b.color }}
              title={`${b.label}: ${count}`}
            />
          );
        })}
      </div>
      <div className="flex flex-wrap gap-2 gap-y-1">
        {bars.map((b) => {
          const count = status[b.key] || 0;
          if (count === 0) return null;
          return (
            <span key={b.key} className="flex items-center gap-1.5 text-[11px] text-muted">
              <span className={`h-1.5 w-1.5 rounded-full ${b.color}`} aria-hidden />
              {b.label}
              <span className="ml-1 font-semibold text-ink">{count}</span>
            </span>
          );
        })}
      </div>
    </>
  );
}

function BarChart({ items, color, empty }) {
  const max = Math.max(...items.map((i) => i.value), 0);
  if (!items.length || max === 0) {
    return <p className="text-[12px] text-muted sm:text-[13px] center py-8">{empty}</p>;
  }

  return (
    <div className="relative h-32 grid place-items-center gap-2">
      {items.map((item) => (
        <div
          key={item.key}
          className="flex h-full w-0 flex-1 flex-col items-center gap-1.5 overflow-hidden"
          title={`${item.label}: ${item.value}`}
        >
          <div
            className="flex h-full w-full items-end rounded-t-md transition-[height] duration-300"
            style={{ height: `${Math.max(3, (item.value / max) * 100)}%`, backgroundColor: color }}
          />
          <span className="w-full text-center text-[9px] leading-none text-muted truncate">{item.label}</span>
        </div>
      ))}
    </div>
  );
}

/* ── Page ─────────────────────────────────────────────────────────────── */
export default function ReportsPage() {
  const { activeWorkspaceId, activeWorkspace } = useDashboard();
  const [range, setRange] = useState(30);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!activeWorkspaceId) return;
    let cancelled = false;

    (async () => {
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
      }
    })();

    return () => { cancelled = true };
  }, [activeWorkspaceId, range]);

  const loading = !data && !error;
  const summary = data?.summary;
  const status = data?.status;
  const statusTotal = status ? status.todo + status.in_progress + status.done + status.other : 0;

  const throughputItems = (data?.throughput || []).map((b) => ({
    key: b.from,
    label: b.label,
    value: b.completed,
  }));

  const burndownItems = (data?.burndown || []).map((d) => ({
    key: d.date,
    label: d.date.slice(5),
    value: d.remaining,
  }));

  const workload = data?.workload || [];
  const maxWorkload = workload.length ? Math.max(...workload.map((w) => w.total)) : 0;

  return (
    <div className="flex h-full flex-col bg-card min-h-0">
      {/* Header */}
      <header className="shrink-0 px-4 py-3 sm:px-6 border-b border-line">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-[20px] font-bold tracking-[-0.01em] text-ink sm:text-[24px]">
              Reports
            </h1>
            <p className="mt-0.5 text-[11px] text-muted sm:text-[12px]">
              {activeWorkspace?.name || "Workspace"} · last {range} days
            </p>
          </div>
          <div className="w-full sm:w-48">
            <CustomDropdown
              options={RANGES}
              value={range}
              onChange={setRange}
              placeholder="Range"
              renderLeading={() => null}
            />
          </div>
        </div>
      </header>

      {/* Content */}
      <main className="flex-1 p-4 sm:p-6 overflow-y-auto">
        {loading && (
          <div className="flex items-center justify-center py-12 text-[12px] text-muted">
            <Loader2 size={14} className="animate-spin mr-2" />
            Loading reports
          </div>
        )}

        {error && (
          <div className="flex items-center justify-center py-12 text-[12px] text-red-600">
            <AlertTriangle size={14} /> {error}
          </div>
        )}

        {!loading && !error && data && summary && (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {/* Summary cards */}
            <SectionHeader title="Summary" />
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {[
                { key: "total", label: "Total tasks", sub: "In this workspace", subColor: "text-muted" },
                { key: "completed", label: "Completed", sub: "In done columns", subColor: "text-green-600" },
                { key: "open", label: "Open", sub: "Still to finish", subColor: "text-brand" },
                { key: "overdue", label: "Overdue", sub: "Past the due date", subColor: "text-red-600" },
                { key: "dueToday", label: "Due today", sub: "Needs attention", subColor: "text-brand" },
              ].map((s) => (
                <StatCard
                  key={s.key}
                  label={s.label}
                  value={summary[s.key] || 0}
                  sub={s.sub}
                  subColor={s.subColor}
                />
              ))}
            </div>

            {/* Status split */}
            <SectionHeader title="Status" hint={`${statusTotal} tasks`}>
              {StatusBars({ status, total: statusTotal })}
            </SectionHeader>

            {/* Throughput + Burndown side by side */}
            <div className="grid gap-4 lg:grid-cols-2">
              {/* Throughput */}
              <section className="rounded-2xl border border-line bg-card p-4">
                <SectionHeader title="Throughput" hint={`Completed in the last ${range} days`}>
                  <BarChart
                    items={throughputItems}
                    color="#2563EB"
                    empty="Nothing completed yet."
                  />
                </SectionHeader>
              </section>

              {/* Burndown */}
              <section className="rounded-2xl border border-line bg-card p-4">
                <SectionHeader title="Burndown" hint="Work remaining per day">
                  <BarChart
                    items={burndownItems}
                    color="#9CA3AF"
                    empty="No activity yet."
                  />
                </SectionHeader>
              </section>
            </div>

            {/* Workload */}
            <section className="rounded-2xl border border-line bg-card p-4">
              <SectionHeader title="Workload" hint="Tasks per person">
                {workload.length === 0 ? (
                  <p className="text-[12px] text-muted sm:text-[13px] py-6">No tasks in this workspace yet.</p>
                ) : (
                  <div className="flex flex-col gap-3">
                    {workload.map((row) => (
                      <div
                        key={row.userId || "unassigned"}
                        className="flex items-center gap-3"
                      >
                        <span
                          className="w-28 shrink-0 truncate text-[12px] text-ink sm:w-40"
                        >
                          {row.name}
                        </span>
                        <div
                          className="h-2 min-w-0 flex-1 overflow-hidden rounded bg-surface"
                        >
                          <div
                            className="h-full rounded bg-brand"
                            style={{
                              width: maxWorkload ? (row.total / maxWorkload) * 100 : 0,
                            }}
                          />
                        </div>
                        <span
                          className="w-24 shrink-0 text-right text-[11px] text-muted"
                        >
                          {row.completed}/{row.total}
                          {row.overdue > 0 && (
                            <span className="ml-1 font-semibold text-red-600">
                              · {row.overdue} late
                            </span>
                          )}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </SectionHeader>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}