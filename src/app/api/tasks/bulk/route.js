import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getAccess, can, ACTIONS } from "@/lib/permissions";
import { notifyBoard } from "@/lib/pusher";
import { normalizePriority } from "@/lib/priority";
import { autoUnblockDependents, notify, NOTIFICATION_TYPES } from "@/lib/notify";

const VALID_ACTIONS = ["move", "priority", "assignee", "delete", "label"];

export async function POST(request) {
  const session = await getSession(request);
  if (!session) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });

  const { taskIds, action, value, boardId } = await request.json();
  if (!Array.isArray(taskIds) || taskIds.length === 0) {
    return NextResponse.json({ error: "taskIds required." }, { status: 400 });
  }
  if (!VALID_ACTIONS.includes(action)) {
    return NextResponse.json({ error: "Invalid action." }, { status: 400 });
  }
  if (!boardId) return NextResponse.json({ error: "boardId required." }, { status: 400 });

  const board = await prisma.board.findUnique({ where: { id: boardId }, select: { workspaceId: true } });
  if (!board) return NextResponse.json({ error: "Board not found." }, { status: 404 });

  const access = await getAccess(board.workspaceId, session.userId);
  if (!access) return NextResponse.json({ error: "Unauthorized." }, { status: 403 });

  // Verify all tasks belong to this board
  const tasks = await prisma.task.findMany({
    where: { id: { in: taskIds }, boardId },
    select: { id: true, columnId: true, title: true, assigneeId: true },
  });
  if (tasks.length !== taskIds.length) {
    return NextResponse.json({ error: "Some tasks were not found on this board." }, { status: 400 });
  }

  const uniqueTasks = [...new Set(taskIds)];

  if (action === "delete") {
    if (!can(access.role, ACTIONS.DELETE_TASK)) {
      return NextResponse.json({ error: "No permission to delete tasks." }, { status: 403 });
    }
    await prisma.task.deleteMany({ where: { id: { in: uniqueTasks }, boardId } });
  } else if (action === "move") {
    if (!can(access.role, ACTIONS.EDIT_TASK)) {
      return NextResponse.json({ error: "No permission to edit tasks." }, { status: 403 });
    }
    const column = await prisma.column.findUnique({ where: { id: value }, select: { boardId: true } });
    if (!column || column.boardId !== boardId) {
      return NextResponse.json({ error: "Invalid column." }, { status: 400 });
    }
    // Append to end of destination column
    const maxTask = await prisma.task.findFirst({
      where: { columnId: value },
      orderBy: { position: "desc" },
      select: { position: true },
    });
    let pos = (maxTask?.position ?? -1) + 1;
    // Guard: pending-approval tasks cannot be bulk-moved into Done
    const destColumn = await prisma.column.findUnique({ where: { id: value }, select: { type: true } });
    if (destColumn?.type === "done") {
      const pendingCount = await prisma.task.count({
        where: { id: { in: uniqueTasks }, approvalStatus: "pending" },
      });
      if (pendingCount > 0) {
        return NextResponse.json(
          {
            error:
              pendingCount === 1
                ? "1 task is waiting for approval and cannot be moved to Done."
                : `${pendingCount} tasks are waiting for approval and cannot be moved to Done.`,
          },
          { status: 400 }
        );
      }
    }
    for (const tid of uniqueTasks) {
      await prisma.task.update({ where: { id: tid }, data: { columnId: value, position: pos++ } });
    }
    // Auto-unblock if moving to a Done column
    if (destColumn?.type === "done") {
      let totalUnblocked = 0;
      for (const tid of uniqueTasks) {
        const r = await autoUnblockDependents(tid, session.userId);
        totalUnblocked += r.unblocked;
      }
      if (totalUnblocked > 0) {
        return NextResponse.json({ success: true, count: uniqueTasks.length, unblocked: totalUnblocked });
      }
    }
  } else if (action === "priority") {
    if (!can(access.role, ACTIONS.EDIT_TASK)) {
      return NextResponse.json({ error: "No permission to edit tasks." }, { status: 403 });
    }
    const prio = normalizePriority(value);
    await prisma.task.updateMany({ where: { id: { in: uniqueTasks } }, data: { priority: prio } });
  } else if (action === "assignee") {
    if (!can(access.role, ACTIONS.EDIT_TASK)) {
      return NextResponse.json({ error: "No permission to edit tasks." }, { status: 403 });
    }
    await prisma.task.updateMany({ where: { id: { in: uniqueTasks } }, data: { assigneeId: value || null } });
    if (value) {
      for (const t of tasks) {
        if (t.assigneeId !== value) {
          notify(value, {
            type: NOTIFICATION_TYPES.ASSIGNED,
            taskId: t.id,
            actorId: session.userId,
            data: { title: t.title },
          });
        }
      }
    }
  } else if (action === "label") {
    if (!can(access.role, ACTIONS.EDIT_TASK)) {
      return NextResponse.json({ error: "No permission to edit tasks." }, { status: 403 });
    }
    const { labelId, mode } = value; // mode: "add" | "remove"
    if (!labelId) return NextResponse.json({ error: "labelId required." }, { status: 400 });
    if (mode === "add") {
      // Only add if label belongs to this board and not already linked
      const label = await prisma.label.findUnique({ where: { id: labelId }, select: { boardId: true } });
      if (!label || label.boardId !== boardId) {
        return NextResponse.json({ error: "Invalid label." }, { status: 400 });
      }
      const existing = await prisma.taskLabel.findMany({
        where: { taskId: { in: uniqueTasks }, labelId },
        select: { taskId: true },
      });
      const existingIds = new Set(existing.map((e) => e.taskId));
      const toCreate = uniqueTasks.filter((t) => !existingIds.has(t));
      if (toCreate.length > 0) {
        await prisma.taskLabel.createMany({
          data: toCreate.map((taskId) => ({ taskId, labelId })),
          skipDuplicates: true,
        });
      }
    } else {
      await prisma.taskLabel.deleteMany({
        where: { taskId: { in: uniqueTasks }, labelId },
      });
    }
  }

  notifyBoard(boardId, session.userId);
  return NextResponse.json({ success: true, count: uniqueTasks.length });
}
