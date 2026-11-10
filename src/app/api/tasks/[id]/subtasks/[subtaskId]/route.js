import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { authorizeTaskEdit } from "@/lib/task-auth";
import { notifyBoard } from "@/lib/pusher";

async function findSubtask(taskId, subtaskId) {
  const subtask = await prisma.subtask.findUnique({ where: { id: subtaskId } });
  if (!subtask || subtask.taskId !== taskId) return null;
  return subtask;
}

export async function PATCH(request, { params }) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id, subtaskId } = await params;
  const { title, done } = await request.json();

  const result = await authorizeTaskEdit(session, id);
  if (result.error) {
    return NextResponse.json({ error: result.error.message }, { status: result.error.status });
  }

  if (!(await findSubtask(id, subtaskId))) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  const subtask = await prisma.subtask.update({
    where: { id: subtaskId },
    data: {
      ...(title !== undefined && { title: title.trim() }),
      ...(done !== undefined && { done: !!done }),
    },
  });

  notifyBoard(result.task.boardId, session.userId, {
    taskId: id,
    subtask,
    subtaskOp: "updated",
  });

  return NextResponse.json({ success: true, subtask });
}

export async function DELETE(request, { params }) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id, subtaskId } = await params;

  const result = await authorizeTaskEdit(session, id);
  if (result.error) {
    return NextResponse.json({ error: result.error.message }, { status: result.error.status });
  }

  if (!(await findSubtask(id, subtaskId))) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  await prisma.subtask.delete({ where: { id: subtaskId } });

  notifyBoard(result.task.boardId, session.userId, {
    taskId: id,
    subtaskOp: "removed",
    subtaskId,
  });

  return NextResponse.json({ success: true });
}
