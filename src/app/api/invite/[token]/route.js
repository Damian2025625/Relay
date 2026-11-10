import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { notifyWorkspace } from "@/lib/pusher";

export async function GET(request, { params }) {
  const { token } = await params;

  const member = await prisma.member.findUnique({
    where: { token },
    include: {
      workspace: { select: { id: true, name: true } },
    },
  });

  if (!member) {
    return NextResponse.json({ error: "Invalid invite link." }, { status: 404 });
  }

  // Check if a user with this email now exists (even if member.userId is null)
  const user = await prisma.user.findUnique({
    where: { email: member.email },
    select: { id: true, email: true },
  });

  const session = await getSession(request);

  // If user exists and member.userId is null, update it
  if (user && !member.userId) {
    await prisma.member.update({
      where: { id: member.id },
      data: { userId: user.id },
    });
  }

  return NextResponse.json({
    workspaceName: member.workspace.name,
    workspaceId: member.workspace.id,
    email: member.email,
    status: member.status,
    hasAccount: !!user,
    loggedIn: !!session,
    currentUserId: session?.userId || null,
    userEmail: session ? (await prisma.user.findUnique({ where: { id: session.userId }, select: { email: true } }))?.email : null,
  });
}

export async function POST(request, { params }) {
  const { token } = await params;
  const session = await getSession(request);

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const member = await prisma.member.findUnique({
    where: { token },
    include: { workspace: { select: { id: true, name: true } } },
  });

  if (!member) {
    return NextResponse.json({ error: "Invalid invite link." }, { status: 404 });
  }

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { email: true },
  });

  if (user.email.toLowerCase() !== member.email.toLowerCase()) {
    return NextResponse.json(
      { error: "This invite was sent to a different email address." },
      { status: 403 }
    );
  }

  await prisma.member.update({
    where: { id: member.id },
    data: { status: "active", userId: session.userId },
  });

  notifyWorkspace(member.workspace.id, session.userId);

  return NextResponse.json({
    success: true,
    workspaceId: member.workspace.id,
    workspaceName: member.workspace.name,
  });
}
