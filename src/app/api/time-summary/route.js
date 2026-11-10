import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getAccess, can, ACTIONS } from "@/lib/permissions";

/* Estimate vs actual for the time entries recorded on this app.

   GET /api/time-summary                 -> signed in user's tasks across workspaces
   GET /api/time-summary?workspaceId=..  -> user's tasks in one workspace
   GET /api/time-summary?boardId=..      -> every task on one board

   Estimates are stored as hours (see TimeTracker), so both totals come back
   in minutes to avoid rounding twice. */

export async function GET(request) {
  const session = await getSession(request);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const workspaceId = searchParams.get("workspaceId");
  const boardId = searchParams.get("boardId");

  const where = {};

  if (boardId) {
    const board = await prisma.board.findUnique({
      where: { id: boardId },
      select: { workspaceId: true },
    });
    if (!board) return NextResponse.json({ error: "Board not found" }, { status: 404 });

    const access = await getAccess(board.workspaceId, session.userId);
    if (!access || !can(access.role, ACTIONS.VIEW)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    where.boardId = boardId;
  } else {
    if (workspaceId) {
      const access = await getAccess(workspaceId, session.userId);
      if (!access || !can(access.role, ACTIONS.VIEW)) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
      where.board = { workspaceId };
    }
    where.assigneeId = session.userId;
  }

  const [tasks, time] = await Promise.all([
    prisma.task.findMany({
      where,
      select: { id: true, title: true, estimate: true, boardId: true },
    }),
    prisma.timeEntry.aggregate({
      where: { task: { ...where } },
      _sum: { minutes: true },
      _count: { id: true },
    }),
  ]);

  const withEstimate = tasks.filter((t) => t.estimate != null && Number(t.estimate) > 0);
  const estimatedMinutes = withEstimate.reduce((sum, t) => sum + Number(t.estimate) * 60, 0);
  const actualMinutes = time._sum.minutes || 0;

  // Per task, to show where the overrun is
  const trackedByTask = await prisma.timeEntry.groupBy({
    by: ["taskId"],
    where: { task: { ...where } },
    _sum: { minutes: true },
  });
  const trackedMap = new Map(trackedByTask.map((r) => [r.taskId, r._sum.minutes || 0]));

  const rows = tasks
    .map((t) => ({
      taskId: t.id,
      title: t.title,
      boardId: t.boardId,
      estimatedMinutes: t.estimate != null && Number(t.estimate) > 0 ? Number(t.estimate) * 60 : null,
      actualMinutes: trackedMap.get(t.id) || 0,
    }))
    .filter((r) => r.estimatedMinutes != null || r.actualMinutes > 0)
    .sort((a, b) => b.actualMinutes - a.actualMinutes);

  const ratio = estimatedMinutes > 0 ? actualMinutes / estimatedMinutes : null;

  return NextResponse.json({
    scope: boardId ? "board" : workspaceId ? "workspace" : "mine",
    estimatedMinutes,
    actualMinutes,
    tasksTotal: tasks.length,
    tasksWithEstimate: withEstimate.length,
    tasksTracked: rows.filter((r) => r.actualMinutes > 0).length,
    ratio,
    tasks: rows.slice(0, 25),
  });
}
