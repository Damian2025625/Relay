import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getAccess, can, ACTIONS } from "@/lib/permissions";
import { notifyBoard } from "@/lib/pusher";

export async function POST(request, { params }) {
  const session = await getSession(request);
  if (!session) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });

  const { id } = await params;
  const task = await prisma.task.findUnique({
    where: { id },
    select: { boardId: true, board: { select: { workspaceId: true } } },
  });
  if (!task) return NextResponse.json({ error: "Task not found." }, { status: 404 });

  const access = await getAccess(task.board.workspaceId, session.userId);
  if (!access) return NextResponse.json({ error: "Unauthorized." }, { status: 403 });

  await prisma.taskFollower.upsert({
    where: { taskId_userId: { taskId: id, userId: session.userId } },
    update: {},
    create: { taskId: id, userId: session.userId },
  });

  return NextResponse.json({ success: true, following: true });
}

export async function DELETE(request, { params }) {
  const session = await getSession(request);
  if (!session) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });

  const { id } = await params;
  // Same lookup as POST: without it the response confirms whether an arbitrary
  // task id exists to anyone signed in.
  const task = await prisma.task.findUnique({
    where: { id },
    select: { board: { select: { workspaceId: true } } },
  });
  if (!task) return NextResponse.json({ error: "Task not found." }, { status: 404 });

  const access = await getAccess(task.board.workspaceId, session.userId);
  if (!access) return NextResponse.json({ error: "Unauthorized." }, { status: 403 });

  await prisma.taskFollower.deleteMany({
    where: { taskId: id, userId: session.userId },
  });

  return NextResponse.json({ success: true, following: false });
}
