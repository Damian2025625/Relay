import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getAccess, can, ACTIONS } from "@/lib/permissions";
import { seedBoardLabels } from "@/lib/labels";
import { notifyWorkspace } from "@/lib/pusher";
import { detectColumnType } from "@/lib/column-types";

async function canAccessWorkspace(workspaceId, userId) {
  const workspace = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    select: {
      userId: true,
      members: { where: { userId, status: "active" }, select: { id: true } },
    },
  });
  if (!workspace) return false;
  return workspace.userId === userId || workspace.members.length > 0;
}

export async function GET(request) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const workspaceId = searchParams.get("workspaceId");
  const showArchived = searchParams.get("archived") === "1";

  if (!workspaceId) {
    return NextResponse.json({ error: "workspaceId required." }, { status: 400 });
  }

  if (!(await canAccessWorkspace(workspaceId, session.userId))) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 403 });
  }

  const boards = await prisma.board.findMany({
    where: { workspaceId, archived: showArchived },
    select: {
      id: true,
      name: true,
      emoji: true,
      description: true,
      createdAt: true,
      updatedAt: true,
      _count: { select: { tasks: true } },
      workspace: {
        select: {
          members: {
            where: { status: "active" },
            select: {
              user: { select: { id: true, name: true, email: true } },
            },
          },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  // Flatten members and add owner
  const workspace = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    select: {
      user: { select: { id: true, name: true, email: true } },
    },
  });

  const result = boards.map((b) => {
    const members = b.workspace.members
      .map((m) => m.user)
      .filter(Boolean);
    const { workspace: _, ...rest } = b;
    return { ...rest, members, owner: workspace?.user || null };
  });

  return NextResponse.json({ boards: result });
}

export async function POST(request) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { name, workspaceId, columns } = await request.json();
    if (!name?.trim()) {
      return NextResponse.json({ error: "Project name is required." }, { status: 400 });
    }
    if (!workspaceId) {
      return NextResponse.json({ error: "workspaceId required." }, { status: 400 });
    }

    if (!(await canAccessWorkspace(workspaceId, session.userId))) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 403 });
    }

    const access = await getAccess(workspaceId, session.userId);
    if (!can(access.role, ACTIONS.CREATE_PROJECT)) {
      return NextResponse.json({ error: "You don't have permission to create projects." }, { status: 403 });
    }

    const DEFAULT_COLUMNS = [
      { name: "To Do", color: "#6B7280", type: "todo" },
      { name: "In Progress", color: "#2563EB", type: "in_progress" },
      { name: "Done", color: "#16A34A", type: "done" },
      { name: "Backlog", color: "#D97706", type: null },
    ];

    const FALLBACK_COLORS = ["#2563EB", "#16A34A", "#D97706", "#DC2626", "#7C3AED", "#0891B2", "#DB2777", "#65A30D"];

    let cols;
    if (Array.isArray(columns) && columns.length > 0) {
      cols = columns
        .filter((c) => c?.name?.trim())
        .map((c, i) => ({
          name: c.name.trim(),
          color: c.color || FALLBACK_COLORS[i % FALLBACK_COLORS.length],
          type: detectColumnType(c.name),
          position: i,
        }));
    } else {
      cols = DEFAULT_COLUMNS.map((c, i) => ({ ...c, position: i }));
    }

    const board = await prisma.board.create({
      data: {
        name: name.trim(),
        workspaceId,
        columns: { create: cols },
      },
      select: { id: true, name: true },
    });

    await seedBoardLabels(board.id);
    notifyWorkspace(workspaceId, session.userId);

    return NextResponse.json({ success: true, board });
  } catch (err) {
    console.error("POST /api/projects error:", err);
    return NextResponse.json({ error: "Internal server error." }, { status: 500 });
  }
}
