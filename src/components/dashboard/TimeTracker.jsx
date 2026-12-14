"use client";

import { useEffect, useState } from "react";
import { Play, Square, Plus, Trash2, Timer, Loader2 } from "lucide-react";

export function formatMinutes(minutes) {
  const m = Math.max(0, Math.round(minutes || 0));
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return rem ? `${h}h ${rem}m` : `${h}h`;
}

export default function TimeTracker({
  taskId,
  canEdit,
  runningEntry,
  entries = [],
  totalMinutes = 0,
  estimate,
  currentUserId,
  onChanged,
}) {
  const [elapsed, setElapsed] = useState(0);
  const [busy, setBusy] = useState(false);
  const [logging, setLogging] = useState(false);
  const [minutes, setMinutes] = useState("");
  const [note, setNote] = useState("");

  // Tick every second while a timer is running
  useEffect(() => {
    if (!runningEntry) {
      (async () => {
        await Promise.resolve(); // yield so setState is not synchronous within the effect
        setElapsed(0);
      })();
      return;
    }
    const started = new Date(runningEntry.startedAt).getTime();
    const update = () => setElapsed(Math.max(0, Math.round((Date.now() - started) / 1000)));
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, [runningEntry]);

  const myRunning = runningEntry && (!currentUserId || runningEntry.userId === currentUserId);

  async function call(body) {
    setBusy(true);
    try {
      const res = await fetch(`/api/tasks/${taskId}/time`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (res.ok) {
        await onChanged?.();
        return true;
      }
      const data = await res.json().catch(() => ({}));
      return { error: data.error || "Failed" };
    } catch {
      return { error: "Something went wrong" };
    } finally {
      setBusy(false);
    }
  }

  async function start() {
    const r = await call({ action: "start" });
    if (r && r.error) alert(r.error);
  }

  async function stop() {
    const r = await call({ action: "stop", entryId: runningEntry?.id });
    if (r && r.error) alert(r.error);
  }

  async function logManual(e) {
    e.preventDefault();
    const mins = Number(minutes);
    if (!mins || mins <= 0) return;
    const r = await call({ action: "log", minutes: mins, note: note.trim() || undefined });
    if (r && r.error) {
      alert(r.error);
    } else {
      setMinutes("");
      setNote("");
      setLogging(false);
    }
  }

  async function remove(entryId) {
    const r = await call({ action: "delete", entryId });
    if (r && r.error) alert(r.error);
  }

  const estimateMinutes = estimate != null && estimate !== "" ? Number(estimate) * 60 : null;
  const pct = estimateMinutes ? Math.min(100, Math.round((totalMinutes / estimateMinutes) * 100)) : null;

  return (
    <div className="mt-2">
      {/* Timer bar */}
      {canEdit && (
        <div className="flex flex-wrap items-center gap-2">
          {myRunning ? (
            <>
              <button
                onClick={stop}
                disabled={busy}
                className="flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-[12px] font-semibold text-red-600 transition-colors hover:bg-red-100 disabled:opacity-50"
              >
                {busy ? <Loader2 size={12} className="animate-spin" /> : <Square size={11} />}
                Stop timer
              </button>
              <span className="flex items-center gap-1.5 rounded-lg bg-surface px-3 py-1.5 font-mono text-[13px] font-semibold text-ink">
                <Timer size={12} className="text-brand" />
                {formatElapsed(elapsed)}
              </span>
            </>
          ) : (
            <button
              onClick={start}
              disabled={busy}
              className="flex items-center gap-1.5 rounded-lg border border-line bg-card px-3 py-1.5 text-[12px] font-medium text-ink transition-colors hover:bg-surface disabled:opacity-50"
            >
              {busy ? <Loader2 size={12} className="animate-spin" /> : <Play size={11} />}
              Start timer
            </button>
          )}

          {!logging ? (
            <button
              onClick={() => setLogging(true)}
              className="flex items-center gap-1.5 rounded-lg border border-line bg-card px-3 py-1.5 text-[12px] font-medium text-muted transition-colors hover:text-ink"
            >
              <Plus size={11} />
              Log time
            </button>
          ) : null}
        </div>
      )}

      {/* Manual log form */}
      {logging && canEdit && (
        <form onSubmit={logManual} className="mt-2 flex flex-wrap items-center gap-2">
          <input
            type="number"
            min="1"
            value={minutes}
            onChange={(e) => setMinutes(e.target.value)}
            placeholder="Minutes"
            autoFocus
            className="w-28 rounded-lg border border-line bg-card px-3 py-1.5 text-[13px] text-ink placeholder:text-faint focus:border-brand focus:outline-none"
          />
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="What did you work on?"
            className="min-w-[160px] flex-1 rounded-lg border border-line bg-card px-3 py-1.5 text-[13px] text-ink placeholder:text-faint focus:border-brand focus:outline-none"
          />
          <button
            type="submit"
            disabled={busy || !Number(minutes)}
            className="rounded-lg bg-brand px-3 py-1.5 text-[12px] font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
          >
            Add
          </button>
          <button
            type="button"
            onClick={() => { setLogging(false); setMinutes(""); setNote(""); }}
            className="rounded-lg border border-line px-3 py-1.5 text-[12px] font-medium text-muted transition-colors hover:text-ink"
          >
            Cancel
          </button>
        </form>
      )}

      {/* Progress against estimate */}
      {estimateMinutes != null && totalMinutes > 0 && (
        <div className="mt-3">
          <div className="flex items-center justify-between text-[11px] text-muted">
            <span>{formatMinutes(totalMinutes)} of {formatMinutes(estimateMinutes)}</span>
            <span>{pct}%</span>
          </div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface">
            <div
              className={`h-full rounded-full transition-all ${pct > 100 ? "bg-red-500" : "bg-brand"}`}
              style={{ width: `${Math.min(100, pct || 0)}%` }}
            />
          </div>
        </div>
      )}

      {/* Entry list */}
      {entries.length === 0 ? (
        <p className="mt-2 text-[13px] text-muted">No time tracked yet.</p>
      ) : (
        <div className="mt-2 flex flex-col gap-1">
          {entries.map((e) => {
            const isRunning = !e.endedAt;
            return (
              <div key={e.id} className="flex items-center justify-between gap-2 rounded-lg border border-line bg-card px-3 py-2">
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-medium text-ink">
                    {e.note || "Tracked time"}
                    {isRunning && <span className="ml-2 text-[11px] font-semibold text-brand">running</span>}
                  </p>
                  <p className="text-[11px] text-muted">
                    {e.user?.name || "You"} &middot;{" "}
                    {new Date(e.startedAt).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="font-mono text-[13px] font-semibold text-ink">
                    {isRunning ? formatElapsed(elapsed) : formatMinutes(e.minutes)}
                  </span>
                  {canEdit && (
                    <button
                      onClick={() => remove(e.id)}
                      className="p-1 text-faint transition-colors hover:text-red-500"
                      title="Delete entry"
                    >
                      <Trash2 size={12} />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function formatElapsed(seconds) {
  const s = Math.max(0, Math.round(seconds || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${pad(m)}:${pad(sec)}`;
}
