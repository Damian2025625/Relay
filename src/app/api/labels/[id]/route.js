import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getAccess, can, ACTIONS } from "@/lib/permissions";
import { notifyBoard } from "@/lib/pusher";

export async function PATCH(request, { params }) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const body = await request.json();
  const { name, color } = body;

  const label = await prisma.label.findUnique({
    where: { id },
    select: { id: true, boardId: true, board: { select: { workspaceId: true } } },
  });
  if (!label) return NextResponse.json({ error: "Not found." }, { status: 404 });

  const access = await getAccess(label.board.workspaceId, session.userId);
  if (!access) return NextResponse.json({ error: "Unauthorized." }, { status: 404 });
  if (!can(access.role, ACTIONS.MANAGE_LABELS)) {
    return NextResponse.json({ error: "You don't have permission to manage labels." }, { status: 403 });
  }

  const updated = await prisma.label.update({
    where: { id },
    data: {
      ...(name !== undefined && { name: name.trim() }),
      ...(color !== undefined && { color }),
    },
  });

  notifyBoard(label.boardId, session.userId);

  return NextResponse.json({ success: true, label: updated });
}

export async function DELETE(request, { params }) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  const label = await prisma.label.findUnique({
    where: { id },
    select: { id: true, boardId: true, board: { select: { workspaceId: true } } },
  });
  if (!label) return NextResponse.json({ error: "Not found." }, { status: 404 });

  const access = await getAccess(label.board.workspaceId, session.userId);
  if (!access) return NextResponse.json({ error: "Unauthorized." }, { status: 404 });
  if (!can(access.role, ACTIONS.MANAGE_LABELS)) {
    return NextResponse.json({ error: "You don't have permission to manage labels." }, { status: 403 });
  }

  await prisma.label.delete({ where: { id } });

  notifyBoard(label.boardId, session.userId);

  return NextResponse.json({ success: true });
}
