import prisma from "@/lib/prisma";

const activeSyncs = new Map();

/**
 * Serialize sync runs per boardId so concurrent focus/interval/webhook calls
 * cannot race and create duplicate GitHub issue cards.
 */
export async function withBoardSyncLock(boardId, fn) {
  const prev = activeSyncs.get(boardId) || Promise.resolve();
  let release;
  const next = new Promise((resolve) => {
    release = resolve;
  });
  activeSyncs.set(boardId, next);
  try {
    await prev;
    return await fn();
  } finally {
    release();
    if (activeSyncs.get(boardId) === next) {
      activeSyncs.delete(boardId);
    }
  }
}

/**
 * Resolve the target board for a workspace's dedicated GitHub Inbox column.
 * Falls back to the workspace's earliest created board if preferredBoardId is unset or invalid.
 */
export async function resolveGithubTargetBoard(workspaceId, preferredBoardId = null) {
  if (preferredBoardId) {
    const board = await prisma.board.findFirst({
      where: { id: preferredBoardId, workspaceId },
      select: { id: true },
    });
    if (board) return board.id;
  }

  const firstBoard = await prisma.board.findFirst({
    where: { workspaceId },
    orderBy: { createdAt: "asc" },
    select: { id: true },
  });
  return firstBoard?.id || null;
}

/**
 * Find or create the dedicated "GitHub" Inbox column on the target board.
 * If an older GithubSync was attached to a regular column (e.g. "To Do"),
 * detach it so GitHub issues always go into their own dedicated "GitHub" column.
 */
export async function ensureGithubInboxColumn(workspaceId, boardId) {
  const existingSync = await prisma.githubSync.findFirst({
    where: { workspaceId, column: { boardId } },
    include: { column: true },
  });

  let migratedFromColumnId = null;
  if (existingSync?.column) {
    if (existingSync.column.name === "GitHub") {
      return { column: existingSync.column, created: false, migratedFromColumnId: null };
    }
    // Detach legacy per-column sync (e.g. from "To Do")
    migratedFromColumnId = existingSync.column.id;
    await prisma.githubSync.delete({ where: { id: existingSync.id } });
  }

  // Check if a "GitHub" column already exists on this board
  const existingGithubCol = await prisma.column.findFirst({
    where: { boardId, name: "GitHub" },
  });

  if (existingGithubCol) {
    await prisma.githubSync.upsert({
      where: { columnId: existingGithubCol.id },
      update: { workspaceId, lastSyncedAt: new Date() },
      create: { columnId: existingGithubCol.id, workspaceId, lastSyncedAt: new Date() },
    });
    return { column: existingGithubCol, created: false, migratedFromColumnId };
  }

  // Put the dedicated GitHub Inbox column at the far left (min position - 1)
  const minCol = await prisma.column.findFirst({
    where: { boardId },
    orderBy: { position: "asc" },
    select: { position: true },
  });
  const position = Math.min(0, (minCol?.position ?? 1) - 1);

  const column = await prisma.column.create({
    data: {
      name: "GitHub",
      color: "#24292f",
      type: null,
      position,
      boardId,
      githubSync: {
        create: {
          workspaceId,
          lastSyncedAt: new Date(),
        },
      },
    },
  });

  return { column, created: true, migratedFromColumnId };
}
