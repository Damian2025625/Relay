import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getAccess } from "@/lib/permissions";

export async function GET(request) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const workspaceId = searchParams.get("workspaceId");
  if (!workspaceId) {
    return NextResponse.json({ error: "workspaceId required." }, { status: 400 });
  }

  const access = await getAccess(workspaceId, session.userId);
  if (!access) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 403 });
  }

  const workspace = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    select: {
      user: { select: { id: true, name: true, email: true, avatar: true } },
    },
  });
  if (!workspace) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  const members = await prisma.member.findMany({
    where: { workspaceId },
    select: {
      id: true,
      email: true,
      role: true,
      status: true,
      createdAt: true,
      user: { select: { id: true, name: true, email: true, avatar: true } },
    },
    orderBy: { createdAt: "asc" },
  });

  return NextResponse.json({
    owner: workspace.user,
    members,
    myRole: access.role,
  });
}
