import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { seedBoardLabels } from "@/lib/labels";
import { resolveGithubTargetBoard } from "@/lib/github-sync";
import { resolveLinearTargetBoard } from "@/lib/linear-sync";

export async function GET(request, { params }) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  const board = await prisma.board.findUnique({
    where: { id },
    relationLoadStrategy: "join",
    include: {
      workspace: {
        select: {
          userId: true,
          user: { select: { id: true, name: true, email: true, avatar: true } },
          members: {
            where: { status: "active" },
            select: {
              role: true,
              user: { select: { id: true, name: true, email: true, avatar: true } },
            },
          },
        },
      },
      columns: {
        orderBy: { position: "asc" },
        include: {
          githubSync: { select: { id: true, lastSyncedAt: true } },
          linearSync: { select: { id: true, lastSyncedAt: true } },
          tasks: {
            orderBy: { position: "asc" },
            include: {
              assignee: { select: { id: true, name: true, email: true, avatar: true } },
              sprint: { select: { id: true, name: true, status: true } },
              subtasks: { orderBy: { position: "asc" } },
              labels: { include: { label: { select: { id: true, name: true, color: true } } } },
              blockedBy: {
                select: {
                  dependsOn: {
                    select: { id: true, title: true, columnId: true, column: { select: { id: true, name: true, color: true } } },
                  },
                },
              },
              followers: { select: { userId: true } },
              _count: { select: { comments: true, attachments: true } },
            },
          },
        },
      },
      labels: { orderBy: { position: "asc" } },
      sprints: { orderBy: { createdAt: "desc" } },
    },
  });

  if (!board) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  const isOwner = board.workspace.userId === session.userId;
  const isMember = board.workspace.members.some((m) => m.user?.id === session.userId);

  if (!isOwner && !isMember) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 403 });
  }

  const members = [
    { ...board.workspace.user, role: "owner" },
    ...board.workspace.members.map((m) => ({ ...m.user, role: m.role })),
  ].filter(Boolean);

  // Dedupe by id
  const seen = new Set();
  const uniqueMembers = members.filter((m) => {
    if (seen.has(m.id)) return false;
    seen.add(m.id);
    return true;
  });

  const { workspace, ...boardData } = board;

  const [ghConn, linConn] = await Promise.all([
    prisma.GitHubConnection.findUnique({
      where: { workspaceId: board.workspaceId },
      select: { boardId: true, repoOwner: true, repoName: true },
    }),
    prisma.linearConnection.findUnique({
      where: { workspaceId: board.workspaceId },
      select: { boardId: true, teamId: true },
    }),
  ]);
  const ghTargetBoardId = ghConn
    ? await resolveGithubTargetBoard(board.workspaceId, ghConn.boardId)
    : null;
  const linTargetBoardId = linConn
    ? await resolveLinearTargetBoard(board.workspaceId, linConn.boardId)
    : null;
  boardData.githubTarget = Boolean(ghConn && ghConn.repoName && ghTargetBoardId === id);
  boardData.linearTarget = Boolean(linConn && linConn.teamId && linTargetBoardId === id);

  // Backfill default labels for boards created before labels existed
  if (boardData.labels.length === 0) {
    await seedBoardLabels(id);
    boardData.labels = await prisma.label.findMany({
      where: { boardId: id },
      orderBy: { position: "asc" },
    });
  }

  // Flatten task labels to [{id, name, color}] for the client
  boardData.columns = boardData.columns.map((col) => ({
    ...col,
    tasks: col.tasks.map((t) => ({
      ...t,
      labels: (t.labels || []).map((tl) => tl.label).filter(Boolean),
      blockedBy: (t.blockedBy || []).map((d) => d.dependsOn).filter(Boolean),
      isFollowing: (t.followers || []).some((f) => f.userId === session.userId),
      followerCount: (t.followers || []).length,
      followers: undefined,
    })),
  }));

  return NextResponse.json({ board: boardData, members: uniqueMembers });
}
