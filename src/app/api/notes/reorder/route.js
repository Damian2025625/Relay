import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getAccess, can, ACTIONS } from "@/lib/permissions";
import { notifyBoard } from "@/lib/pusher";

/* Reorder notes on a board after a drag: { boardId, orderedIds: [id, id, ...] }
   The array order becomes the notes' display order (pins still float to the top). */
export async function PUT(request) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => ({}));
  const boardId = body.boardId;
  const orderedIds = Array.isArray(body.orderedIds) ? body.orderedIds.filter((x) => typeof x === "string") : [];
  if (!boardId || orderedIds.length === 0) {
    return NextResponse.json({ error: "boardId and orderedIds are required" }, { status: 400 });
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
    return NextResponse.json({ error: "Viewers cannot reorder notes." }, { status: 403 });
  }

  // Make sure every id belongs to this board before touching anything
  const owned = await prisma.note.findMany({
    where: { id: { in: orderedIds }, boardId },
    select: { id: true },
  });
  const ownedIds = new Set(owned.map((n) => n.id));

  await prisma.$transaction(
    orderedIds
      .filter((id) => ownedIds.has(id))
      .map((id, i) => prisma.note.update({ where: { id }, data: { order: i } }))
  );

  notifyBoard(boardId, session.userId, { notesReorder: true });

  return NextResponse.json({ ok: true });
}
