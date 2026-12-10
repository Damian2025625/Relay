import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getAccess, can, ACTIONS } from "@/lib/permissions";
import { notifyBoard } from "@/lib/pusher";

export async function PATCH(request, { params }) {
  const session = await getSession(request);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { sprintId } = await params;
  const sprint = await prisma.sprint.findUnique({
    where: { id: sprintId },
    include: { board: { select: { id: true, workspaceId: true } } },
  });
  if (!sprint) return NextResponse.json({ error: "Not found." }, { status: 404 });

  const access = await getAccess(sprint.board.workspaceId, session.userId);
  if (!access) return NextResponse.json({ error: "Unauthorized." }, { status: 403 });
  if (!can(access.role, ACTIONS.CREATE_TASK)) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  const body = await request.json();
  const { name, goal, startDate, endDate, status, moveUnfinishedToSprintId } = body;

  const nextStatus = ["planned", "active", "completed"].includes(status) ? status : undefined;

  if (nextStatus === "active") {
    await prisma.sprint.updateMany({
      where: { boardId: sprint.boardId, status: "active", id: { not: sprintId } },
      data: { status: "completed" },
    });
  }

  // If completing a sprint, roll unfinished tasks (not in Done column) to next sprint or backlog
  let rolledCount = 0;
  if (nextStatus === "completed" && sprint.status !== "completed") {
    const doneCols = await prisma.column.findMany({
      where: {
        boardId: sprint.boardId,
        OR: [{ type: "done" }, { name: { equals: "done", mode: "insensitive" } }],
      },
      select: { id: true },
    });
    const doneColIds = doneCols.map((c) => c.id);

    let targetSprintId = null;
    if (moveUnfinishedToSprintId && moveUnfinishedToSprintId !== sprintId) {
      const target = await prisma.sprint.findFirst({
        where: { id: moveUnfinishedToSprintId, boardId: sprint.boardId },
        select: { id: true },
      });
      if (target) targetSprintId = target.id;
    }

    const res = await prisma.task.updateMany({
      where: {
        sprintId,
        ...(doneColIds.length > 0 && { columnId: { notIn: doneColIds } }),
      },
      data: { sprintId: targetSprintId },
    });
    rolledCount = res.count;
  }

  const updated = await prisma.sprint.update({
    where: { id: sprintId },
    data: {
      ...(name !== undefined && name.trim() && { name: name.trim() }),
      ...(goal !== undefined && { goal: goal?.trim() || null }),
      ...(startDate !== undefined && { startDate: startDate ? new Date(startDate) : null }),
      ...(endDate !== undefined && { endDate: endDate ? new Date(endDate) : null }),
      ...(nextStatus !== undefined && { status: nextStatus }),
    },
  });

  notifyBoard(sprint.boardId, session.userId, { type: "sprint:changed" });

  return NextResponse.json({ sprint: updated, rolledCount });
}

export async function DELETE(request, { params }) {
  const session = await getSession(request);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { sprintId } = await params;
  const sprint = await prisma.sprint.findUnique({
    where: { id: sprintId },
    include: { board: { select: { id: true, workspaceId: true } } },
  });
  if (!sprint) return NextResponse.json({ error: "Not found." }, { status: 404 });

  const access = await getAccess(sprint.board.workspaceId, session.userId);
  if (!access) return NextResponse.json({ error: "Unauthorized." }, { status: 403 });
  if (!can(access.role, ACTIONS.CREATE_TASK)) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  await prisma.sprint.delete({ where: { id: sprintId } });
  notifyBoard(sprint.boardId, session.userId, { type: "sprint:changed" });

  return NextResponse.json({ success: true });
}
