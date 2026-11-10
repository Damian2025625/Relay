import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { authorizeTask } from "@/lib/task-auth";
import { notifyBoard } from "@/lib/pusher";
import { logActivity, ACTIVITY_TYPES } from "@/lib/activity";

export async function POST(request, { params }) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const { boardId, columnId } = await request.json();

  if (!boardId || !columnId) {
    return NextResponse.json({ error: "boardId and columnId are required." }, { status: 400 });
  }

  const result = await authorizeTask(session, id, "edit");
  if (result.error) {
    return NextResponse.json({ error: result.error.message }, { status: result.error.status });
  }

  if (boardId === result.task.boardId) {
    return NextResponse.json({ error: "Task is already on that board." }, { status: 400 });
  }

  const [targetBoard, targetColumn] = await Promise.all([
    prisma.board.findUnique({
      where: { id: boardId },
      select: {
        id: true,
        workspaceId: true,
        workspace: {
          select: {
            userId: true,
            members: {
              where: { userId: session.userId, status: "active" },
              select: { role: true },
            },
          },
        },
      },
    }),
    prisma.column.findUnique({ where: { id: columnId }, select: { id: true, boardId: true, name: true, wipLimit: true } }),
  ]);

  if (!targetBoard || targetBoard.workspaceId !== result.task.board.workspaceId) {
    return NextResponse.json({ error: "Invalid board." }, { status: 400 });
  }
  if (!targetColumn || targetColumn.boardId !== boardId) {
    return NextResponse.json({ error: "Invalid column." }, { status: 400 });
  }

  if (targetColumn.wipLimit !== null) {
    const count = await prisma.task.count({ where: { columnId } });
    if (count >= targetColumn.wipLimit) {
      return NextResponse.json(
        { error: `"${targetColumn.name}" has reached its WIP limit of ${targetColumn.wipLimit}.` },
        { status: 400 }
      );
    }
  }

  const lastTask = await prisma.task.findFirst({
    where: { columnId },
    orderBy: { position: "desc" },
    select: { position: true },
  });

  // Labels belong to a board, so only keep labels that exist on the target board
  const sourceLabels = await prisma.taskLabel.findMany({
    where: { taskId: id },
    select: { labelId: true },
  });
  let keepLabelIds = [];
  if (sourceLabels.length > 0) {
    const targetLabels = await prisma.label.findMany({
      where: {
        boardId,
        id: { in: sourceLabels.map((l) => l.labelId) },
      },
      select: { id: true },
    });
    keepLabelIds = targetLabels.map((l) => l.id);
  }

  const updated = await prisma.$transaction(async (tx) => {
    if (sourceLabels.length > 0) {
      await tx.taskLabel.deleteMany({ where: { taskId: id } });
      if (keepLabelIds.length > 0) {
        await tx.taskLabel.createMany({
          data: keepLabelIds.map((labelId) => ({ taskId: id, labelId })),
        });
      }
    }
    return tx.task.update({
      where: { id },
      data: {
        boardId,
        columnId,
        position: (lastTask?.position ?? -1) + 1,
      },
      include: {
        assignee: { select: { id: true, name: true, email: true, avatar: true } },
        labels: { include: { label: { select: { id: true, name: true, color: true } } } },
        subtasks: { orderBy: { position: "asc" } },
        column: { select: { id: true, name: true, color: true, position: true } },
      },
    });
  });

  await logActivity({
    taskId: id,
    actorId: session.userId,
    type: ACTIVITY_TYPES.MOVED_BOARD,
    data: { fromBoardId: result.task.boardId, toBoardId: boardId, columnId },
  });

  const flat = {
    ...updated,
    labels: (updated.labels || []).map((tl) => tl.label).filter(Boolean),
  };
  // Source board loses the task; target board gains it
  notifyBoard(result.task.boardId, session.userId, { deletedTaskId: id });
  notifyBoard(boardId, session.userId, { task: flat });

  return NextResponse.json({ success: true, task: flat });
}
