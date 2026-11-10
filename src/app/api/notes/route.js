import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getAccess, can, ACTIONS } from "@/lib/permissions";
import { notifyBoard } from "@/lib/pusher";

export async function GET(request) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const boardId = searchParams.get("boardId");
  if (!boardId) {
    return NextResponse.json({ error: "boardId is required" }, { status: 400 });
  }
  const showArchived = searchParams.get("archived") === "1";
  const q = (searchParams.get("q") || "").trim();

  const board = await prisma.board.findUnique({
    where: { id: boardId },
    select: { id: true, workspaceId: true },
  });
  if (!board) {
    return NextResponse.json({ error: "Board not found" }, { status: 404 });
  }

  const access = await getAccess(board.workspaceId, session.userId);
  if (!access || !can(access.role, ACTIONS.VIEW)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const where = { boardId, archived: showArchived };
  if (q) {
    where.OR = [
      { title: { contains: q, mode: "insensitive" } },
      { content: { contains: q, mode: "insensitive" } },
    ];
  }

  const notes = await prisma.note.findMany({
    where,
    orderBy: [{ pinned: "desc" }, { order: "asc" }, { updatedAt: "desc" }],
    include: {
      createdBy: { select: { id: true, name: true, email: true, avatar: true } },
      updatedBy: { select: { id: true, name: true, email: true, avatar: true } },
    },
  });

  const archivedCount = await prisma.note.count({ where: { boardId, archived: true } });
  const canEditNotes = access.role !== "viewer";

  return NextResponse.json({ notes, canEdit: canEditNotes, archivedCount });
}

export async function POST(request) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => ({}));
  const boardId = body.boardId;
  const title = typeof body.title === "string" && body.title.trim() ? body.title.trim() : "Untitled note";
  const content = typeof body.content === "string" ? body.content : "";

  if (!boardId) {
    return NextResponse.json({ error: "boardId is required" }, { status: 400 });
  }

  const board = await prisma.board.findUnique({
    where: { id: boardId },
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
    return NextResponse.json({ error: "Viewers cannot create notes." }, { status: 403 });
  }

  const note = await prisma.note.create({
    data: {
      title,
      content,
      boardId,
      createdById: session.userId,
      updatedById: session.userId,
    },
    include: {
      createdBy: { select: { id: true, name: true, email: true, avatar: true } },
      updatedBy: { select: { id: true, name: true, email: true, avatar: true } },
    },
  });

  notifyBoard(boardId, session.userId, {
    notesCreated: true,
    note,
  });

  return NextResponse.json({ note, canEdit: true }, { status: 201 });
}
