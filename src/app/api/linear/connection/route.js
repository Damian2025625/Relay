import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { resolveLinearTargetBoard } from "@/lib/linear-sync";

async function authorizeAdmin(workspaceId, userId) {
  const member = await prisma.member.findFirst({
    where: { workspaceId, userId, status: "active", role: { in: ["owner", "admin"] } },
  });
  const workspace = await prisma.workspace.findUnique({ where: { id: workspaceId } });
  return Boolean(member || workspace?.userId === userId);
}

export async function GET(request) {
  const session = await getSession(request);
  if (!session) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const workspaceId = searchParams.get("workspaceId");
  if (!workspaceId) return NextResponse.json({ error: "workspaceId required." }, { status: 400 });

  if (!(await authorizeAdmin(workspaceId, session.userId))) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  const [conn, boards] = await Promise.all([
    prisma.linearConnection.findUnique({ where: { workspaceId } }),
    prisma.board.findMany({
      where: { workspaceId },
      orderBy: { createdAt: "asc" },
      select: { id: true, name: true },
    }),
  ]);

  if (!conn) return NextResponse.json({ connected: false, boards });

  const effectiveBoardId = await resolveLinearTargetBoard(workspaceId, conn.boardId);

  return NextResponse.json({
    connected: true,
    teamId: conn.teamId,
    teamName: conn.teamName,
    boardId: effectiveBoardId,
    boards,
  });
}

export async function PUT(request) {
  const session = await getSession(request);
  if (!session) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });

  const body = await request.json();
  const { workspaceId, teamId, teamName, boardId } = body;
  if (!workspaceId || !teamId) {
    return NextResponse.json({ error: "workspaceId and teamId are required." }, { status: 400 });
  }

  if (!(await authorizeAdmin(workspaceId, session.userId))) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  const existing = await prisma.linearConnection.findUnique({ where: { workspaceId } });
  if (!existing) {
    return NextResponse.json({ error: "Connect with Linear first." }, { status: 400 });
  }

  const targetBoardId = await resolveLinearTargetBoard(workspaceId, boardId ?? existing.boardId);

  const conn = await prisma.linearConnection.update({
    where: { workspaceId },
    data: {
      teamId,
      teamName: teamName || existing.teamName || "Linear Team",
      boardId: targetBoardId,
    },
  });

  if (targetBoardId) {
    await prisma.linearSync.deleteMany({
      where: {
        workspaceId,
        column: { boardId: { not: targetBoardId } },
      },
    });
  }

  return NextResponse.json({
    connected: true,
    teamId: conn.teamId,
    teamName: conn.teamName,
    boardId: conn.boardId,
  });
}

export async function DELETE(request) {
  const session = await getSession(request);
  if (!session) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const workspaceId = searchParams.get("workspaceId");
  if (!workspaceId) return NextResponse.json({ error: "workspaceId required." }, { status: 400 });

  if (!(await authorizeAdmin(workspaceId, session.userId))) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  await prisma.$transaction([
    prisma.linearSync.deleteMany({ where: { workspaceId } }),
    prisma.linearConnection.deleteMany({ where: { workspaceId } }),
  ]);

  return NextResponse.json({ success: true });
}
