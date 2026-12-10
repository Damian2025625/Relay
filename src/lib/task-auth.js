import prisma from "@/lib/prisma";
import { getAccess, canModifyTask, can, ACTIONS, normalizeRole } from "@/lib/permissions";

// Single-query authorize: loads the task joined with the caller's workspace
// role so hot routes pay one round trip instead of task-then-membership.
export async function authorizeTask(session, taskId, action = "edit") {
  const task = await prisma.task.findUnique({
    where: { id: taskId },
    select: {
      id: true,
      title: true,
      position: true,
      assigneeId: true,
      createdById: true,
      columnId: true,
      boardId: true,
      githubNumber: true,
      githubType: true,
      linearId: true,
      approvalStatus: true,
      approvalRequestedById: true,
      approvalApproverId: true,
      approvalApprover: { select: { id: true, name: true, email: true } },
      board: {
        select: {
          id: true,
          workspaceId: true,
          workspace: {
            select: {
              userId: true,
              members: {
                where: { userId: session.userId, status: "active" },
                select: { role: true },
              },
            },
          },
        },
      },
    },
  });
  if (!task) return { error: { status: 404, message: "Not found." } };

  const ws = task.board.workspace;
  let role = null;
  if (ws.userId === session.userId) role = "owner";
  else if (ws.members.length > 0) role = normalizeRole(ws.members[0].role);
  if (!role) return { error: { status: 404, message: "Not found." } };

  if (action === "view") return { task, role };

  if (action === "move") {
    if (!can(role, ACTIONS.MOVE_TASK)) {
      return { error: { status: 403, message: "You do not have permission to move tasks." } };
    }
    return { task, role };
  }

  if (!canModifyTask(role, task, session.userId)) {
    return {
      error: {
        status: 403,
        message: "You can only edit tasks assigned to you or created by you.",
      },
    };
  }
  return { task, role };
}

// Loads a task with its board access and checks the task-level edit rule:
// owner/admin always, editor only for tasks they are assigned or created, viewer never.
export async function authorizeTaskEdit(session, taskId) {
  return authorizeTask(session, taskId, "edit");
}
