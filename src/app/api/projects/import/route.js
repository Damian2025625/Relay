import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getAccess, can, ACTIONS } from "@/lib/permissions";
import { seedBoardLabels } from "@/lib/labels";
import { notifyWorkspace } from "@/lib/pusher";
import { detectColumnType } from "@/lib/column-types";
import { logActivity, ACTIVITY_TYPES } from "@/lib/activity";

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
    const { workspaceId, boardName, parsedBoard } = await request.json();

    if (!workspaceId) {
      return NextResponse.json({ error: "workspaceId is required." }, { status: 400 });
    }

    if (!parsedBoard || !Array.isArray(parsedBoard.tasks)) {
      return NextResponse.json({ error: "Invalid import data." }, { status: 400 });
    }

    if (!(await canAccessWorkspace(workspaceId, session.userId))) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 403 });
    }

    const access = await getAccess(workspaceId, session.userId);
    if (!can(access.role, ACTIONS.CREATE_PROJECT)) {
      return NextResponse.json({ error: "You don't have permission to create projects." }, { status: 403 });
    }

    const name = (boardName || parsedBoard.boardName || "Imported Project").trim();
    const description = (parsedBoard.boardDescription || "").trim() || null;

    // Prepare columns
    const rawCols = Array.isArray(parsedBoard.columns) && parsedBoard.columns.length > 0
      ? parsedBoard.columns
      : [{ name: "To Do", color: "#6B7280" }, { name: "In Progress", color: "#2563EB" }, { name: "Done", color: "#16A34A" }];

    const FALLBACK_COLORS = ["#6B7280", "#2563EB", "#16A34A", "#D97706", "#7C3AED", "#0891B2", "#DC2626", "#DB2777"];

    const colsData = rawCols.map((c, i) => ({
      name: c.name.trim(),
      color: c.color || FALLBACK_COLORS[i % FALLBACK_COLORS.length],
      type: c.type || detectColumnType(c.name),
      position: i,
    }));

    // Perform the entire import in a database transaction
    const result = await prisma.$transaction(async (tx) => {
      // 1. Create Board & Columns
      const board = await tx.board.create({
        data: {
          name,
          description,
          workspaceId,
          columns: {
            create: colsData,
          },
        },
        include: {
          columns: true,
        },
      });

      // Map column name to column ID
      const columnMap = new Map();
      board.columns.forEach((col) => {
        columnMap.set(col.name.toLowerCase().trim(), col.id);
      });
      const firstColumnId = board.columns[0]?.id;

      // 2. Create Labels
      const labelMap = new Map(); // name -> id
      const labelsToCreate = (parsedBoard.labels || []).filter((l) => l && l.name?.trim());
      for (let li = 0; li < labelsToCreate.length; li++) {
        const l = labelsToCreate[li];
        const lName = l.name.trim();
        const createdLabel = await tx.label.create({
          data: {
            name: lName,
            color: l.color || "#2563EB",
            boardId: board.id,
            position: li,
          },
        });
        labelMap.set(lName.toLowerCase(), createdLabel.id);
      }

      // Also ensure standard default labels exist if no labels in import
      if (labelsToCreate.length === 0) {
        const defaults = [
          { name: "Bug", color: "#EF4444" },
          { name: "Feature", color: "#3B82F6" },
          { name: "Enhancement", color: "#10B981" },
          { name: "Documentation", color: "#8B5CF6" },
        ];
        for (let di = 0; di < defaults.length; di++) {
          const dl = defaults[di];
          const created = await tx.label.create({
            data: { ...dl, boardId: board.id, position: di },
          });
          labelMap.set(dl.name.toLowerCase(), created.id);
        }
      }

      // 3. Create Tasks & Subtasks
      const tasks = parsedBoard.tasks || [];
      const colCounters = new Map();

      for (const t of tasks) {
        const targetColName = (t.columnName || "").toLowerCase().trim();
        const columnId = columnMap.get(targetColName) || firstColumnId;
        const currentPos = colCounters.get(columnId) ?? 0;
        colCounters.set(columnId, currentPos + 1);

        const createdTask = await tx.task.create({
          data: {
            title: t.title || "Untitled Task",
            description: t.description || null,
            dueDate: t.dueDate ? new Date(t.dueDate) : null,
            startDate: t.startDate ? new Date(t.startDate) : null,
            priority: t.priority || "none",
            estimate: t.estimate != null ? Number(t.estimate) : null,
            position: currentPos,
            columnId,
            boardId: board.id,
            createdById: session.userId,
          },
        });

        // Create subtasks if any
        if (Array.isArray(t.subtasks) && t.subtasks.length > 0) {
          await tx.subtask.createMany({
            data: t.subtasks.map((st, idx) => ({
              title: st.title || "Checklist item",
              done: !!st.done,
              position: idx,
              taskId: createdTask.id,
            })),
          });
        }

        // Attach labels if any
        if (Array.isArray(t.labels) && t.labels.length > 0) {
          const taskLabelIds = t.labels
            .map((name) => labelMap.get(String(name).toLowerCase().trim()))
            .filter(Boolean);

          if (taskLabelIds.length > 0) {
            await tx.taskLabel.createMany({
              data: taskLabelIds.map((lid) => ({
                taskId: createdTask.id,
                labelId: lid,
              })),
            });
          }
        }
      }

      return {
        board: { id: board.id, name: board.name },
        taskCount: tasks.length,
        columnCount: board.columns.length,
      };
    });

    notifyWorkspace(workspaceId, session.userId);

    return NextResponse.json({
      success: true,
      board: result.board,
      taskCount: result.taskCount,
      columnCount: result.columnCount,
    });
  } catch (err) {
    console.error("POST /api/projects/import error:", err);
    return NextResponse.json({ error: "Failed to import project." }, { status: 500 });
  }
}

