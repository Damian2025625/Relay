import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export async function GET(request) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { id: true, name: true, email: true, verified: true },
  });

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Workspaces the user owns
  const ownedWorkspaces = await prisma.workspace.findMany({
    where: { userId: user.id },
    select: {
      id: true,
      name: true,
      boards: {
        where: { archived: false },
        select: { id: true, name: true },
        orderBy: { createdAt: "desc" },
      },
    },
    orderBy: { createdAt: "asc" },
  });

  // Workspaces the user is a member of
  const memberships = await prisma.member.findMany({
    where: { userId: user.id, status: "active" },
    select: {
      role: true,
      workspace: {
        select: {
          id: true,
          name: true,
          boards: {
            where: { archived: false },
            select: { id: true, name: true },
            orderBy: { createdAt: "desc" },
          },
        },
      },
    },
  });

  const memberWorkspaces = memberships.map((m) => ({ ...m.workspace, role: m.role === "member" ? "editor" : m.role }));

  // Merge, dedupe by id
  const allWorkspaces = [...ownedWorkspaces.map((w) => ({ ...w, role: "owner" }))];
  for (const w of memberWorkspaces) {
    if (!allWorkspaces.find((x) => x.id === w.id)) {
      allWorkspaces.push(w);
    }
  }

  return NextResponse.json({ user, workspaces: allWorkspaces });
}

export async function PATCH(request) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { name } = await request.json();

  if (!name?.trim()) {
    return NextResponse.json({ error: "Name is required." }, { status: 400 });
  }
  if (name.trim().length > 80) {
    return NextResponse.json({ error: "Name must be 80 characters or fewer." }, { status: 400 });
  }

  const updated = await prisma.user.update({
    where: { id: session.userId },
    data: { name: name.trim() },
    select: { id: true, name: true, email: true, verified: true },
  });

  return NextResponse.json({ success: true, user: updated });
}
