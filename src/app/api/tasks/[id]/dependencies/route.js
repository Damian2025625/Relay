import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getAccess, can, ACTIONS } from "@/lib/permissions";
import { notifyBoard } from "@/lib/pusher";

export async function POST(request, { params }) {
  const session = await getSession(request);
  if (!session) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });

  const { id } = await params;
  const { dependsOnId } = await request.json();
  if (!dependsOnId) return NextResponse.json({ error: "dependsOnId required." }, { status: 400 });
  if (dependsOnId === id) return NextResponse.json({ error: "A task cannot depend on itself." }, { status: 400 });

  const task = await prisma.task.findUnique({
    where: { id },
    select: { id: true, boardId: true, board: { select: { workspaceId: true } } },
  });
  if (!task) return NextResponse.json({ error: "Task not found." }, { status: 404 });

  const access = await getAccess(task.board.workspaceId, session.userId);
  if (!access) return NextResponse.json({ error: "Unauthorized." }, { status: 403 });
  if (!can(access.role, ACTIONS.EDIT_TASK)) return NextResponse.json({ error: "No permission." }, { status: 403 });

  // Target must exist on the same board
  const target = await prisma.task.findUnique({ where: { id: dependsOnId }, select: { boardId: true } });
  if (!target || target.boardId !== task.boardId) {
    return NextResponse.json({ error: "Invalid task." }, { status: 400 });
  }

  // Prevent circular: if dependsOn already depends on id (directly or transitively), block
  const createsCycle = await wouldCreateCycle(id, dependsOnId);
  if (createsCycle) return NextResponse.json({ error: "This would create a circular dependency." }, { status: 400 });

  await prisma.taskDependency.upsert({
    where: { taskId_dependsOnId: { taskId: id, dependsOnId } },
    update: {},
    create: { taskId: id, dependsOnId },
  });

  notifyBoard(task.boardId, session.userId);
  return NextResponse.json({ success: true });
}

export async function DELETE(request, { params }) {
  const session = await getSession(request);
  if (!session) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });

  const { id } = await params;
  const { searchParams } = new URL(request.url);
  const dependsOnId = searchParams.get("dependsOnId");
  if (!dependsOnId) return NextResponse.json({ error: "dependsOnId required." }, { status: 400 });

  const task = await prisma.task.findUnique({
    where: { id },
    select: { boardId: true, board: { select: { workspaceId: true } } },
  });
  if (!task) return NextResponse.json({ error: "Task not found." }, { status: 404 });

  const access = await getAccess(task.board.workspaceId, session.userId);
  if (!access) return NextResponse.json({ error: "Unauthorized." }, { status: 403 });
  if (!can(access.role, ACTIONS.EDIT_TASK)) return NextResponse.json({ error: "No permission." }, { status: 403 });

  await prisma.taskDependency.deleteMany({ where: { taskId: id, dependsOnId } });
  notifyBoard(task.boardId, session.userId);
  return NextResponse.json({ success: true });
}

// Check if adding taskId -> dependsOnId creates a cycle
async function wouldCreateCycle(taskId, dependsOnId) {
  // A cycle exists if taskId is already reachable from dependsOnId via "depends on" edges
  // i.e., if dependsOnId (transitively) depends on taskId
  const visited = new Set();
  const queue = [dependsOnId];
  while (queue.length > 0) {
    const current = queue.shift();
    if (current === taskId) return true;
    if (visited.has(current)) continue;
    visited.add(current);
    const deps = await prisma.taskDependency.findMany({
      where: { taskId: current },
      select: { dependsOnId: true },
    });
    queue.push(...deps.map((d) => d.dependsOnId));
  }
  return false;
}
