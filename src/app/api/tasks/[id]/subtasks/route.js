import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { authorizeTaskEdit } from "@/lib/task-auth";
import { notifyBoard } from "@/lib/pusher";

export async function POST(request, { params }) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const { title } = await request.json();

  if (!title?.trim()) {
    return NextResponse.json({ error: "Subtask title is required." }, { status: 400 });
  }

  const result = await authorizeTaskEdit(session, id);
  if (result.error) {
    return NextResponse.json({ error: result.error.message }, { status: result.error.status });
  }

  const last = await prisma.subtask.findFirst({
    where: { taskId: id },
    orderBy: { position: "desc" },
    select: { position: true },
  });

  const subtask = await prisma.subtask.create({
    data: {
      title: title.trim(),
      taskId: id,
      position: (last?.position ?? -1) + 1,
    },
  });

  notifyBoard(result.task.boardId, session.userId, {
    taskId: id,
    subtask,
    subtaskOp: "added",
  });

  return NextResponse.json({ success: true, subtask });
}
