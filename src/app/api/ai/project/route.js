import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getAccess, can, ACTIONS } from "@/lib/permissions";
import { generateProjectPlan } from "@/lib/ai";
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

export async function POST(request) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { prompt, workspaceId, create = false } = await request.json();

    if (!prompt?.trim()) {
      return NextResponse.json({ error: "Prompt is required." }, { status: 400 });
    }
    if (!workspaceId) {
      return NextResponse.json({ error: "workspaceId is required." }, { status: 400 });
    }

    if (!(await canAccessWorkspace(workspaceId, session.userId))) {
      return NextResponse.json({ error: "Unauthorized access to workspace." }, { status: 403 });
    }

    const access = await getAccess(workspaceId, session.userId);
    if (!can(access.role, ACTIONS.CREATE_PROJECT)) {
      return NextResponse.json({ error: "You don't have permission to create projects." }, { status: 403 });
    }

    const workspace = await prisma.workspace.findUnique({
      where: { id: workspaceId },
      select: { name: true },
    });

    // 1. Generate project plan using AI engine (OpenRouter with automatic failover)
    const plan = await generateProjectPlan({
      prompt: prompt.trim(),
      workspaceName: workspace?.name,
    });

    if (!plan || !plan.name) {
      return NextResponse.json({ error: "AI failed to generate a valid project plan. Please try again." }, { status: 502 });
    }

    // If create flag is false, just return the generated plan for preview
    if (!create) {
      return NextResponse.json({ success: true, plan });
    }

    // 2. If create is true, commit the generated board, columns, tasks, and subtasks to DB
    const FALLBACK_COLORS = ["#2563EB", "#16A34A", "#D97706", "#DC2626", "#7C3AED", "#0891B2", "#DB2777", "#65A30D"];
    const columnsData = (plan.columns && plan.columns.length > 0
      ? plan.columns
      : [
          { name: "To Do", type: "todo" },
          { name: "In Progress", type: "in_progress" },
          { name: "Done", type: "done" },
        ]
    ).map((col, idx) => ({
      name: col.name.trim(),
      color: FALLBACK_COLORS[idx % FALLBACK_COLORS.length],
      type: col.type || detectColumnType(col.name),
      position: idx,
    }));

    const board = await prisma.board.create({
      data: {
        name: plan.name.trim(),
        description: plan.description?.trim() || null,
        emoji: plan.emoji || "🚀",
        workspaceId,
        columns: { create: columnsData },
      },
      include: {
        columns: true,
      },
    });

    await seedBoardLabels(board.id);

    // Create tasks if generated
    if (Array.isArray(plan.tasks) && plan.tasks.length > 0) {
      const defaultColumn = board.columns[0];

      for (let i = 0; i < plan.tasks.length; i++) {
        const t = plan.tasks[i];
        // Match column name or default to first column
        const targetCol =
          board.columns.find((c) => c.name.toLowerCase() === (t.columnName || "").toLowerCase()) ||
          defaultColumn;

        const createdTask = await prisma.task.create({
          data: {
            title: t.title.trim(),
            description: t.description || null,
            position: i,
            priority: ["urgent", "high", "medium", "low", "none"].includes(t.priority)
              ? t.priority
              : "none",
            estimate: typeof t.estimate === "number" ? t.estimate : null,
            columnId: targetCol.id,
            boardId: board.id,
            createdById: session.userId,
            subtasks: Array.isArray(t.subtasks) && t.subtasks.length > 0
              ? {
                  create: t.subtasks.map((stTitle, stIdx) => ({
                    title: String(stTitle).trim(),
                    position: stIdx,
                    done: false,
                  })),
                }
              : undefined,
          },
        });
      }
    }

    notifyWorkspace(workspaceId, session.userId);

    return NextResponse.json({
      success: true,
      board: {
        id: board.id,
        name: board.name,
        emoji: board.emoji,
      },
      tasksCount: plan.tasks?.length || 0,
    });
  } catch (err) {
    console.error("POST /api/ai/project error:", err);
    return NextResponse.json(
      { error: "Failed to generate project with AI." },
      { status: 500 }
    );
  }
}

