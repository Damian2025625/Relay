import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getAccess, can, ACTIONS } from "@/lib/permissions";
import { notifyWorkspace } from "@/lib/pusher";

export async function POST(request, { params }) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  const source = await prisma.board.findUnique({
    where: { id },
    select: { id: true, name: true, description: true, emoji: true, workspaceId: true },
  });
  if (!source) return NextResponse.json({ error: "Not found." }, { status: 404 });

  const access = await getAccess(source.workspaceId, session.userId);
  if (!access) return NextResponse.json({ error: "Not found." }, { status: 404 });
  if (!can(access.role, ACTIONS.CREATE_PROJECT)) {
    return NextResponse.json({ error: "You don't have permission to duplicate projects." }, { status: 403 });
  }

  // Full copy: columns, labels, tasks (with subtasks + label links)
  const [columns, labels, tasks] = await Promise.all([
    prisma.column.findMany({ where: { boardId: id }, orderBy: { position: "asc" } }),
    prisma.label.findMany({ where: { boardId: id }, orderBy: { position: "asc" } }),
    prisma.task.findMany({
      where: { boardId: id },
      orderBy: { position: "asc" },
      include: {
        subtasks: { orderBy: { position: "asc" } },
        labels: true,
      },
    }),
  ]);

  const newBoard = await prisma.board.create({
    data: {
      name: `${source.name} (copy)`,
      description: source.description,
      emoji: source.emoji,
      workspaceId: source.workspaceId,
    },
    select: { id: true },
  });

  const colMap = {};
  for (const col of columns) {
    const created = await prisma.column.create({
      data: {
        name: col.name,
        color: col.color,
        position: col.position,
        wipLimit: col.wipLimit,
        boardId: newBoard.id,
      },
      select: { id: true },
    });
    colMap[col.id] = created.id;
  }

  const labelMap = {};
  for (const label of labels) {
    const created = await prisma.label.create({
      data: {
        name: label.name,
        color: label.color,
        position: label.position,
        boardId: newBoard.id,
      },
      select: { id: true },
    });
    labelMap[label.id] = created.id;
  }

  for (const task of tasks) {
    const created = await prisma.task.create({
      data: {
        title: task.title,
        description: task.description,
        position: task.position,
        priority: task.priority,
        dueDate: task.dueDate,
        startDate: task.startDate,
        estimate: task.estimate,
        assigneeId: task.assigneeId,
        createdById: session.userId,
        columnId: colMap[task.columnId],
        boardId: newBoard.id,
      },
      select: { id: true },
    });

    if (task.subtasks.length > 0) {
      await prisma.subtask.createMany({
        data: task.subtasks.map((s) => ({
          title: s.title,
          done: s.done,
          position: s.position,
          taskId: created.id,
        })),
      });
    }

    const validLabelLinks = task.labels.filter((tl) => labelMap[tl.labelId]);
    if (validLabelLinks.length > 0) {
      await prisma.taskLabel.createMany({
        data: validLabelLinks.map((tl) => ({
          taskId: created.id,
          labelId: labelMap[tl.labelId],
        })),
      });
    }
  }

  notifyWorkspace(source.workspaceId, session.userId);

  return NextResponse.json({ success: true, board: { id: newBoard.id, name: `${source.name} (copy)` } });
}
