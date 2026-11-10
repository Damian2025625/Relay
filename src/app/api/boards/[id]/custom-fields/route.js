import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getAccess, can, ACTIONS } from "@/lib/permissions";

const FIELD_TYPES = ["text", "number", "select", "date"];

export async function GET(request, { params }) {
  const session = await getSession(request);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id: boardId } = await params;
  const board = await prisma.board.findUnique({
    where: { id: boardId },
    select: { id: true, workspaceId: true },
  });
  if (!board) return NextResponse.json({ error: "Board not found" }, { status: 404 });

  const access = await getAccess(board.workspaceId, session.userId);
  if (!access || !can(access.role, ACTIONS.VIEW)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const fields = await prisma.customField.findMany({
    where: { boardId },
    orderBy: { position: "asc" },
    include: { _count: { select: { values: true } } },
  });

  return NextResponse.json({ fields, canEdit: access.role !== "viewer" });
}

export async function POST(request, { params }) {
  const session = await getSession(request);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id: boardId } = await params;
  const board = await prisma.board.findUnique({
    where: { id: boardId },
    select: { id: true, workspaceId: true },
  });
  if (!board) return NextResponse.json({ error: "Board not found" }, { status: 404 });

  const access = await getAccess(board.workspaceId, session.userId);
  if (!access || access.role === "viewer") {
    return NextResponse.json({ error: "You cannot add custom fields to this board." }, { status: 403 });
  }

  const body = await request.json().catch(() => ({}));
  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (!name) return NextResponse.json({ error: "Field name is required" }, { status: 400 });

  const type = FIELD_TYPES.includes(body.type) ? body.type : "text";
  const options = type === "select"
    ? (Array.isArray(body.options) ? body.options : []).map((o) => String(o).trim()).filter(Boolean)
    : null;

  if (type === "select" && (!options || options.length === 0)) {
    return NextResponse.json({ error: "A select field needs at least one option." }, { status: 400 });
  }

  const last = await prisma.customField.findFirst({
    where: { boardId },
    orderBy: { position: "desc" },
    select: { position: true },
  });

  const field = await prisma.customField.create({
    data: {
      boardId,
      name,
      type,
      options,
      required: !!body.required,
      position: (last?.position ?? -1) + 1,
    },
  });

  return NextResponse.json({ field }, { status: 201 });
}
