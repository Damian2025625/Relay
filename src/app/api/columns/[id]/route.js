import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getAccess, can, ACTIONS } from "@/lib/permissions";
import { notifyBoard } from "@/lib/pusher";

async function authorizeColumn(session, columnId) {
  const column = await prisma.column.findUnique({
    where: { id: columnId },
    select: { id: true, name: true, position: true, boardId: true, board: { select: { workspaceId: true } } },
  });
  if (!column) return { error: { status: 404, message: "Not found." } };

  const access = await getAccess(column.board.workspaceId, session.userId);
  if (!access) return { error: { status: 404, message: "Not found." } };

  return { column, role: access.role };
}

export async function PATCH(request, { params }) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const body = await request.json();
  const { name, color, position, wipLimit, type } = body;

  const result = await authorizeColumn(session, id);
  if (result.error) {
    return NextResponse.json({ error: result.error.message }, { status: result.error.status });
  }

  if ((name !== undefined || color !== undefined || wipLimit !== undefined || type !== undefined) && !can(result.role, ACTIONS.RENAME_COLUMN)) {
    return NextResponse.json({ error: "You don't have permission to edit columns." }, { status: 403 });
  }

  if (name !== undefined && !name.trim()) {
    return NextResponse.json({ error: "Column name is required." }, { status: 400 });
  }

  if (wipLimit !== undefined && wipLimit !== null) {
    const n = Number(wipLimit);
    if (!Number.isInteger(n) || n < 1 || n > 999) {
      return NextResponse.json({ error: "WIP limit must be between 1 and 999." }, { status: 400 });
    }
  }

  const updated = await prisma.column.update({
    where: { id },
    data: {
      ...(name !== undefined && { name: name.trim() }),
      ...(color !== undefined && { color }),
      ...(wipLimit !== undefined && { wipLimit: wipLimit === null ? null : Number(wipLimit) }),
      ...(type !== undefined && { type }),
    },
  });

  // Reorder: move this column to the given index, renumber the rest 0..n-1
  if (position !== undefined) {
    await prisma.$transaction(async (tx) => {
      const siblings = await tx.column.findMany({
        where: { boardId: result.column.boardId },
        orderBy: [{ position: "asc" }, { createdAt: "asc" }],
        select: { id: true, position: true },
      });
      const rest = siblings.filter((s) => s.id !== id);
      const insertAt = Math.max(0, Math.min(position, rest.length));
      rest.splice(insertAt, 0, { id, position: -1 });
      for (let i = 0; i < rest.length; i++) {
        const s = rest[i];
        if (s.position !== i) {
          await tx.column.update({ where: { id: s.id }, data: { position: i } });
        }
      }
    });
    const final = await prisma.column.findUnique({ where: { id } });
    notifyBoard(result.column.boardId, session.userId);
    return NextResponse.json({ success: true, column: final });
  }

  notifyBoard(result.column.boardId, session.userId);

  return NextResponse.json({ success: true, column: updated });
}

export async function DELETE(request, { params }) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const url = new URL(request.url);
  const force = url.searchParams.get("force") === "1";

  const result = await authorizeColumn(session, id);
  if (result.error) {
    return NextResponse.json({ error: result.error.message }, { status: result.error.status });
  }

  const taskCount = await prisma.task.count({ where: { columnId: id } });

  if (taskCount > 0) {
    if (!force) {
      return NextResponse.json(
        { error: "This column still has tasks.", taskCount },
        { status: 400 }
      );
    }
    // Deleting a column with tasks requires admin+
    if (!can(result.role, ACTIONS.DELETE_COLUMN_WITH_TASKS)) {
      return NextResponse.json(
        { error: "Only owners and admins can delete columns that have tasks." },
        { status: 403 }
      );
    }
  } else if (!can(result.role, ACTIONS.DELETE_EMPTY_COLUMN)) {
    return NextResponse.json(
      { error: "You don't have permission to delete columns." },
      { status: 403 }
    );
  }

  await prisma.column.delete({ where: { id } });

  notifyBoard(result.column.boardId, session.userId);

  return NextResponse.json({ success: true });
}
