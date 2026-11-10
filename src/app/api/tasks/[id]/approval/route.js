import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { authorizeTask } from "@/lib/task-auth";
import { can, ACTIONS, canModifyTask } from "@/lib/permissions";
import { notifyBoard } from "@/lib/pusher";
import { logActivity, ACTIVITY_TYPES } from "@/lib/activity";
import { notify, NOTIFICATION_TYPES } from "@/lib/notify";

const taskBoardInclude = {
  assignee: { select: { id: true, name: true, email: true, avatar: true } },
  approvalRequestedBy: { select: { id: true, name: true, email: true, avatar: true } },
  approvalApprover: { select: { id: true, name: true, email: true, avatar: true } },
  subtasks: { orderBy: { position: "asc" } },
  labels: { include: { label: { select: { id: true, name: true, color: true } } } },
  column: { select: { id: true, name: true, color: true, position: true } },
  blockedBy: {
    select: {
      dependsOn: {
        select: { id: true, title: true, columnId: true, column: { select: { id: true, name: true, color: true } } },
      },
    },
  },
  followers: { select: { userId: true } },
  _count: { select: { comments: true, attachments: true } },
};

async function flattenAndBroadcast(taskId, boardId, sessionUserId) {
  const fresh = await prisma.task.findUnique({ where: { id: taskId }, include: taskBoardInclude });
  if (!fresh) return null;
  const flat = {
    ...fresh,
    labels: (fresh.labels || []).map((tl) => tl.label).filter(Boolean),
    blockedBy: (fresh.blockedBy || []).map((d) => d.dependsOn).filter(Boolean),
    isFollowing: (fresh.followers || []).some((f) => f.userId === sessionUserId),
    followerCount: (fresh.followers || []).length,
    followers: undefined,
  };
  notifyBoard(boardId, sessionUserId, { task: flat });
  return flat;
}

export async function POST(request, { params }) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const body = await request.json();
  const { action, approverId } = body || {};

  const result = await authorizeTask(session, id, "view");
  if (result.error) {
    return NextResponse.json({ error: result.error.message }, { status: result.error.status });
  }
  const { task, role } = result;
  const ws = task.board.workspace;
  const isOwnerOrAdmin = role === "owner" || role === "admin";

  if (action === "request") {
    if (!can(role, ACTIONS.EDIT_TASK) || !canModifyTask(role, task, session.userId)) {
      return NextResponse.json({ error: "No permission to request approval on this task." }, { status: 403 });
    }
    if (!approverId) {
      return NextResponse.json({ error: "Choose an approver." }, { status: 400 });
    }
    if (approverId === session.userId) {
      return NextResponse.json({ error: "You cannot approve your own request." }, { status: 400 });
    }
    if (task.approvalStatus === "pending") {
      return NextResponse.json({ error: "Approval is already being requested." }, { status: 400 });
    }
    const isWorkspaceOwner = ws.userId === approverId;
    if (!isWorkspaceOwner) {
      const approver = await prisma.member.findFirst({
        where: { workspaceId: task.board.workspaceId, userId: approverId, status: "active" },
        select: { userId: true },
      });
      if (!approver) {
        return NextResponse.json({ error: "Approver must be a member of this workspace." }, { status: 400 });
      }
    }

    const updated = await prisma.task.update({
      where: { id },
      data: {
        approvalStatus: "pending",
        approvalRequestedById: session.userId,
        approvalApproverId: approverId,
        approvalRequestedAt: new Date(),
        approvalDecidedAt: null,
      },
    });

    await logActivity({
      taskId: id,
      actorId: session.userId,
      type: ACTIVITY_TYPES.APPROVAL_REQUESTED,
      data: { approverId },
    });
    notify(approverId, {
      type: NOTIFICATION_TYPES.APPROVAL_REQUESTED,
      taskId: id,
      actorId: session.userId,
      data: { title: task.title },
    });
    const flat = await flattenAndBroadcast(id, task.boardId, session.userId);
    return NextResponse.json({ success: true, task: flat });
  }

  if (action === "approve" || action === "reject") {
    if (task.approvalStatus !== "pending") {
      return NextResponse.json({ error: "This task has no pending approval request." }, { status: 400 });
    }
    const isDesignated = task.approvalApproverId === session.userId;
    if (!isDesignated && !isOwnerOrAdmin) {
      return NextResponse.json({ error: "Only the designated approver or a workspace admin can decide." }, { status: 403 });
    }

    const outcome = action === "approve" ? "approved" : "changes_requested";
    await prisma.task.update({
      where: { id },
      data: {
        approvalStatus: outcome,
        approvalDecidedAt: new Date(),
      },
    });

    await logActivity({
      taskId: id,
      actorId: session.userId,
      type: action === "approve" ? ACTIVITY_TYPES.APPROVAL_APPROVED : ACTIVITY_TYPES.APPROVAL_CHANGES,
      data: { outcome },
    });
    if (task.approvalRequestedById) {
      notify(task.approvalRequestedById, {
        type: NOTIFICATION_TYPES.APPROVAL_DECIDED,
        taskId: id,
        actorId: session.userId,
        data: { title: task.title, outcome },
      });
    }
    const flat = await flattenAndBroadcast(id, task.boardId, session.userId);
    return NextResponse.json({ success: true, task: flat });
  }

  if (action === "cancel") {
    if (task.approvalStatus !== "pending") {
      return NextResponse.json({ error: "This task has no pending approval request." }, { status: 400 });
    }
    const isRequester = task.approvalRequestedById === session.userId;
    if (!isRequester && !isOwnerOrAdmin) {
      return NextResponse.json({ error: "Only the requester or a workspace admin can cancel." }, { status: 403 });
    }
    await prisma.task.update({
      where: { id },
      data: {
        approvalStatus: "none",
        approvalRequestedById: null,
        approvalApproverId: null,
        approvalRequestedAt: null,
        approvalDecidedAt: null,
      },
    });
    await logActivity({
      taskId: id,
      actorId: session.userId,
      type: ACTIVITY_TYPES.APPROVAL_CANCELLED,
      data: {},
    });
    const flat = await flattenAndBroadcast(id, task.boardId, session.userId);
    return NextResponse.json({ success: true, task: flat });
  }

  return NextResponse.json({ error: "Unknown action." }, { status: 400 });
}
