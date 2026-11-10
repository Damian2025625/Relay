import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export async function GET(request) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") || "").trim();
  const workspaceId = searchParams.get("workspaceId");

  if (!q || !workspaceId) {
    return NextResponse.json({ tasks: [], boards: [] });
  }

  // Verify access to this workspace
  const workspace = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    select: {
      userId: true,
      members: { where: { userId: session.userId, status: "active" }, select: { id: true } },
    },
  });
  if (!workspace || (workspace.userId !== session.userId && workspace.members.length === 0)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 403 });
  }

  const [boards, tasks] = await Promise.all([
    prisma.board.findMany({
      where: { workspaceId, archived: false, name: { contains: q, mode: "insensitive" } },
      select: { id: true, name: true },
      take: 6,
      orderBy: { updatedAt: "desc" },
    }),
    prisma.task.findMany({
      where: {
        board: { workspaceId, archived: false },
        title: { contains: q, mode: "insensitive" },
      },
      select: {
        id: true,
        title: true,
        boardId: true,
        board: { select: { name: true } },
        column: { select: { name: true, color: true } },
      },
      take: 10,
      orderBy: { updatedAt: "desc" },
    }),
  ]);

  return NextResponse.json({
    boards,
    tasks: tasks.map((t) => ({
      id: t.id,
      title: t.title,
      boardId: t.boardId,
      boardName: t.board.name,
      columnName: t.column.name,
      columnColor: t.column.color,
    })),
  });
}
