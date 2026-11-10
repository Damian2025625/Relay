import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { authorizeTaskEdit } from "@/lib/task-auth";
import { generateTaskBreakdown } from "@/lib/ai";
import { logActivity, ACTIVITY_TYPES } from "@/lib/activity";
import { notifyBoard } from "@/lib/pusher";

export async function POST(request) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { taskId, title, description, apply = false } = await request.json();

    let taskTitle = title;
    let taskDescription = description;
    let boardName = "Relay Board";
    let columns = [];
    let existingTask = null;

    if (taskId) {
      const auth = await authorizeTaskEdit(session, taskId);
      if (auth.error) {
        return NextResponse.json({ error: auth.error.message }, { status: auth.error.status });
      }

      existingTask = await prisma.task.findUnique({
        where: { id: taskId },
        include: {
          board: {
            select: {
              id: true,
              name: true,
              columns: { select: { id: true, name: true, type: true } },
            },
          },
          subtasks: { select: { id: true } },
        },
      });

      if (!existingTask) {
        return NextResponse.json({ error: "Task not found." }, { status: 404 });
      }

      taskTitle = taskTitle || existingTask.title;
      taskDescription = taskDescription !== undefined ? taskDescription : existingTask.description;
      boardName = existingTask.board?.name;
      columns = existingTask.board?.columns || [];
    }

    if (!taskTitle?.trim()) {
      return NextResponse.json({ error: "Task title is required." }, { status: 400 });
    }

    // Call AI engine
    const breakdown = await generateTaskBreakdown({
      title: taskTitle.trim(),
      description: taskDescription,
      boardName,
      columns,
    });

    if (!breakdown) {
      return NextResponse.json({ error: "Failed to generate task breakdown." }, { status: 502 });
    }

    // If apply is true and taskId exists, apply directly to task
    if (apply && taskId && existingTask) {
      const updateData = {};
      if (breakdown.enhancedDescription) {
        updateData.description = breakdown.enhancedDescription;
      }
      if (breakdown.priority && (!existingTask.priority || existingTask.priority === "none")) {
        updateData.priority = breakdown.priority;
      }
      if (typeof breakdown.estimate === "number" && !existingTask.estimate) {
        updateData.estimate = breakdown.estimate;
      }

      const updatedTask = await prisma.task.update({
        where: { id: taskId },
        data: updateData,
      });

      // Create generated subtasks
      const createdSubtasks = [];
      if (Array.isArray(breakdown.subtasks) && breakdown.subtasks.length > 0) {
        const startPosition = existingTask.subtasks?.length || 0;
        for (let i = 0; i < breakdown.subtasks.length; i++) {
          const st = await prisma.subtask.create({
            data: {
              title: String(breakdown.subtasks[i]).trim(),
              taskId,
              position: startPosition + i,
              done: false,
            },
          });
          createdSubtasks.push(st);
        }
      }

      await logActivity({
        taskId,
        actorId: session.userId,
        type: ACTIVITY_TYPES.TASK_UPDATED,
        data: { aiEnhanced: true, subtasksCount: createdSubtasks.length },
      });

      notifyBoard(existingTask.boardId, session.userId, {
        task: updatedTask,
        createdSubtasks,
      });

      return NextResponse.json({
        success: true,
        breakdown,
        applied: true,
        task: updatedTask,
        createdSubtasks,
      });
    }

    return NextResponse.json({
      success: true,
      breakdown,
      applied: false,
    });
  } catch (err) {
    console.error("POST /api/ai/task-breakdown error:", err);
    return NextResponse.json(
      { error: "Failed to generate task breakdown." },
      { status: 500 }
    );
  }
}

