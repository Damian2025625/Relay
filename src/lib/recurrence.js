import prisma from "@/lib/prisma";
import { logActivity, ACTIVITY_TYPES } from "@/lib/activity";
import { notify, NOTIFICATION_TYPES } from "@/lib/notify";
import { normalizeRepeat, isValidRepeat, repeatLabel, REPEAT_OPTIONS } from "@/lib/repeat-options";

export { REPEAT_OPTIONS, isValidRepeat, normalizeRepeat, repeatLabel };

function startOfDay(d) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

// Advance a date by the repeat rule. Monthly clamps to the target month's
// last day (Jan 31 -> Feb 28/29).
export function advanceDate(from, repeat) {
  const d = new Date(from);
  if (repeat === "daily") {
    d.setDate(d.getDate() + 1);
  } else if (repeat === "weekdays") {
    do {
      d.setDate(d.getDate() + 1);
    } while (d.getDay() === 0 || d.getDay() === 6);
  } else if (repeat === "weekly") {
    d.setDate(d.getDate() + 7);
  } else if (repeat === "monthly") {
    const day = d.getDate();
    d.setDate(1);
    d.setMonth(d.getMonth() + 1);
    const lastDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    d.setDate(Math.min(day, lastDay));
  }
  return d;
}

function nextOccurrenceDate(task) {
  const today = startOfDay(new Date());
  // Base the next due date on the task's due date, but never in the past
  let base = task.dueDate ? startOfDay(task.dueDate) : today;
  if (base < today) base = today;
  return advanceDate(base, task.repeat);
}

// When a recurring task is completed, create its next occurrence in the
// column the task came from. Idempotent: one successor per source task
// (enforced by the unique recurringOf column). Returns the created/flat
// task or null.
export async function spawnRecurringTask({ sourceId, prevColumnId, actorId }) {
  const source = await prisma.task.findUnique({
    where: { id: sourceId },
    include: {
      labels: { select: { labelId: true } },
      subtasks: { orderBy: { position: "asc" } },
    },
  });
  if (!source || !source.repeat) return null;
  if (source.repeatEndsAt && new Date() > new Date(source.repeatEndsAt)) return null;

  // Already spawned for this occurrence?
  const existing = await prisma.task.findUnique({ where: { recurringOf: sourceId } });
  if (existing) return null;

  const nextDue = nextOccurrenceDate(source);
  const targetColumnId = prevColumnId || source.columnId;
  const column = await prisma.column.findUnique({ where: { id: targetColumnId }, select: { boardId: true, wipLimit: true } });
  if (!column || column.boardId !== source.boardId) return null;

  // WIP limit of the target column
  if (column.wipLimit != null) {
    const count = await prisma.task.count({ where: { columnId: targetColumnId } });
    if (count >= column.wipLimit) return null;
  }

  const lastTask = await prisma.task.findFirst({
    where: { columnId: targetColumnId },
    orderBy: { position: "desc" },
    select: { position: true },
  });

  // Shift the start date by the same day-gap as the due date shift
  let nextStart = null;
  if (source.startDate) {
    const gapDays = Math.round((nextDue - (source.dueDate ? startOfDay(source.dueDate) : startOfDay(new Date()))) / 86400000);
    const shifted = new Date(source.startDate);
    shifted.setDate(shifted.getDate() + Math.max(1, gapDays));
    nextStart = shifted;
  }

  const created = await prisma.$transaction(async (tx) => {
    const next = await tx.task.create({
      data: {
        title: source.title,
        description: source.description,
        dueDate: nextDue,
        startDate: nextStart,
        priority: source.priority,
        estimate: source.estimate,
        assigneeId: source.assigneeId,
        createdById: actorId,
        position: (lastTask?.position ?? -1) + 1,
        columnId: targetColumnId,
        boardId: source.boardId,
        repeat: source.repeat,
        repeatEndsAt: source.repeatEndsAt,
        recurringOf: source.id,
      },
      include: {
        assignee: { select: { id: true, name: true, email: true, avatar: true } },
        labels: { include: { label: { select: { id: true, name: true, color: true } } } },
      },
    });
    if (source.labels.length > 0) {
      await tx.taskLabel.createMany({
        data: source.labels.map((l) => ({ taskId: next.id, labelId: l.labelId })),
      });
    }
    if (source.subtasks.length > 0) {
      await tx.subtask.createMany({
        data: source.subtasks.map((s, i) => ({ taskId: next.id, title: s.title, done: false, position: i })),
      });
    }
    await tx.activity.create({
      data: { taskId: next.id, actorId, type: ACTIVITY_TYPES.CREATED },
    });
    return next;
  });

  await logActivity({
    taskId: sourceId,
    actorId,
    type: ACTIVITY_TYPES.RECURRING_SPAWNED,
    data: { recurringTaskId: created.id, repeat: source.repeat },
  });

  if (created.assigneeId) {
    notify(created.assigneeId, {
      type: NOTIFICATION_TYPES.ASSIGNED,
      taskId: created.id,
      actorId,
      data: { title: created.title },
    });
  }

  return {
    ...created,
    labels: created.labels.map((tl) => tl.label).filter(Boolean),
  };
}
