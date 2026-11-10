import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getAccess, can, ACTIONS } from "@/lib/permissions";

export async function PATCH(request, { params }) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const { name } = await request.json();

  if (!name?.trim()) {
    return NextResponse.json({ error: "Workspace name is required." }, { status: 400 });
  }

  const access = await getAccess(id, session.userId);
  if (!access) return NextResponse.json({ error: "Not found." }, { status: 404 });
  if (!can(access.role, ACTIONS.UPDATE_PROJECT)) {
    return NextResponse.json({ error: "You don't have permission to rename this workspace." }, { status: 403 });
  }

  const updated = await prisma.workspace.update({
    where: { id },
    data: { name: name.trim() },
    select: { id: true, name: true },
  });

  return NextResponse.json({ success: true, workspace: updated });
}

export async function DELETE(request, { params }) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  const ws = await prisma.workspace.findUnique({
    where: { id },
    select: { userId: true, name: true },
  });
  if (!ws) return NextResponse.json({ error: "Not found." }, { status: 404 });

  // Only the owner can delete a workspace
  if (ws.userId !== session.userId) {
    return NextResponse.json({ error: "Only the workspace owner can delete it." }, { status: 403 });
  }

  // Boards, members cascade via schema
  await prisma.workspace.delete({ where: { id } });

  return NextResponse.json({ success: true });
}
