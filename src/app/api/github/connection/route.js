import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { testToken } from "@/lib/github";

export async function GET(request) {
  const session = await getSession(request);
  if (!session) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const workspaceId = searchParams.get("workspaceId");
  if (!workspaceId) return NextResponse.json({ error: "workspaceId required." }, { status: 400 });

  const member = await prisma.member.findFirst({
    where: { workspaceId, userId: session.userId, status: "active", role: { in: ["owner", "admin"] } },
  });
  const workspace = await prisma.workspace.findUnique({ where: { id: workspaceId } });
  if (!member && workspace?.userId !== session.userId) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  const conn = await prisma.GitHubConnection.findUnique({ where: { workspaceId } });
  if (!conn) return NextResponse.json({ connected: false });

  return NextResponse.json({
    connected: true,
    repoOwner: conn.repoOwner,
    repoName: conn.repoName,
  });
}

export async function PUT(request) {
  const session = await getSession(request);
  if (!session) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });

  const body = await request.json();
  const { workspaceId, token, repoOwner, repoName } = body;
  if (!workspaceId || !token || !repoOwner || !repoName) {
    return NextResponse.json({ error: "workspaceId, token, repoOwner, repoName required." }, { status: 400 });
  }

  const member = await prisma.member.findFirst({
    where: { workspaceId, userId: session.userId, status: "active", role: { in: ["owner", "admin"] } },
  });
  const workspace = await prisma.workspace.findUnique({ where: { id: workspaceId } });
  if (!member && workspace?.userId !== session.userId) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  const test = await testToken(token);
  if (!test.ok) return NextResponse.json({ error: "Invalid token." }, { status: 400 });

  const conn = await prisma.GitHubConnection.upsert({
    where: { workspaceId },
    update: { token, repoOwner, repoName },
    create: { workspaceId, token, repoOwner, repoName },
  });

  return NextResponse.json({ connected: true, repoOwner: conn.repoOwner, repoName: conn.repoName });
}

export async function DELETE(request) {
  const session = await getSession(request);
  if (!session) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const workspaceId = searchParams.get("workspaceId");
  if (!workspaceId) return NextResponse.json({ error: "workspaceId required." }, { status: 400 });

  const member = await prisma.member.findFirst({
    where: { workspaceId, userId: session.userId, status: "active", role: { in: ["owner", "admin"] } },
  });
  const workspace = await prisma.workspace.findUnique({ where: { id: workspaceId } });
  if (!member && workspace?.userId !== session.userId) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  await prisma.GitHubConnection.deleteMany({ where: { workspaceId } });
  return NextResponse.json({ success: true });
}
