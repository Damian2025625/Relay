import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getAccess, can, ACTIONS } from "@/lib/permissions";
import { notifyBoard } from "@/lib/pusher";

export async function GET(request, { params }) {
  const session = await getSession(request);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const board = await prisma.board.findUnique({
    where: { id },
    select: { workspaceId: true },
  });
  if (!board) return NextResponse.json({ error: "Not found." }, { status: 404 });

  const access = await getAccess(board.workspaceId, session.userId);
  if (!access) return NextResponse.json({ error: "Unauthorized." }, { status: 403 });

  const sprints = await prisma.sprint.findMany({
    where: { boardId: id },
    orderBy: [{ createdAt: "desc" }],
    include: {
      _count: { select: { tasks: true } },
    },
  });

  return NextResponse.json({ sprints });
}

export async function POST(request, { params }) {
  const session = await getSession(request);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const board = await prisma.board.findUnique({
    where: { id },
    select: { workspaceId: true },
  });
  if (!board) return NextResponse.json({ error: "Not found." }, { status: 404 });

  const access = await getAccess(board.workspaceId, session.userId);
  if (!access) return NextResponse.json({ error: "Unauthorized." }, { status: 403 });
  if (!can(access.role, ACTIONS.CREATE_TASK)) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  const body = await request.json();
  const name = (body.name || "").trim();
  if (!name) return NextResponse.json({ error: "Sprint name is required." }, { status: 400 });

  const status = ["planned", "active"].includes(body.status) ? body.status : "planned";

  // If creating as active, complete any currently active sprint on this board
  if (status === "active") {
    await prisma.sprint.updateMany({
      where: { boardId: id, status: "active" },
      data: { status: "completed" },
    });
  }

  const sprint = await prisma.sprint.create({
    data: {
      name,
      goal: body.goal?.trim() || null,
      status,
      startDate: body.startDate ? new Date(body.startDate) : null,
      endDate: body.endDate ? new Date(body.endDate) : null,
      boardId: id,
    },
  });

  notifyBoard(id, session.userId, { type: "sprint:changed" });

  return NextResponse.json({ sprint }, { status: 201 });
}
