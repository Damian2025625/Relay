import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getAccess, can, ACTIONS } from "@/lib/permissions";
import { notifyBoard, notifyWorkspace } from "@/lib/pusher";

async function requireBoardAccess(boardId, userId, action) {
  const board = await prisma.board.findUnique({
    where: { id: boardId },
    select: { workspaceId: true },
  });
  if (!board) return { error: { status: 404, message: "Not found." } };
  const access = await getAccess(board.workspaceId, userId);
  if (!access) return { error: { status: 404, message: "Not found." } };
  if (!can(access.role, action)) {
    return { error: { status: 403, message: "You don't have permission to do this." } };
  }
  return { board };
}

export async function PATCH(request, { params }) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const { name, archived, description, emoji } = await request.json();

  const result = await requireBoardAccess(id, session.userId, ACTIONS.UPDATE_PROJECT);
  if (result.error) {
    return NextResponse.json({ error: result.error.message }, { status: result.error.status });
  }

  const updated = await prisma.board.update({
    where: { id },
    data: {
      ...(name !== undefined && { name: name.trim() }),
      ...(archived !== undefined && { archived }),
      ...(description !== undefined && { description: description?.trim() || null }),
      ...(emoji !== undefined && { emoji: emoji?.trim() || null }),
    },
    select: { id: true, name: true, archived: true, description: true, emoji: true },
  });

  notifyWorkspace(result.board.workspaceId, session.userId);
  notifyBoard(id, session.userId);

  return NextResponse.json({ success: true, board: updated });
}

export async function DELETE(request, { params }) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  const result = await requireBoardAccess(id, session.userId, ACTIONS.DELETE_PROJECT);
  if (result.error) {
    return NextResponse.json({ error: result.error.message }, { status: result.error.status });
  }

  await prisma.board.delete({ where: { id } });

  notifyWorkspace(result.board.workspaceId, session.userId);
  notifyBoard(id, session.userId);

  return NextResponse.json({ success: true });
}
