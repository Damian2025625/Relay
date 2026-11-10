import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getAccess, can, ACTIONS } from "@/lib/permissions";
import { notifyWorkspace } from "@/lib/pusher";
import { notify, NOTIFICATION_TYPES } from "@/lib/notify";

const ASSIGNABLE_ROLES = ["admin", "editor", "viewer"];

async function authorizeMember(session, memberId) {
  const member = await prisma.member.findUnique({
    where: { id: memberId },
    select: { id: true, email: true, role: true, status: true, workspaceId: true },
  });
  if (!member) return { error: { status: 404, message: "Not found." } };

  const access = await getAccess(member.workspaceId, session.userId);
  if (!access) return { error: { status: 404, message: "Not found." } };
  if (!can(access.role, ACTIONS.MANAGE_ROLES)) {
    return { error: { status: 403, message: "You don't have permission to manage members." } };
  }

  return { member, access };
}

export async function PATCH(request, { params }) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const { role } = await request.json();

  const result = await authorizeMember(session, id);
  if (result.error) {
    return NextResponse.json({ error: result.error.message }, { status: result.error.status });
  }

  if (!ASSIGNABLE_ROLES.includes(role)) {
    return NextResponse.json({ error: "Invalid role." }, { status: 400 });
  }

  // Admins can manage editor/viewer only; owners can also grant/revoke admin
  if (result.access.role === "admin" && (role === "admin" || result.member.role === "admin")) {
    return NextResponse.json(
      { error: "Only the workspace owner can change admin roles." },
      { status: 403 }
    );
  }

  const updated = await prisma.member.update({
    where: { id },
    data: { role },
    select: { id: true, email: true, role: true, status: true, userId: true },
  });

  notifyWorkspace(result.member.workspaceId, session.userId);

  if (updated.userId && updated.role !== result.member.role) {
    notify(updated.userId, {
      type: NOTIFICATION_TYPES.ROLE_CHANGED,
      actorId: session.userId,
      data: { role: updated.role, previousRole: result.member.role },
    });
  }

  return NextResponse.json({ success: true, member: updated });
}

export async function DELETE(request, { params }) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  const result = await authorizeMember(session, id);
  if (result.error) {
    return NextResponse.json({ error: result.error.message }, { status: result.error.status });
  }

  if (result.access.role === "admin" && result.member.role === "admin") {
    return NextResponse.json(
      { error: "Only the workspace owner can remove admins." },
      { status: 403 }
    );
  }

  if (result.member.userId === session.userId) {
    return NextResponse.json(
      { error: "You can't remove yourself from the workspace." },
      { status: 400 }
    );
  }

  await prisma.member.delete({ where: { id } });

  notifyWorkspace(result.member.workspaceId, session.userId);

  return NextResponse.json({ success: true });
}
