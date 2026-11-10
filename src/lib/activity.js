import prisma from "@/lib/prisma";

export const ACTIVITY_TYPES = {
  CREATED: "created",
  UPDATED: "updated",
  MOVED: "moved",
  COMPLETED: "completed",
  REOPENED: "reopened",
  LABELS: "labels_changed",
  SUBTASK_ADDED: "subtask_added",
  SUBTASK_TOGGLED: "subtask_toggled",
  SUBTASK_REMOVED: "subtask_removed",
  COMMENT_ADDED: "comment_added",
  ATTACHMENT_ADDED: "attachment_added",
  ATTACHMENT_REMOVED: "attachment_removed",
  FIGMA_LINKED: "figma_linked",
  FIGMA_REMOVED: "figma_removed",
  DUPLICATED: "duplicated",
  MOVED_BOARD: "moved_board",
  RECURRING_SPAWNED: "recurring_spawned",
  APPROVAL_REQUESTED: "approval_requested",
  APPROVAL_APPROVED: "approval_approved",
  APPROVAL_CHANGES: "approval_changes_requested",
  APPROVAL_CANCELLED: "approval_cancelled",
};

// Fire-and-forget friendly activity logger. Pass a tx client inside
// transactions, or omit it to use the shared prisma client.
export async function logActivity({ taskId, actorId, type, data, tx }) {
  const client = tx || prisma;
  try {
    return await client.activity.create({
      data: {
        taskId,
        actorId,
        type,
        ...(data !== undefined ? { data } : {}),
      },
      select: {
        id: true,
        type: true,
        data: true,
        createdAt: true,
        actor: { select: { id: true, name: true, email: true, avatar: true } },
      },
    });
  } catch {
    return null;
  }
}
