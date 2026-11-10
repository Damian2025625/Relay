import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getAccess, can, ACTIONS } from "@/lib/permissions";
import { notifyBoard } from "@/lib/pusher";
import { detectColumnType } from "@/lib/column-types";

export async function GET(request, { params }) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const board = await prisma.board.findUnique({
    where: { id },
    select: { workspaceId: true },
  });
  if (!board) return NextResponse.json({ error: "Not found." }, { status: 404 });

  const access = await getAccess(board.workspaceId, session.userId);
  if (!access || !can(access.role, ACTIONS.VIEW)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 403 });
  }

  const columns = await prisma.column.findMany({
    where: { boardId: id },
    orderBy: { position: "asc" },
    select: { id: true, name: true, color: true, position: true },
  });

  return NextResponse.json({ columns });
}

export async function POST(request, { params }) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const body = await request.json();
  const { name, color, wipLimit } = body;

  if (!name?.trim()) {
    return NextResponse.json({ error: "Column name is required." }, { status: 400 });
  }

  if (wipLimit !== undefined && wipLimit !== null) {
    const n = Number(wipLimit);
    if (!Number.isInteger(n) || n < 1 || n > 999) {
      return NextResponse.json({ error: "WIP limit must be between 1 and 999." }, { status: 400 });
    }
  }

  const board = await prisma.board.findUnique({
    where: { id },
    select: { workspaceId: true },
  });
  if (!board) return NextResponse.json({ error: "Not found." }, { status: 404 });

  const access = await getAccess(board.workspaceId, session.userId);
  if (!access) return NextResponse.json({ error: "Unauthorized." }, { status: 404 });
  if (!can(access.role, ACTIONS.CREATE_COLUMN)) {
    return NextResponse.json({ error: "You don't have permission to create columns." }, { status: 403 });
  }

  const last = await prisma.column.findFirst({
    where: { boardId: id },
    orderBy: { position: "desc" },
    select: { position: true },
  });

  const column = await prisma.column.create({
    data: {
      name: name.trim(),
      color: color || "#6B7280",
      type: detectColumnType(name),
      position: (last?.position ?? -1) + 1,
      ...(wipLimit !== undefined && wipLimit !== null && { wipLimit: Number(wipLimit) }),
      boardId: id,
    },
  });

  notifyBoard(id, session.userId);

  return NextResponse.json({ success: true, column });
}
