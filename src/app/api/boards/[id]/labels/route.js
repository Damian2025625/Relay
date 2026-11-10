import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getAccess, can, ACTIONS } from "@/lib/permissions";
import { notifyBoard } from "@/lib/pusher";

export async function POST(request, { params }) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const body = await request.json();
  const { name, color } = body;

  if (!name?.trim()) {
    return NextResponse.json({ error: "Label name is required." }, { status: 400 });
  }

  const board = await prisma.board.findUnique({
    where: { id },
    select: { workspaceId: true },
  });
  if (!board) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  const access = await getAccess(board.workspaceId, session.userId);
  if (!access) return NextResponse.json({ error: "Unauthorized." }, { status: 404 });
  if (!can(access.role, ACTIONS.MANAGE_LABELS)) {
    return NextResponse.json({ error: "You don't have permission to manage labels." }, { status: 403 });
  }

  const last = await prisma.label.findFirst({
    where: { boardId: id },
    orderBy: { position: "desc" },
    select: { position: true },
  });

  const label = await prisma.label.create({
    data: {
      name: name.trim(),
      color: color || "#6B7280",
      position: (last?.position ?? -1) + 1,
      boardId: id,
    },
  });

  notifyBoard(id, session.userId);

  return NextResponse.json({ success: true, label });
}
