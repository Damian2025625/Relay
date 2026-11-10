import prisma from "@/lib/prisma";

export const ACTIONS = {
  VIEW: "view",
  CREATE_TASK: "create_task",
  EDIT_TASK: "edit_task",
  DELETE_TASK: "delete_task",
  MOVE_TASK: "move_task",
  CREATE_COLUMN: "create_column",
  RENAME_COLUMN: "rename_column",
  DELETE_EMPTY_COLUMN: "delete_empty_column",
  DELETE_COLUMN_WITH_TASKS: "delete_column_with_tasks",
  CREATE_PROJECT: "create_project",
  UPDATE_PROJECT: "update_project",
  DELETE_PROJECT: "delete_project",
  INVITE_MEMBERS: "invite_members",
  MANAGE_ROLES: "manage_roles",
  MANAGE_LABELS: "manage_labels",
  MANAGE_FORMS: "manage_forms",
  DELETE_WORKSPACE: "delete_workspace",
};

const MATRIX = {
  owner: Object.values(ACTIONS),
  admin: Object.values(ACTIONS).filter((a) => a !== ACTIONS.DELETE_WORKSPACE),
  editor: [
    ACTIONS.VIEW,
    ACTIONS.CREATE_TASK,
    ACTIONS.EDIT_TASK,
    ACTIONS.DELETE_TASK,
    ACTIONS.MOVE_TASK,
    ACTIONS.CREATE_COLUMN,
    ACTIONS.RENAME_COLUMN,
    ACTIONS.DELETE_EMPTY_COLUMN,
    ACTIONS.INVITE_MEMBERS,
  ],
  viewer: [ACTIONS.VIEW],
};

export function can(role, action) {
  return (MATRIX[role] || []).includes(action);
}

export function normalizeRole(role) {
  if (role === "member" || role === "owner") return role === "owner" ? "owner" : "editor";
  if (role === "admin" || role === "editor" || role === "viewer") return role;
  return "editor";
}

export async function getAccess(workspaceId, userId) {
  if (!workspaceId || !userId) return null;
  const ws = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    select: {
      id: true,
      userId: true,
      members: {
        where: { userId, status: "active" },
        select: { role: true },
      },
    },
  });
  if (!ws) return null;
  if (ws.userId === userId) return { role: "owner", workspaceId: ws.id };
  if (ws.members.length > 0) {
    return { role: normalizeRole(ws.members[0].role), workspaceId: ws.id };
  }
  return null;
}

export function canModifyTask(role, task, userId) {
  if (role === "owner" || role === "admin") return true;
  if (role === "editor") {
    return task.assigneeId === userId || task.createdById === userId;
  }
  return false;
}
