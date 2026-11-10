import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getAccess, can, ACTIONS } from "@/lib/permissions";
import { notifyBoard } from "@/lib/pusher";

export async function GET(request, { params }) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const board = await prisma.board.findUnique({
    where: { id },
    select: { id: true, workspaceId: true },
  });

  if (!board) {
    return NextResponse.json({ error: "Board not found" }, { status: 404 });
  }

  const access = await getAccess(board.workspaceId, session.userId);
  if (!access || !can(access.role, ACTIONS.VIEW)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const doc = await prisma.boardDoc.findUnique({
    where: { boardId: id },
    include: {
      updatedBy: {
        select: { id: true, name: true, email: true, avatar: true },
      },
    },
  });

  return NextResponse.json({
    doc: doc || {
      id: null,
      boardId: id,
      content: "",
      updatedAt: null,
      updatedBy: null,
    },
    canEdit: access.role !== "viewer",
  });
}

export async function PUT(request, { params }) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const board = await prisma.board.findUnique({
    where: { id },
    select: { id: true, workspaceId: true },
  });

  if (!board) {
    return NextResponse.json({ error: "Board not found" }, { status: 404 });
  }

  const access = await getAccess(board.workspaceId, session.userId);
  if (!access || !can(access.role, ACTIONS.VIEW)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  if (access.role === "viewer") {
    return NextResponse.json({ error: "Viewers cannot edit project notes." }, { status: 403 });
  }

  const body = await request.json().catch(() => ({}));
  const content = typeof body.content === "string" ? body.content : "";

  const doc = await prisma.boardDoc.upsert({
    where: { boardId: id },
    create: {
      boardId: id,
      content,
      updatedById: session.userId,
    },
    update: {
      content,
      updatedById: session.userId,
    },
    include: {
      updatedBy: {
        select: { id: true, name: true, email: true, avatar: true },
      },
    },
  });

  // Broadcast to other teammates on the board
  notifyBoard(id, session.userId, {
    docUpdated: true,
    docId: doc.id,
    updatedAt: doc.updatedAt,
    updatedBy: doc.updatedBy,
    content: doc.content,
  });

  return NextResponse.json({ doc, canEdit: true });
}
