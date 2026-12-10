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
    select: { id: true, name: true, email: true, avatar: true, verified: true },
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

  const body = await request.json().catch(() => ({}));
  const data = {};

  if (typeof body.name === "string") {
    const trimmed = body.name.trim();
    if (!trimmed) {
      return NextResponse.json({ error: "Name cannot be empty." }, { status: 400 });
    }
    if (trimmed.length > 80) {
      return NextResponse.json({ error: "Name must be 80 characters or fewer." }, { status: 400 });
    }
    data.name = trimmed;
  }

  if (typeof body.avatar === "string" || body.avatar === null) {
    // Allows setting avatar color, image data URL, or photo path
    data.avatar = body.avatar ? body.avatar.slice(0, 500000) : null;
  }

  if (Object.keys(data).length === 0) {
    return NextResponse.json({ error: "No fields provided to update." }, { status: 400 });
  }

  const updated = await prisma.user.update({
    where: { id: session.userId },
    data,
    select: { id: true, name: true, email: true, avatar: true, verified: true },
  });

  return NextResponse.json({ success: true, user: updated });
}
