import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getAccess, can, ACTIONS } from "@/lib/permissions";
import { slugify, uniqueSlug, normalizeQuestions } from "@/lib/forms";
import { notifyBoard } from "@/lib/pusher";

async function loadFormAccess(formId, session) {
  const form = await prisma.form.findUnique({
    where: { id: formId },
    select: {
      id: true,
      name: true,
      slug: true,
      description: true,
      active: true,
      columnId: true,
      boardId: true,
      board: { select: { id: true, name: true, workspaceId: true } },
      questions: { orderBy: { order: "asc" } },
    },
  });
  if (!form) return { error: { message: "Not found.", status: 404 } };
  const access = await getAccess(form.board.workspaceId, session.userId);
  if (!access || !can(access.role, ACTIONS.VIEW)) {
    return { error: { message: "Unauthorized.", status: 403 } };
  }
  return { form, access };
}

export async function GET(request, { params }) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { formId } = await params;
  const { form, error } = await loadFormAccess(formId, session);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }

  const columns = await prisma.column.findMany({
    where: { boardId: form.boardId },
    orderBy: { position: "asc" },
    select: { id: true, name: true, color: true, position: true },
  });

  const [labels, members, counts] = await Promise.all([
    prisma.label.findMany({
      where: { boardId: form.boardId },
      orderBy: { position: "asc" },
      select: { id: true, name: true, color: true },
    }),
    prisma.member.findMany({
      where: { workspaceId: form.board.workspaceId, status: "active" },
      select: { user: { select: { id: true, name: true, email: true, avatar: true } } },
    }),
    prisma.formSubmission.count({ where: { formId: form.id } }),
  ]);

  const owner = await prisma.workspace.findUnique({
    where: { id: form.board.workspaceId },
    select: { user: { select: { id: true, name: true, email: true, avatar: true } } },
  });

  const memberUsers = [
    owner?.user,
    ...members.map((m) => m.user),
  ].filter(Boolean);
  const seen = new Set();
  const uniqueMembers = memberUsers.filter((m) => {
    if (seen.has(m.id)) return false;
    seen.add(m.id);
    return true;
  });

  const submissions = await prisma.formSubmission.findMany({
    where: { formId: form.id },
    orderBy: { createdAt: "desc" },
    take: 20,
    select: {
      id: true,
      data: true,
      createdAt: true,
      task: { select: { id: true, title: true, column: { select: { name: true, color: true } } } },
    },
  });

  return NextResponse.json({ form, columns, labels, members: uniqueMembers, submissionCount: counts, submissions });
}

export async function PATCH(request, { params }) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { formId } = await params;
  const { form, access, error } = await loadFormAccess(formId, session);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  if (!can(access.role, ACTIONS.MANAGE_FORMS)) {
    return NextResponse.json({ error: "You don't have permission to manage forms." }, { status: 403 });
  }

  const body = await request.json();
  const { name, description, columnId, active, questions, slug } = body;

  if (name !== undefined && !name?.trim()) {
    return NextResponse.json({ error: "Form name is required." }, { status: 400 });
  }

  if (columnId) {
    const column = await prisma.column.findFirst({
      where: { id: columnId, boardId: form.boardId },
      select: { id: true },
    });
    if (!column) {
      return NextResponse.json({ error: "Target column does not belong to this board." }, { status: 400 });
    }
  }

  let newSlug;
  if (slug !== undefined && slug?.trim() && slug.trim() !== form.slug) {
    newSlug = await uniqueSlug(slugify(slug), form.id);
  }

  let normalized;
  if (questions !== undefined) {
    normalized = normalizeQuestions(questions);
    if (!normalized.some((q) => q.kind === "title")) {
      normalized.unshift({ kind: "title", label: "Title", type: "text", options: null, required: true, order: 0 });
      normalized.forEach((q, i) => (q.order = i));
    }
  }

  await prisma.$transaction(async (tx) => {
    await tx.form.update({
      where: { id: form.id },
      data: {
        ...(name !== undefined ? { name: name.trim() } : {}),
        ...(description !== undefined ? { description: description?.trim() || null } : {}),
        ...(columnId !== undefined ? { columnId: columnId || null } : {}),
        ...(active !== undefined ? { active: !!active } : {}),
        ...(newSlug ? { slug: newSlug } : {}),
      },
    });
    if (normalized) {
      await tx.formQuestion.deleteMany({ where: { formId: form.id } });
      await tx.formQuestion.createMany({
        data: normalized.map((q) => ({ ...q, formId: form.id })),
      });
    }
  });

  const updated = await prisma.form.findUnique({
    where: { id: form.id },
    include: {
      questions: { orderBy: { order: "asc" } },
      _count: { select: { submissions: true } },
    },
  });

  notifyBoard(form.boardId, session.userId, { formsChanged: true });

  return NextResponse.json({ success: true, form: updated });
}

export async function DELETE(request, { params }) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { formId } = await params;
  const { form, access, error } = await loadFormAccess(formId, session);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  if (!can(access.role, ACTIONS.MANAGE_FORMS)) {
    return NextResponse.json({ error: "You don't have permission to manage forms." }, { status: 403 });
  }

  await prisma.form.delete({ where: { id: form.id } });

  notifyBoard(form.boardId, session.userId, { formsChanged: true });

  return NextResponse.json({ success: true });
}
