"use client";

import { useEffect, useState } from "react";
import { BarChart3, Loader2, AlertTriangle } from "lucide-react";
import { useDashboard } from "../context";
import { CustomDropdown } from "@/components/dashboard/NewTaskModal";

/* Workspace reporting: summary counts, status split, throughput,
   burndown and workload. Bars are plain divs on purpose, no chart
   library. */

const RANGES = [
  { id: 7, label: "Last 7 days" },
  { id: 30, label: "Last 30 days" },
  { id: 90, label: "Last 90 days" },
];

const STATUS_META = {
  todo: { label: "To Do", bar: "bg-gray-400" },
  in_progress: { label: "In Progress", bar: "bg-brand" },
  done: { label: "Completed", bar: "bg-green-600" },
  other: { label: "Other", bar: "bg-gray-200 dark:bg-gray-700" },
};

const STAT_META = [
  { key: "total", label: "Total tasks", sub: "In this workspace", subColor: "#6B6B6B" },
  { key: "completed", label: "Completed", sub: "In done columns", subColor: "#16A34A" },
  { key: "open", label: "Open", sub: "Still to finish", subColor: "#2563EB" },
  { key: "overdue", label: "Overdue", sub: "Past the due date", subColor: "#DC2626" },
  { key: "dueToday", label: "Due today", sub: "Needs attention", subColor: "#2563EB" },
];

function StatCard({ label, value, sub, subColor }) {
  return (
    <div className="rounded-xl border border-line bg-card px-4 py-3.5">
      <div className="text-[12px] font-medium text-muted">{label}</div>
      <div className="mt-1 text-[26px] font-bold leading-none tracking-tight text-ink">{value}</div>
      <div className="mt-1.5 text-[11px] font-medium" style={{ color: subColor }}>
        {sub}
      </div>
    </div>
  );
}

function Panel({ title, hint, children }) {
  return (
    <section className="rounded-xl border border-line bg-card p-4 sm:p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-[14px] font-semibold text-ink">{title}</h2>
        {hint && <span className="text-[11px] text-muted">{hint}</span>}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

/* Vertical bars sized as a percentage of the tallest bar. The label row
   sits outside the plotting area so a 100% bar cannot push it out. */
function BarChart({ items, color, empty }) {
  const max = Math.max(...items.map((i) => i.value), 0);
  if (!items.length || max === 0) {
    return <p className="py-6 text-center text-[13px] text-muted">{empty}</p>;
  }

  return (
    <div className="flex h-44 gap-1.5">
      {items.map((item) => (
        <div key={item.key} className="flex h-full min-w-0 flex-1 flex-col items-center gap-1.5">
          <div className="flex w-full flex-1 items-end" title={`${item.label}: ${item.value}`}>
            <div
              className="w-full rounded-t-md transition-[height] duration-300"
              style={{ height: `${Math.max(3, (item.value / max) * 100)}%`, backgroundColor: color }}
            />
          </div>
          <span className="w-full truncate text-center text-[9px] leading-none text-muted">
            {item.label}
          </span>
        </div>
      ))}
    </div>
  );
}

export default function ReportsPage() {
  const { activeWorkspaceId, activeWorkspace } = useDashboard();
  const [range, setRange] = useState(30);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  /* Fetch lives in the effect with a cancellation flag; every setState
     happens after the await, so nothing fires synchronously while the
     effect runs. */
  useEffect(() => {
    if (!activeWorkspaceId) return undefined;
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

    return () => {
      cancelled = true;
    };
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
  const maxWorkload = Math.max(...workload.map((w) => w.total), 0);

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="shrink-0 px-4 py-3 sm:px-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-[24px] font-bold tracking-[-0.02em] text-ink sm:text-[28px]">
              Reports
            </h1>
            <p className="mt-0.5 text-[12px] text-muted sm:text-[13px]">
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
      </div>

      {/* Body */}
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-8 sm:px-6">
        {loading && (
          <div className="flex items-center justify-center gap-2 py-20 text-[13px] text-muted">
            <Loader2 size={16} className="animate-spin" />
            Loading reports
          </div>
        )}

        {error && (
          <div className="flex items-center justify-center gap-2 py-20 text-[13px] text-red-600">
            <AlertTriangle size={16} />
            {error}
          </div>
        )}

        {!loading && !error && data && summary && (
          <div className="flex flex-col gap-4">
            {/* Summary */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {STAT_META.map((stat) => (
                <StatCard
                  key={stat.key}
                  label={stat.label}
                  value={summary[stat.key]}
                  sub={stat.sub}
                  subColor={stat.subColor}
                />
              ))}
            </div>

            {/* Status split */}
            <Panel title="Status" hint={`${statusTotal} tasks`}>
              {statusTotal === 0 ? (
                <p className="py-4 text-[13px] text-muted">No tasks in this workspace yet.</p>
              ) : (
                <>
                  <div className="flex h-3 w-full overflow-hidden rounded-full bg-surface">
                    {["todo", "in_progress", "done", "other"].map((key) =>
                      status[key] > 0 ? (
                        <div
                          key={key}
                          className={`${STATUS_META[key].bar} h-full`}
                          style={{ width: `${(status[key] / statusTotal) * 100}%` }}
                          title={`${STATUS_META[key].label}: ${status[key]}`}
                        />
                      ) : null
                    )}
                  </div>
                  <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
                    {["todo", "in_progress", "done", "other"].map((key) => (
                      <span key={key} className="flex items-center gap-1.5 text-[12px] text-muted">
                        <span
                          className={`h-2 w-2 rounded-full ${STATUS_META[key].bar}`}
                          aria-hidden
                        />
                        {STATUS_META[key].label}
                        <span className="font-semibold text-ink">{status[key]}</span>
                      </span>
                    ))}
                  </div>
                </>
              )}
            </Panel>

            <div className="grid gap-4 lg:grid-cols-2">
              {/* Throughput */}
              <Panel
                title="Throughput"
                hint={`Completed in the last ${range} days`}
              >
                <BarChart
                  items={throughputItems}
                  color="#2563EB"
                  empty="Nothing completed in this range yet."
                />
              </Panel>

              {/* Burndown */}
              <Panel title="Burndown" hint="Work remaining per day">
                <BarChart
                  items={burndownItems}
                  color="#9CA3AF"
                  empty="No activity in this range yet."
                />
              </Panel>
            </div>

            {/* Workload */}
            <Panel title="Workload" hint="Tasks per person">
              {workload.length === 0 ? (
                <p className="py-4 text-[13px] text-muted">No tasks in this workspace yet.</p>
              ) : (
                <div className="flex flex-col gap-3">
                  {workload.map((row) => (
                    <div key={row.userId || "unassigned"} className="flex items-center gap-3">
                      <span className="w-28 shrink-0 truncate text-[13px] text-ink sm:w-40">
                        {row.name}
                      </span>
                      <div className="h-2.5 min-w-0 flex-1 overflow-hidden rounded-full bg-surface">
                        <div
                          className="h-full rounded-full bg-brand"
                          style={{
                            width: `${maxWorkload ? (row.total / maxWorkload) * 100 : 0}%`,
                          }}
                          title={`${row.total} tasks`}
                        />
                      </div>
                      <span className="w-24 shrink-0 text-right text-[12px] text-muted">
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
            </Panel>

            <p className="flex items-center gap-1.5 text-[11px] text-muted">
              <BarChart3 size={12} aria-hidden />
              Counts come from every board in this workspace.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
