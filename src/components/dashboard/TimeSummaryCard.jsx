"use client";

import { useCallback, useEffect, useState } from "react";
import { BarChart3, ArrowUpRight, ArrowDownRight, Check } from "lucide-react";
import { formatMinutes } from "./TimeTracker";

/* Estimate vs actual for logged time.
   scope = "mine" | "workspace" | "board" (see /api/time-summary) */
export default function TimeSummaryCard({ scope = "mine", workspaceId, boardId }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (workspaceId) params.set("workspaceId", workspaceId);
    if (boardId) params.set("boardId", boardId);
    try {
      const res = await fetch(`/api/time-summary${params.toString() ? `?${params}` : ""}`);
      if (res.ok) setData(await res.json());
    } catch {}
    setLoading(false);
  }, [workspaceId, boardId]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await Promise.resolve(); // yield so setState is not synchronous within the effect
      if (cancelled) return;
      load();
    })();
    return () => { cancelled = true; };
  }, [load]);

  if (loading) {
    return (
      <section className="mt-6 animate-pulse rounded-2xl border border-line bg-card p-6">
        <div className="h-4 w-40 rounded bg-surface" />
        <div className="mt-4 h-24 rounded-xl bg-surface" />
      </section>
    );
  }

  if (!data) return null;

  const { estimatedMinutes, actualMinutes, ratio, tasksWithEstimate, tasksTracked } = data;

  // Nothing to compare yet: no estimates and no logged time
  if (!tasksWithEstimate && !tasksTracked) return null;

  const pct = ratio != null ? Math.round(ratio * 100) : null;
  const over = ratio != null && ratio > 1;
  const barWidth = ratio != null ? Math.min(100, Math.round(ratio * 100)) : 0;

  return (
    <section className="mt-6 rounded-2xl border border-line bg-card p-6">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 text-[15px] font-bold text-ink">
            <BarChart3 size={16} className="text-brand" />
            Estimate vs actual
          </h2>
          <p className="mt-0.5 text-[13px] text-muted">
            {scope === "board"
              ? "Tracked time across this board against its estimates."
              : "Tracked time on your tasks against their estimates."}
          </p>
        </div>

        {ratio != null && (
          <span
            className={`flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-semibold ${
              over ? "bg-red-500/10 text-red-600" : "bg-green-500/10 text-green-600"
            }`}
          >
            {over ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}
            {pct}%
          </span>
        )}
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3">
        <div className="rounded-xl border border-line bg-surface px-4 py-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Estimated</p>
          <p className="mt-1 text-[20px] font-bold leading-none text-ink">
            {formatMinutes(estimatedMinutes)}
          </p>
          <p className="mt-1 text-[11px] text-muted">
            {tasksWithEstimate} task{tasksWithEstimate === 1 ? "" : "s"} estimated
          </p>
        </div>
        <div className="rounded-xl border border-line bg-surface px-4 py-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Actual</p>
          <p className="mt-1 text-[20px] font-bold leading-none text-ink">
            {formatMinutes(actualMinutes)}
          </p>
          <p className="mt-1 text-[11px] text-muted">
            {tasksTracked} task{tasksTracked === 1 ? "" : "s"} tracked
          </p>
        </div>
      </div>

      {/* Bar: how far past the estimate the work has run */}
      {ratio != null && (
        <div className="mt-4">
          <div className="h-2 overflow-hidden rounded-full bg-surface">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                over ? "bg-red-500" : "bg-brand"
              }`}
              style={{ width: `${barWidth}%` }}
            />
          </div>
          <p className="mt-2 text-[12px] text-muted">
            {over
              ? `You are ${formatMinutes(actualMinutes - estimatedMinutes)} over the estimate.`
              : `You have ${formatMinutes(estimatedMinutes - actualMinutes)} left against the estimate.`}
          </p>
        </div>
      )}

      {ratio == null && (
        <p className="mt-4 text-[12px] text-muted">
          {tasksWithEstimate
            ? "Add a start timer or log time on a task to compare against the estimate."
            : "Set an estimate on a task to compare it against the time you log."}
        </p>
      )}

      {/* Where the time went */}
      {data.tasks?.length > 0 && (
        <div className="mt-5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Time by task</p>
          <div className="mt-2 divide-y divide-line overflow-hidden rounded-xl border border-line">
            {data.tasks.slice(0, 8).map((t) => {
              const taskOver = t.estimatedMinutes != null && t.actualMinutes > t.estimatedMinutes;
              const taskPct =
                t.estimatedMinutes != null ? Math.round((t.actualMinutes / t.estimatedMinutes) * 100) : null;
              return (
                <div key={t.taskId} className="flex items-center justify-between gap-3 px-4 py-2.5">
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                        taskPct == null
                          ? "bg-surface text-muted"
                          : taskOver
                            ? "bg-red-500/10 text-red-600"
                            : "bg-green-500/10 text-green-600"
                      }`}
                    >
                      {taskPct != null && !taskOver ? <Check size={11} /> : null}
                    </span>
                    <span className="truncate text-[13px] text-ink">{t.title}</span>
                  </div>
                  <span className="flex shrink-0 items-center gap-2 font-mono text-[12px] text-muted">
                    <span className="text-ink">{formatMinutes(t.actualMinutes)}</span>
                    {t.estimatedMinutes != null && <span>/ {formatMinutes(t.estimatedMinutes)}</span>}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
