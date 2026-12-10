"use client";

import { useState } from "react";
import { X, Zap, Play, CheckCircle2, Trash2, Plus, Calendar, Loader2 } from "lucide-react";
import DatePicker from "./DatePicker";
import { CustomDropdown } from "./NewTaskModal";

export default function SprintModal({
  open,
  onClose,
  boardId,
  sprints = [],
  tasks = [],
  doneColumnIds = [],
  canEdit,
  onChanged,
  onSelectSprintFilter,
  onToast,
}) {
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [goal, setGoal] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [completingSprint, setCompletingSprint] = useState(null);
  const [rolloverTarget, setRolloverTarget] = useState("");

  if (!open) return null;

  const doneSet = new Set(doneColumnIds);

  function getStats(sprintId) {
    const sprintTasks = tasks.filter((t) => t.sprintId === sprintId);
    const doneCount = sprintTasks.filter((t) => doneSet.has(t.columnId)).length;
    const totalPts = sprintTasks.reduce((sum, t) => sum + (Number(t.estimate) || 0), 0);
    const donePts = sprintTasks
      .filter((t) => doneSet.has(t.columnId))
      .reduce((sum, t) => sum + (Number(t.estimate) || 0), 0);
    return { total: sprintTasks.length, done: doneCount, totalPts, donePts };
  }

  async function handleCreate(e) {
    e.preventDefault();
    if (!name.trim() || busyId) return;
    setBusyId("create");
    try {
      const res = await fetch(`/api/boards/${boardId}/sprints`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          goal: goal.trim() || null,
          startDate: startDate || null,
          endDate: endDate || null,
          status: sprints.some((s) => s.status === "active") ? "planned" : "active",
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setName("");
        setGoal("");
        setStartDate("");
        setEndDate("");
        setCreating(false);
        onToast?.(`Created "${data.sprint?.name}"`);
        onChanged?.();
      } else {
        onToast?.({ message: data.error || "Failed to create sprint.", type: "error" });
      }
    } catch {
      onToast?.({ message: "Failed to create sprint.", type: "error" });
    }
    setBusyId(null);
  }

  async function startSprint(sprint) {
    setBusyId(sprint.id);
    try {
      const res = await fetch(`/api/sprints/${sprint.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "active" }),
      });
      if (res.ok) {
        onToast?.(`Started "${sprint.name}"`);
        onChanged?.();
      }
    } catch {}
    setBusyId(null);
  }

  async function confirmComplete() {
    if (!completingSprint) return;
    setBusyId(completingSprint.id);
    try {
      const res = await fetch(`/api/sprints/${completingSprint.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: "completed",
          moveUnfinishedToSprintId: rolloverTarget || null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        onToast?.(
          data.rolledCount > 0
            ? `Completed "${completingSprint.name}" · moved ${data.rolledCount} unfinished task(s)`
            : `Completed "${completingSprint.name}"`
        );
        setCompletingSprint(null);
        setRolloverTarget("");
        onChanged?.();
      }
    } catch {}
    setBusyId(null);
  }

  async function deleteSprint(sprint) {
    setBusyId(sprint.id);
    try {
      const res = await fetch(`/api/sprints/${sprint.id}`, { method: "DELETE" });
      if (res.ok) {
        onToast?.(`Deleted "${sprint.name}"`);
        onChanged?.();
      }
    } catch {}
    setBusyId(null);
  }

  const plannedOptions = sprints.filter((s) => s.status === "planned" && s.id !== completingSprint?.id);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]">
      <div className="flex max-h-[85vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-line bg-card shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <div className="flex items-center gap-2">
            <Zap size={16} className="text-brand" />
            <h2 className="text-[15px] font-bold text-ink">Sprints & Cycles</h2>
          </div>
          <div className="flex items-center gap-2">
            {canEdit && !creating && (
              <button
                type="button"
                onClick={() => {
                  const nextNum = sprints.length + 1;
                  setName(`Sprint ${nextNum}`);
                  setCreating(true);
                }}
                className="flex items-center gap-1 rounded-lg bg-brand px-3 py-1.5 text-[12px] font-semibold text-white transition-colors hover:bg-blue-700"
              >
                <Plus size={13} />
                New Sprint
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-muted transition-colors hover:bg-surface hover:text-ink"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Create Sprint Form */}
          {creating && (
            <form onSubmit={handleCreate} className="rounded-xl border border-brand/30 bg-brand/5 p-4 space-y-3">
              <p className="text-[12px] font-semibold uppercase tracking-wider text-brand">New Sprint</p>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Sprint name (e.g. Sprint 1)"
                autoFocus
                required
                className="w-full rounded-lg border border-input bg-card px-3 py-2 text-[13px] text-ink placeholder:text-faint focus:border-brand focus:outline-none"
              />
              <input
                type="text"
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
                placeholder="Sprint goal (optional)"
                className="w-full rounded-lg border border-input bg-card px-3 py-2 text-[13px] text-ink placeholder:text-faint focus:border-brand focus:outline-none"
              />
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-muted">Start date</label>
                  <DatePicker value={startDate} onChange={setStartDate} />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-muted">End date</label>
                  <DatePicker value={endDate} onChange={setEndDate} />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setCreating(false)}
                  className="rounded-lg px-3 py-1.5 text-[12px] font-medium text-muted hover:bg-surface hover:text-ink"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busyId === "create" || !name.trim()}
                  className="flex items-center gap-1.5 rounded-lg bg-brand px-4 py-1.5 text-[12px] font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {busyId === "create" && <Loader2 size={12} className="animate-spin" />}
                  Create Sprint
                </button>
              </div>
            </form>
          )}

          {/* Complete Sprint Rollover Prompt */}
          {completingSprint && (
            <div className="rounded-xl border border-amber-300 bg-amber-50/70 dark:bg-amber-950/30 dark:border-amber-800 p-4 space-y-3">
              <p className="text-[13px] font-semibold text-ink">
                Complete &ldquo;{completingSprint.name}&rdquo;?
              </p>
              <p className="text-[12px] text-muted">
                Choose where to move any unfinished tasks that are not in Done:
              </p>
              <CustomDropdown
                value={rolloverTarget}
                options={[
                  { id: "", label: "Move unfinished tasks to Backlog" },
                  ...plannedOptions.map((p) => ({
                    id: p.id,
                    label: `Move to ${p.name}`,
                  })),
                ]}
                onChange={setRolloverTarget}
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCompletingSprint(null)}
                  className="rounded-lg px-3 py-1.5 text-[12px] font-medium text-muted hover:bg-surface"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={confirmComplete}
                  disabled={busyId === completingSprint.id}
                  className="flex items-center gap-1.5 rounded-lg bg-green-600 px-3.5 py-1.5 text-[12px] font-semibold text-white hover:bg-green-700 disabled:opacity-50"
                >
                  {busyId === completingSprint.id && <Loader2 size={12} className="animate-spin" />}
                  Complete Sprint
                </button>
              </div>
            </div>
          )}

          {/* Sprint List */}
          {sprints.length === 0 && !creating ? (
            <div className="rounded-xl border border-dashed border-line py-10 text-center">
              <Zap size={24} className="mx-auto text-muted/60" />
              <p className="mt-2 text-[13px] font-medium text-ink">No sprints yet</p>
              <p className="mt-1 text-[12px] text-muted">
                Create a 1–2 week sprint to group tasks and track cycle progress.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {sprints.map((s) => {
                const stats = getStats(s.id);
                const pct = stats.total > 0 ? Math.round((stats.done / stats.total) * 100) : 0;
                return (
                  <div
                    key={s.id}
                    className={`rounded-xl border p-3.5 transition-colors ${
                      s.status === "active"
                        ? "border-brand/40 bg-brand/[0.03]"
                        : "border-line bg-card"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              onSelectSprintFilter?.(s.id);
                              onClose();
                            }}
                            className="truncate text-[14px] font-semibold text-ink hover:text-brand transition-colors"
                          >
                            {s.name}
                          </button>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize ${
                              s.status === "active"
                                ? "bg-green-100 text-green-700 dark:bg-green-950/50 dark:text-green-300"
                                : s.status === "completed"
                                ? "bg-surface text-muted"
                                : "bg-blue-50 text-brand dark:bg-blue-950/40"
                            }`}
                          >
                            {s.status}
                          </span>
                        </div>
                        {s.goal && <p className="mt-0.5 text-[12px] text-muted">{s.goal}</p>}
                        {(s.startDate || s.endDate) && (
                          <p className="mt-1 flex items-center gap-1 text-[11px] text-muted">
                            <Calendar size={11} />
                            {s.startDate ? new Date(s.startDate).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "?"}
                            {" – "}
                            {s.endDate ? new Date(s.endDate).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "?"}
                          </p>
                        )}
                      </div>

                      {canEdit && (
                        <div className="flex shrink-0 items-center gap-1.5">
                          {s.status === "planned" && (
                            <button
                              type="button"
                              onClick={() => startSprint(s)}
                              disabled={busyId === s.id}
                              className="flex items-center gap-1 rounded-lg border border-line px-2.5 py-1 text-[11px] font-medium text-ink hover:bg-surface"
                            >
                              <Play size={11} />
                              Start
                            </button>
                          )}
                          {s.status === "active" && (
                            <button
                              type="button"
                              onClick={() => {
                                setCompletingSprint(s);
                                setRolloverTarget("");
                              }}
                              disabled={busyId === s.id}
                              className="flex items-center gap-1 rounded-lg bg-green-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-green-700"
                            >
                              <CheckCircle2 size={11} />
                              Complete
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => deleteSprint(s)}
                            disabled={busyId === s.id}
                            title="Delete sprint"
                            className="rounded-lg p-1.5 text-muted hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Progress bar */}
                    <div className="mt-3 flex items-center gap-2.5">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface">
                        <div
                          className="h-full rounded-full bg-brand transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="text-[11px] font-medium text-muted whitespace-nowrap">
                        {stats.done}/{stats.total} tasks
                        {stats.totalPts > 0 && ` · ${stats.donePts}/${stats.totalPts} pts`}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
