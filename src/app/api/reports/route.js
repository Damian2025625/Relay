import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getAccess, can, ACTIONS } from "@/lib/permissions";
import { detectColumnType } from "@/lib/column-types";

/* Workspace reporting: summary counts, status split, throughput,
   burndown and per-person workload. Read-only, and membership is
   checked before any task data is read, like the other workspace
   routes (see api/time-summary).

   GET /api/reports?workspaceId=..&range=30

   range is one of 7, 30 or 90 days (defaults to 30). */

const DAY_MS = 24 * 60 * 60 * 1000;
const ALLOWED_RANGES = new Set([7, 30, 90]);

/* Column type comes from the stored `type`, falling back to the name so
   boards created before types existed still classify correctly. Same
   rule api/cron/reminders uses. */
function classify(column) {
  if (!column) return "other";
  if (column.type === "done" || detectColumnType(column.name) === "done") return "done";
  if (column.type === "in_progress" || detectColumnType(column.name) === "in_progress") {
    return "in_progress";
  }
  if (column.type === "todo" || detectColumnType(column.name) === "todo") return "todo";
  return "other";
}

/* Due dates are compared on their ISO date part, which is exactly how the
   board and list views already read them (dueParts in dashboard/tasks), so
   the counts here match what the cards show. */
function dayKey(value) {
  return new Date(value).toISOString().slice(0, 10);
}

function dayStart(key) {
  return new Date(`${key}T00:00:00Z`);
}

function label(key) {
  return dayStart(key).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

export async function GET(request) {
  const session = await getSession(request);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const workspaceId = searchParams.get("workspaceId");
  if (!workspaceId) {
    return NextResponse.json({ error: "workspaceId is required." }, { status: 400 });
  }

  const access = await getAccess(workspaceId, session.userId);
  if (!access || !can(access.role, ACTIONS.VIEW)) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  const requested = Number(searchParams.get("range"));
  const range = ALLOWED_RANGES.has(requested) ? requested : 30;

  const [tasks, completions] = await Promise.all([
    prisma.task.findMany({
      where: { board: { workspaceId } },
      select: {
        id: true,
        dueDate: true,
        createdAt: true,
        updatedAt: true,
        column: { select: { name: true, type: true } },
        assignee: { select: { id: true, name: true, avatar: true } },
      },
    }),
    prisma.activity.findMany({
      where: { type: "completed", task: { board: { workspaceId } } },
      select: { taskId: true, createdAt: true },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  const todayKey = dayKey(new Date());
  const startKey = dayKey(new Date(Date.now() - (range - 1) * DAY_MS));

  /* Last completion wins because the rows arrive ascending. Tasks that were
     completed and then reopened now sit in a non-done column, so they are
     excluded from `done` below and simply count as remaining work. */
  const completedAt = new Map();
  for (const a of completions) completedAt.set(a.taskId, a.createdAt);

  const summary = { total: tasks.length, completed: 0, open: 0, overdue: 0, dueToday: 0 };
  const status = { todo: 0, in_progress: 0, done: 0, other: 0 };
  const workload = new Map();
  const completedDays = [];

  for (const task of tasks) {
    const bucket = classify(task.column);
    status[bucket] += 1;

    const done = bucket === "done";
    const dueKey = task.dueDate ? dayKey(task.dueDate) : null;

    if (done) {
      summary.completed += 1;
      const at = completedAt.get(task.id) || task.updatedAt;
      completedDays.push(dayKey(at));
    } else {
      summary.open += 1;
      if (dueKey && dueKey < todayKey) summary.overdue += 1;
      else if (dueKey === todayKey) summary.dueToday += 1;
    }

    const key = task.assignee?.id || null;
    const row = workload.get(key) || {
      userId: key,
      name: task.assignee?.name || "Unassigned",
      avatar: task.assignee?.avatar || null,
      total: 0,
      completed: 0,
      overdue: 0,
    };
    row.total += 1;
    if (done) row.completed += 1;
    else if (dueKey && dueKey < todayKey) row.overdue += 1;
    workload.set(key, row);
  }

  completedDays.sort();

  /* Throughput: 7-day range reads better day by day, longer ranges are
     chunked into weeks so the bars stay legible. */
  const step = range <= 7 ? 1 : 7;
  const buckets = [];
  for (let offset = 0; offset < range; offset += step) {
    const fromKey = dayKey(new Date(dayStart(startKey).getTime() + offset * DAY_MS));
    const endOffset = Math.min(offset + step, range);
    const toKey = dayKey(new Date(dayStart(startKey).getTime() + endOffset * DAY_MS));
    buckets.push({ from: fromKey, to: toKey, label: label(fromKey), completed: 0 });
  }

  for (const day of completedDays) {
    if (day < startKey) continue;
    const bucket = buckets.find((b) => day >= b.from && day < b.to);
    if (bucket) bucket.completed += 1;
  }

  /* Burndown: remaining work per day = everything created up to that day
     minus everything completed up to that day. */
  const createdKeys = tasks.map((t) => dayKey(t.createdAt)).sort();
  const countUpTo = (keys, day) => {
    let n = 0;
    for (const k of keys) {
      if (k > day) break;
      n += 1;
    }
    return n;
  };

  const burndown = [];
  for (let offset = 0; offset < range; offset += 1) {
    const day = dayKey(new Date(dayStart(startKey).getTime() + offset * DAY_MS));
    burndown.push({
      date: day,
      label: label(day),
      remaining: countUpTo(createdKeys, day) - countUpTo(completedDays, day),
    });
  }

  const workloadRows = [...workload.values()]
    .sort((a, b) => b.total - a.total || (a.name || "").localeCompare(b.name || ""))
    .slice(0, 15);

  return NextResponse.json({
    range,
    today: todayKey,
    summary,
    status,
    throughput: buckets,
    burndown,
    workload: workloadRows,
  });
}
