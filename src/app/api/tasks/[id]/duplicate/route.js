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
  const result = await authorizeTask(session, id, "edit");
  if (result.error) {
    return NextResponse.json({ error: result.error.message }, { status: result.error.status });
  }

  const source = await prisma.task.findUnique({
    where: { id },
    include: {
      labels: true,
      subtasks: { orderBy: { position: "asc" } },
    },
  });
  if (!source) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  const lastTask = await prisma.task.findFirst({
    where: { columnId: source.columnId },
    orderBy: { position: "desc" },
    select: { position: true },
  });

  const created = await prisma.$transaction(async (tx) => {
    const copy = await tx.task.create({
      data: {
        title: `${source.title} (copy)`,
        description: source.description,
        position: (lastTask?.position ?? -1) + 1,
        priority: source.priority,
        dueDate: source.dueDate,
        startDate: source.startDate,
        estimate: source.estimate,
        assigneeId: source.assigneeId,
        createdById: session.userId,
        columnId: source.columnId,
        boardId: source.boardId,
      },
    });

    if (source.labels.length > 0) {
      await tx.taskLabel.createMany({
        data: source.labels.map((l) => ({ taskId: copy.id, labelId: l.labelId })),
      });
    }

    if (source.subtasks.length > 0) {
      await tx.subtask.createMany({
        data: source.subtasks.map((s, i) => ({
          title: s.title,
          done: s.done,
          position: i,
          taskId: copy.id,
        })),
      });
    }

    return copy;
  });

  await logActivity({
    taskId: created.id,
    actorId: session.userId,
    type: ACTIVITY_TYPES.CREATED,
    data: { duplicatedFrom: id },
  });

  const full = await prisma.task.findUnique({
    where: { id: created.id },
    include: {
      assignee: { select: { id: true, name: true, email: true, avatar: true } },
      labels: { include: { label: { select: { id: true, name: true, color: true } } } },
      subtasks: { orderBy: { position: "asc" } },
    },
  });

  const flat = {
    ...full,
    labels: (full.labels || []).map((tl) => tl.label).filter(Boolean),
  };
  notifyBoard(source.boardId, session.userId, { task: flat });

  return NextResponse.json({ success: true, task: flat });
}
