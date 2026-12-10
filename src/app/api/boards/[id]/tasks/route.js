import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getAccess, can, ACTIONS } from "@/lib/permissions";
import { notifyBoard } from "@/lib/pusher";
import { logActivity, ACTIVITY_TYPES } from "@/lib/activity";
import { normalizePriority } from "@/lib/priority";
import { notify, NOTIFICATION_TYPES } from "@/lib/notify";
import { normalizeRepeat, isValidRepeat } from "@/lib/recurrence";
import { syncTaskDueDate } from "@/lib/calendar-sync";

export async function POST(request, { params }) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const { title, description, columnId, dueDate, startDate, priority, estimate, assigneeId, labelIds, repeat, sprintId } = await request.json();

  if (!title?.trim()) {
    return NextResponse.json({ error: "Title is required." }, { status: 400 });
  }
  if (!isValidRepeat(repeat)) {
    return NextResponse.json({ error: "Invalid repeat value." }, { status: 400 });
  }

  const board = await prisma.board.findUnique({
    where: { id },
    select: { workspaceId: true },
  });

  if (!board) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  const access = await getAccess(board.workspaceId, session.userId);
  if (!access) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 403 });
  }

  if (!can(access.role, ACTIONS.CREATE_TASK)) {
    return NextResponse.json({ error: "You don't have permission to create tasks." }, { status: 403 });
  }

  // Verify column belongs to this board
  const column = await prisma.column.findUnique({ where: { id: columnId } });
  if (!column || column.boardId !== id) {
    return NextResponse.json({ error: "Invalid column." }, { status: 400 });
  }

  // WIP limit
  if (column.wipLimit !== null) {
    const count = await prisma.task.count({ where: { columnId } });
    if (count >= column.wipLimit) {
      return NextResponse.json(
        { error: `"${column.name}" has reached its WIP limit of ${column.wipLimit}.` },
        { status: 400 }
      );
    }
  }

  // Get next position in this column
  const lastTask = await prisma.task.findFirst({
    where: { columnId },
    orderBy: { position: "desc" },
  });

  const ids = Array.isArray(labelIds) ? [...new Set(labelIds)] : [];
  if (ids.length > 0) {
    const count = await prisma.label.count({
      where: { id: { in: ids }, boardId: id },
    });
    if (count !== ids.length) {
      return NextResponse.json({ error: "Invalid label." }, { status: 400 });
    }
  }

  const task = await prisma.$transaction(async (tx) => {
    const created = await tx.task.create({
      data: {
        title: title.trim(),
        description: description?.trim() || null,
        dueDate: dueDate ? new Date(dueDate) : null,
        startDate: startDate ? new Date(startDate) : null,
        priority: normalizePriority(priority),
        estimate: estimate === null || estimate === undefined || estimate === "" ? null : Number(estimate),
        assigneeId: assigneeId || null,
        sprintId: sprintId || null,
        createdById: session.userId,
        repeat: normalizeRepeat(repeat),
        position: (lastTask?.position ?? -1) + 1,
        columnId,
        boardId: id,
      },
      include: {
        assignee: { select: { id: true, name: true, email: true, avatar: true } },
        sprint: { select: { id: true, name: true, status: true } },
        labels: { include: { label: { select: { id: true, name: true, color: true } } } },
      },
    });

    if (ids.length > 0) {
      await tx.taskLabel.createMany({
        data: ids.map((labelId) => ({ taskId: created.id, labelId })),
      });
    }

    await tx.activity.create({
      data: {
        taskId: created.id,
        actorId: session.userId,
        type: ACTIVITY_TYPES.CREATED,
      },
    });

    return created;
  });

  const flatTask = {
    ...task,
    labels: task.labels.map((tl) => tl.label).filter(Boolean),
  };
  notifyBoard(id, session.userId, { task: flatTask });
  if (task.assigneeId) {
    notify(task.assigneeId, {
      type: NOTIFICATION_TYPES.ASSIGNED,
      taskId: task.id,
      actorId: session.userId,
      data: { title: task.title },
    });
  }

  /* Automatically push new task to Google Calendar if it has a due date */
  if (task.dueDate) {
    syncTaskDueDate(id, task.id).catch(() => {});
  }

  return NextResponse.json({ task: flatTask });
}
