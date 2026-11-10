import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getAccess, can, ACTIONS } from "@/lib/permissions";
import { slugify, uniqueSlug, normalizeQuestions } from "@/lib/forms";
import { notifyBoard } from "@/lib/pusher";

export async function GET(request, { params }) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const board = await prisma.board.findUnique({
    where: { id },
    select: { workspaceId: true, name: true },
  });
  if (!board) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  const access = await getAccess(board.workspaceId, session.userId);
  if (!access || !can(access.role, ACTIONS.VIEW)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 403 });
  }

  const forms = await prisma.form.findMany({
    where: { boardId: id },
    orderBy: { createdAt: "desc" },
    include: {
      questions: { orderBy: { order: "asc" } },
      _count: { select: { submissions: true } },
    },
  });

  return NextResponse.json({ forms, board: { id: board.id, name: board.name } });
}

export async function POST(request, { params }) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const body = await request.json();
  const { name, description, columnId, active, questions } = body;

  if (!name?.trim()) {
    return NextResponse.json({ error: "Form name is required." }, { status: 400 });
  }

  const board = await prisma.board.findUnique({
    where: { id },
    select: { workspaceId: true },
  });
  if (!board) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  const access = await getAccess(board.workspaceId, session.userId);
  if (!access) return NextResponse.json({ error: "Unauthorized." }, { status: 403 });
  if (!can(access.role, ACTIONS.MANAGE_FORMS)) {
    return NextResponse.json({ error: "You don't have permission to manage forms." }, { status: 403 });
  }

  const normalized = normalizeQuestions(questions);
  if (!normalized.some((q) => q.kind === "title")) {
    normalized.unshift({ kind: "title", label: "Title", type: "text", options: null, required: true, order: 0 });
    normalized.forEach((q, i) => (q.order = i));
  }

  if (columnId) {
    const column = await prisma.column.findFirst({
      where: { id: columnId, boardId: id },
      select: { id: true },
    });
    if (!column) {
      return NextResponse.json({ error: "Target column does not belong to this board." }, { status: 400 });
    }
  }

  const base = slugify(body.slug?.trim() || name);
  const slug = await uniqueSlug(base);

  const form = await prisma.form.create({
    data: {
      name: name.trim(),
      slug,
      description: description?.trim() || null,
      active: active !== false,
      columnId: columnId || null,
      boardId: id,
      questions: { create: normalized },
    },
    include: {
      questions: { orderBy: { order: "asc" } },
      _count: { select: { submissions: true } },
    },
  });

  notifyBoard(id, session.userId, { formsChanged: true });

  return NextResponse.json({ success: true, form });
}
