import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export async function GET(request) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const workspaceId = searchParams.get("workspaceId") || undefined;
  const boardId = searchParams.get("boardId") || undefined;
  const priority = searchParams.get("priority") || undefined;
  const status = searchParams.get("status") || undefined;
  const dueFrom = searchParams.get("dueFrom") || undefined;
  const dueTo = searchParams.get("dueTo") || undefined;
  const q = searchParams.get("q") || undefined;

  const where = {
    assigneeId: session.userId,
    ...(boardId && { boardId }),
    ...(priority && { priority }),
    ...(q && { title: { contains: q, mode: "insensitive" } }),
    column: {
      ...(status && { name: { equals: status, mode: "insensitive" } }),
      board: {
        archived: false,
        ...(workspaceId
          ? { workspaceId }
          : {
              workspace: {
                OR: [
                  { userId: session.userId },
                  { members: { some: { userId: session.userId, status: "active" } } },
                ],
              },
            }),
      },
    },
  };

  if (dueFrom && dueTo) {
    where.dueDate = { gte: new Date(dueFrom + "T00:00:00"), lte: new Date(dueTo + "T23:59:59") };
  } else if (dueFrom) {
    where.dueDate = { gte: new Date(dueFrom + "T00:00:00") };
  } else if (dueTo) {
    where.dueDate = { lte: new Date(dueTo + "T23:59:59") };
  }

  const tasks = await prisma.task.findMany({
    where,
    include: {
      column: { select: { id: true, name: true, color: true } },
      board: { select: { id: true, name: true, emoji: true, workspaceId: true } },
      assignee: { select: { id: true, name: true, email: true, avatar: true } },
      labels: { include: { label: { select: { id: true, name: true, color: true } } } },
      _count: { select: { subtasks: true, comments: true, attachments: true } },
    },
    orderBy: [
      { dueDate: { sort: "asc", nulls: "last" } },
      { createdAt: "desc" },
    ],
  });

  const flattened = tasks.map((t) => ({
    ...t,
    labels: (t.labels || []).map((tl) => tl.label).filter(Boolean),
  }));

  return NextResponse.json({ tasks: flattened });
}
