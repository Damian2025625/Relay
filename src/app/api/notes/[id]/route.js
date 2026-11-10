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
  const note = await prisma.note.findUnique({
    where: { id },
    include: {
      board: { select: { id: true, workspaceId: true } },
      createdBy: { select: { id: true, name: true, email: true, avatar: true } },
      updatedBy: { select: { id: true, name: true, email: true, avatar: true } },
    },
  });
  if (!note) {
    return NextResponse.json({ error: "Note not found" }, { status: 404 });
  }

  const access = await getAccess(note.board.workspaceId, session.userId);
  if (!access || !can(access.role, ACTIONS.VIEW)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  return NextResponse.json({ note, canEdit: access.role !== "viewer" });
}

export async function PUT(request, { params }) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const note = await prisma.note.findUnique({
    where: { id },
    include: { board: { select: { id: true, workspaceId: true } } },
  });
  if (!note) {
    return NextResponse.json({ error: "Note not found" }, { status: 404 });
  }

  const access = await getAccess(note.board.workspaceId, session.userId);
  if (!access || !can(access.role, ACTIONS.VIEW)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (access.role === "viewer") {
    return NextResponse.json({ error: "Viewers cannot edit notes." }, { status: 403 });
  }

  const body = await request.json().catch(() => ({}));
  const data = {};
  if (typeof body.title === "string") data.title = body.title.trim() || "Untitled note";
  if (typeof body.content === "string") data.content = body.content;
  if (typeof body.archived === "boolean") data.archived = body.archived;
  if (typeof body.pinned === "boolean") data.pinned = body.pinned;
  data.updatedById = session.userId;

  const updated = await prisma.note.update({
    where: { id },
    data,
    include: {
      createdBy: { select: { id: true, name: true, email: true, avatar: true } },
      updatedBy: { select: { id: true, name: true, email: true, avatar: true } },
    },
  });

  notifyBoard(note.board.id, session.userId, {
    notesUpdated: true,
    note: updated,
  });

  return NextResponse.json({ note: updated });
}

export async function DELETE(request, { params }) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const note = await prisma.note.findUnique({
    where: { id },
    include: { board: { select: { id: true, workspaceId: true } } },
  });
  if (!note) {
    return NextResponse.json({ error: "Note not found" }, { status: 404 });
  }

  const access = await getAccess(note.board.workspaceId, session.userId);
  if (!access || !can(access.role, ACTIONS.VIEW)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (access.role === "viewer") {
    return NextResponse.json({ error: "Viewers cannot delete notes." }, { status: 403 });
  }

  await prisma.note.delete({ where: { id } });

  notifyBoard(note.board.id, session.userId, {
    notesDeleted: true,
    noteId: id,
  });

  return NextResponse.json({ ok: true });
}
