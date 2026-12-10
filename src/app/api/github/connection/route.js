import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { resolveGithubTargetBoard } from "@/lib/github-sync";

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
    prisma.GitHubConnection.findUnique({ where: { workspaceId } }),
    prisma.board.findMany({
      where: { workspaceId },
      orderBy: { createdAt: "asc" },
      select: { id: true, name: true },
    }),
  ]);

  if (!conn) return NextResponse.json({ connected: false, boards });

  const effectiveBoardId = await resolveGithubTargetBoard(workspaceId, conn.boardId);

  return NextResponse.json({
    connected: true,
    repoOwner: conn.repoOwner,
    repoName: conn.repoName,
    boardId: effectiveBoardId,
    boards,
  });
}

export async function PUT(request) {
  const session = await getSession(request);
  if (!session) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });

  const body = await request.json();
  const { workspaceId, repoOwner, repoName, boardId } = body;
  if (!workspaceId || !repoOwner || !repoName) {
    return NextResponse.json({ error: "workspaceId, repoOwner, and repoName are required." }, { status: 400 });
  }

  if (!(await authorizeAdmin(workspaceId, session.userId))) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  const existing = await prisma.GitHubConnection.findUnique({ where: { workspaceId } });
  if (!existing) {
    return NextResponse.json({ error: "Connect with GitHub first." }, { status: 400 });
  }

  const targetBoardId = await resolveGithubTargetBoard(workspaceId, boardId ?? existing.boardId);

  const conn = await prisma.GitHubConnection.update({
    where: { workspaceId },
    data: {
      repoOwner,
      repoName,
      boardId: targetBoardId,
    },
  });

  // If the target board changed, remove old GithubSync markers on other boards
  // (existing tasks remain untouched on their boards).
  if (targetBoardId) {
    await prisma.githubSync.deleteMany({
      where: {
        workspaceId,
        column: { boardId: { not: targetBoardId } },
      },
    });
  }

  return NextResponse.json({
    connected: true,
    repoOwner: conn.repoOwner,
    repoName: conn.repoName,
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
    prisma.githubSync.deleteMany({ where: { workspaceId } }),
    prisma.GitHubConnection.deleteMany({ where: { workspaceId } }),
  ]);

  return NextResponse.json({ success: true });
}
