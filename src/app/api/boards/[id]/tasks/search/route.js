import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getAccess } from "@/lib/permissions";

export async function GET(request, { params }) {
  const session = await getSession(request);
  if (!session) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });

  const { id } = await params;
  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") || "").trim();
  if (!q) return NextResponse.json([]);

  const board = await prisma.board.findUnique({ where: { id }, select: { workspaceId: true } });
  if (!board) return NextResponse.json({ error: "Board not found." }, { status: 404 });
  const access = await getAccess(board.workspaceId, session.userId);
  if (!access) return NextResponse.json({ error: "Unauthorized." }, { status: 403 });

  const tasks = await prisma.task.findMany({
    where: {
      boardId: id,
      OR: [
        { title: { contains: q, mode: "insensitive" } },
        { description: { contains: q, mode: "insensitive" } },
      ],
    },
    select: {
      id: true,
      title: true,
      columnId: true,
      column: { select: { id: true, name: true, color: true } },
    },
    orderBy: { updatedAt: "desc" },
    take: 10,
  });

  return NextResponse.json(tasks);
}
