import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getAccess, can, ACTIONS } from "@/lib/permissions";

const FIELD_TYPES = ["text", "number", "select", "date"];

export async function PUT(request, { params }) {
  const session = await getSession(request);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id: boardId, fieldId } = await params;
  const board = await prisma.board.findUnique({
    where: { id: boardId },
    select: { id: true, workspaceId: true },
  });
  if (!board) return NextResponse.json({ error: "Board not found" }, { status: 404 });

  const access = await getAccess(board.workspaceId, session.userId);
  if (!access || access.role === "viewer") {
    return NextResponse.json({ error: "You cannot edit custom fields on this board." }, { status: 403 });
  }

  const existing = await prisma.customField.findFirst({ where: { id: fieldId, boardId } });
  if (!existing) return NextResponse.json({ error: "Field not found" }, { status: 404 });

  const body = await request.json().catch(() => ({}));
  const data = {};

  if (typeof body.name === "string" && body.name.trim()) data.name = body.name.trim();
  if (FIELD_TYPES.includes(body.type)) data.type = body.type;
  if (typeof body.required === "boolean") data.required = body.required;
  if (Array.isArray(body.options)) {
    data.options = body.options.map((o) => String(o).trim()).filter(Boolean);
  }
  if (typeof body.position === "number") data.position = body.position;

  const field = await prisma.customField.update({ where: { id: fieldId }, data });
  return NextResponse.json({ field });
}

export async function DELETE(request, { params }) {
  const session = await getSession(request);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id: boardId, fieldId } = await params;
  const board = await prisma.board.findUnique({
    where: { id: boardId },
    select: { id: true, workspaceId: true },
  });
  if (!board) return NextResponse.json({ error: "Board not found" }, { status: 404 });

  const access = await getAccess(board.workspaceId, session.userId);
  if (!access || access.role === "viewer") {
    return NextResponse.json({ error: "You cannot delete custom fields on this board." }, { status: 403 });
  }

  const existing = await prisma.customField.findFirst({ where: { id: fieldId, boardId } });
  if (!existing) return NextResponse.json({ error: "Field not found" }, { status: 404 });

  // Values cascade with the field
  await prisma.customField.delete({ where: { id: fieldId } });

  return NextResponse.json({ ok: true });
}
