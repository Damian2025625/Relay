import prisma from "@/lib/prisma";
import { withBoardSyncLock } from "@/lib/github-sync";

export { withBoardSyncLock };

/**
 * Resolve the target board for a workspace's dedicated Linear Inbox column.
 * Falls back to the workspace's earliest created board if preferredBoardId is unset or invalid.
 */
export async function resolveLinearTargetBoard(workspaceId, preferredBoardId = null) {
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
 * Find or create the dedicated "Linear" Inbox column on the target board.
 */
export async function ensureLinearInboxColumn(workspaceId, boardId) {
  const existingSync = await prisma.linearSync.findFirst({
    where: { workspaceId, column: { boardId } },
    include: { column: true },
  });

  if (existingSync?.column) {
    return { column: existingSync.column, created: false };
  }

  const existingLinearCol = await prisma.column.findFirst({
    where: { boardId, name: "Linear" },
  });

  if (existingLinearCol) {
    await prisma.linearSync.upsert({
      where: { columnId: existingLinearCol.id },
      update: { workspaceId, lastSyncedAt: new Date() },
      create: { columnId: existingLinearCol.id, workspaceId, lastSyncedAt: new Date() },
    });
    return { column: existingLinearCol, created: false };
  }

  const minCol = await prisma.column.findFirst({
    where: { boardId },
    orderBy: { position: "asc" },
    select: { position: true },
  });
  const position = Math.min(0, (minCol?.position ?? 1) - 1);

  const column = await prisma.column.create({
    data: {
      name: "Linear",
      color: "#5E6AD2",
      type: null,
      position,
      boardId,
      linearSync: {
        create: {
          workspaceId,
          lastSyncedAt: new Date(),
        },
      },
    },
  });

  return { column, created: true };
}
