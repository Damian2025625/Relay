import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { authorizeTask } from "@/lib/task-auth";
import { notifyBoard } from "@/lib/pusher";
import { logActivity, ACTIVITY_TYPES } from "@/lib/activity";
import { syncTaskDueDate } from "@/lib/calendar-sync";
import { calendarFetch, getAccessToken } from "@/lib/google-calendar";
import { normalizePriority } from "@/lib/priority";
import { notify, NOTIFICATION_TYPES, autoUnblockDependents } from "@/lib/notify";
import { normalizeRepeat, isValidRepeat, spawnRecurringTask } from "@/lib/recurrence";
import { parseFigmaUrl, fetchFigmaPreview } from "@/lib/figma";
import { closeIssueOrPr, reopenIssueOrPr, updateIssueBody } from "@/lib/github";
import { updateLinearIssueState, updateLinearIssueDescription } from "@/lib/linear";

const taskInclude = {
  assignee: { select: { id: true, name: true, email: true, avatar: true } },
  sprint: { select: { id: true, name: true, status: true } },
  createdBy: { select: { id: true, name: true, email: true, avatar: true } },
  approvalRequestedBy: { select: { id: true, name: true, email: true, avatar: true } },
  approvalApprover: { select: { id: true, name: true, email: true, avatar: true } },
  labels: { include: { label: { select: { id: true, name: true, color: true } } } },
  subtasks: { orderBy: { position: "asc" } },
  column: { select: { id: true, name: true, color: true, position: true } },
  comments: {
    orderBy: { createdAt: "asc" },
    include: {
      author: { select: { id: true, name: true, email: true, avatar: true } },
      reactions: { select: { id: true, emoji: true, userId: true } },
    },
  },
  activity: {
    orderBy: { createdAt: "desc" },
    take: 50,
    include: { actor: { select: { id: true, name: true, email: true, avatar: true } } },
  },
  attachments: {
    orderBy: { createdAt: "asc" },
    include: { uploader: { select: { id: true, name: true, email: true, avatar: true } } },
  },
};

function flattenTask(task) {
  return {
    ...task,
    labels: (task.labels || []).map((tl) => tl.label).filter(Boolean),
  };
}

export async function GET(request, { params }) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const result = await authorizeTask(session, id, "view");
  if (result.error) {
    return NextResponse.json({ error: result.error.message }, { status: result.error.status });
  }

  const task = await prisma.task.findUnique({
    where: { id },
    include: taskInclude,
  });
  if (!task) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  return NextResponse.json({ task: flattenTask(task) });
}

export async function PATCH(request, { params }) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const body = await request.json();
  const { title, description, dueDate, startDate, priority, estimate, assigneeId, columnId, position, labelIds, repeat, repeatEndsAt, figmaUrl, sprintId } = body;
  if (repeat !== undefined && !isValidRepeat(repeat)) {
    return NextResponse.json({ error: "Invalid repeat value." }, { status: 400 });
  }
  const isMoveOnly = (columnId !== undefined || position !== undefined) &&
    title === undefined && description === undefined && dueDate === undefined &&
    startDate === undefined && priority === undefined && estimate === undefined &&
    assigneeId === undefined && labelIds === undefined && repeat === undefined && repeatEndsAt === undefined &&
    figmaUrl === undefined;

  const result = await authorizeTask(session, id, isMoveOnly ? "move" : "edit");
  if (result.error) {
    return NextResponse.json({ error: result.error.message }, { status: result.error.status });
  }

  // Figma link: validate, resolve canonical URL + public preview (og:title/og:image)
  let figmaFields;
  if (figmaUrl !== undefined) {
    if (!figmaUrl) {
      figmaFields = { figmaUrl: null, figmaTitle: null, figmaImage: null };
    } else {
      const parsedFigma = parseFigmaUrl(figmaUrl);
      if (!parsedFigma) {
        return NextResponse.json({ error: "That doesn't look like a Figma link." }, { status: 400 });
      }
      const preview = await fetchFigmaPreview(parsedFigma);
      figmaFields = {
        figmaUrl: parsedFigma.canonical,
        figmaTitle: preview.title || null,
        figmaImage: preview.image || null,
      };
      if (wasPrevDone && result.task.linearId && result.task.board?.workspaceId) {
        try {
          const lConn = await prisma.linearConnection.findUnique({
            where: { workspaceId: result.task.board.workspaceId },
          });
          if (lConn?.token) {
            await updateLinearIssueState(lConn.token, result.task.linearId, "unstarted");
            await prisma.task.update({
              where: { id },
              data: { linearState: "Todo" },
            });
            updated.linearState = "Todo";
          }
        } catch (err) {
          console.error("Failed to reopen Linear issue:", err?.message || err);
        }
      }
    }
  }

  // Moving to another column requires the target column to belong to the same board
  if (columnId && columnId !== result.task.columnId) {
    const column = await prisma.column.findUnique({ where: { id: columnId } });
    if (!column || column.boardId !== result.task.boardId) {
      return NextResponse.json({ error: "Invalid column." }, { status: 400 });
    }
    if (column.type === "done" && result.task.approvalStatus === "pending") {
      return NextResponse.json(
        { error: "This task is waiting for approval and cannot be moved to Done yet." },
        { status: 400 }
      );
    }
    if (column.wipLimit !== null) {
      const count = await prisma.task.count({ where: { columnId } });
      if (count >= column.wipLimit) {
        return NextResponse.json(
          { error: `"${column.name}" has reached its WIP limit of ${column.wipLimit}.` },
          { status: 400 }
        );
      }
      if (wasPrevDone && result.task.linearId && result.task.board?.workspaceId) {
        try {
          const lConn = await prisma.linearConnection.findUnique({
            where: { workspaceId: result.task.board.workspaceId },
          });
          if (lConn?.token) {
            await updateLinearIssueState(lConn.token, result.task.linearId, "unstarted");
            await prisma.task.update({
              where: { id },
              data: { linearState: "Todo" },
            });
            updated.linearState = "Todo";
          }
        } catch (err) {
          console.error("Failed to reopen Linear issue:", err?.message || err);
        }
      }
    }
  }

  const updateData = {
    ...(title !== undefined && { title: title.trim() }),
    ...(description !== undefined && { description: description?.trim() || null }),
    ...(dueDate !== undefined && { dueDate: dueDate ? new Date(dueDate) : null }),
    ...(startDate !== undefined && { startDate: startDate ? new Date(startDate) : null }),
    ...(priority !== undefined && { priority: normalizePriority(priority) }),
    ...(estimate !== undefined && { estimate: estimate === null || estimate === "" ? null : Number(estimate) }),
    ...(assigneeId !== undefined && { assigneeId: assigneeId || null }),
    ...(sprintId !== undefined && { sprintId: sprintId || null }),
    ...(repeat !== undefined && { repeat: normalizeRepeat(repeat) }),
    ...(repeatEndsAt !== undefined && { repeatEndsAt: repeatEndsAt ? new Date(repeatEndsAt) : null }),
    ...(columnId !== undefined && { columnId }),
    ...(figmaUrl !== undefined && figmaFields),
  };

  // Build a diff for activity logging
  const prev = await prisma.task.findUnique({
    where: { id },
    select: {
      title: true, description: true, dueDate: true, startDate: true,
      priority: true, estimate: true, assigneeId: true, columnId: true,
      repeat: true, repeatEndsAt: true, figmaUrl: true,
    },
  });

  const boardInclude = {
    assignee: { select: { id: true, name: true, email: true, avatar: true } },
    sprint: { select: { id: true, name: true, status: true } },
    labels: { include: { label: { select: { id: true, name: true, color: true } } } },
    subtasks: { orderBy: { position: "asc" } },
    column: { select: { id: true, name: true, color: true, position: true } },
  };

  let updated;
  if (labelIds !== undefined) {
    const ids = Array.isArray(labelIds) ? [...new Set(labelIds)] : [];
    if (ids.length > 0) {
      const count = await prisma.label.count({
        where: { id: { in: ids }, boardId: result.task.boardId },
      });
      if (count !== ids.length) {
        return NextResponse.json({ error: "Invalid label." }, { status: 400 });
      }
    }
    const results = await prisma.$transaction([
      prisma.taskLabel.deleteMany({ where: { taskId: id } }),
      ...(ids.length > 0
        ? [
          prisma.taskLabel.createMany({
            data: ids.map((labelId) => ({ taskId: id, labelId })),
          }),
        ]
        : []),
      prisma.task.update({
        where: { id },
        data: updateData,
        include: boardInclude,
      }),
    ]);
    updated = results[results.length - 1];
    await logActivity({
      taskId: id,
      actorId: session.userId,
      type: ACTIVITY_TYPES.LABELS,
      data: { labelIds: ids },
    });
  } else {
    updated = await prisma.task.update({
      where: { id },
      data: updateData,
      include: boardInclude,
    });
  }

  // Log field changes
  if (prev) {
    const changes = {};
    const cmp = (a, b) => (a instanceof Date ? a.getTime() : a) === (b instanceof Date ? b.getTime() : b);
    if (title !== undefined && title.trim() !== prev.title) changes.title = { from: prev.title, to: title.trim() };
    if (description !== undefined && (description?.trim() || null) !== prev.description) {
      changes.description = { from: prev.description, to: description?.trim() || null };
    }
    if (dueDate !== undefined && !cmp(dueDate ? new Date(dueDate) : null, prev.dueDate)) {
      changes.dueDate = { from: prev.dueDate, to: dueDate || null };
    }
    if (startDate !== undefined && !cmp(startDate ? new Date(startDate) : null, prev.startDate)) {
      changes.startDate = { from: prev.startDate, to: startDate || null };
    }
    if (priority !== undefined && normalizePriority(priority) !== prev.priority) {
      changes.priority = { from: prev.priority, to: normalizePriority(priority) };
    }
    if (estimate !== undefined && (estimate === null || estimate === "" ? null : Number(estimate)) !== prev.estimate) {
      changes.estimate = { from: prev.estimate, to: estimate === null || estimate === "" ? null : Number(estimate) };
    }
    if (assigneeId !== undefined && (assigneeId || null) !== prev.assigneeId) {
      changes.assigneeId = { from: prev.assigneeId, to: assigneeId || null };
    }
    if (columnId !== undefined && columnId !== prev.columnId) {
      changes.columnId = { from: prev.columnId, to: columnId };
    }
    if (repeat !== undefined && normalizeRepeat(repeat) !== prev.repeat) {
      changes.repeat = { from: prev.repeat, to: normalizeRepeat(repeat) };
    }
    if (repeatEndsAt !== undefined) {
      const nextEnds = repeatEndsAt ? new Date(repeatEndsAt) : null;
      if (!cmp(nextEnds, prev.repeatEndsAt)) {
        changes.repeatEndsAt = { from: prev.repeatEndsAt, to: nextEnds };
      }
    }
    if (Object.keys(changes).length > 0) {
      await logActivity({
        taskId: id,
        actorId: session.userId,
        type: ACTIVITY_TYPES.UPDATED,
        data: { changes },
      });
      if (changes.assigneeId && changes.assigneeId.to) {
        notify(changes.assigneeId.to, {
          type: NOTIFICATION_TYPES.ASSIGNED,
          taskId: id,
          actorId: session.userId,
          data: { title: prev.title },
        });
      }

      /* Push a due date change or title/start/column change out to Google Calendar */
      if (
        changes.dueDate ||
        (updated.dueDate &&
          (changes.title || changes.startDate || changes.columnId || changes.estimate))
      ) {
        syncTaskDueDate(result.task.boardId, id).catch(() => {});
      }

      /* Push description/checkbox edits out to GitHub or Linear */
      if (changes.description && result.task.githubNumber && result.task.board?.workspaceId) {
        prisma.GitHubConnection.findUnique({
          where: { workspaceId: result.task.board.workspaceId },
        }).then(async (conn) => {
          if (conn?.token) {
            await updateIssueBody(
              conn.token,
              conn.repoOwner,
              conn.repoName,
              result.task.githubNumber,
              changes.description.to
            );
          }
        }).catch(() => {});
      }
      if (changes.description && result.task.linearId && result.task.board?.workspaceId) {
        prisma.linearConnection.findUnique({
          where: { workspaceId: result.task.board.workspaceId },
        }).then(async (conn) => {
          if (conn?.token) {
            await updateLinearIssueDescription(conn.token, result.task.linearId, changes.description.to);
          }
        }).catch(() => {});
      }
      if (wasPrevDone && result.task.linearId && result.task.board?.workspaceId) {
        try {
          const lConn = await prisma.linearConnection.findUnique({
            where: { workspaceId: result.task.board.workspaceId },
          });
          if (lConn?.token) {
            await updateLinearIssueState(lConn.token, result.task.linearId, "unstarted");
            await prisma.task.update({
              where: { id },
              data: { linearState: "Todo" },
            });
            updated.linearState = "Todo";
          }
        } catch (err) {
          console.error("Failed to reopen Linear issue:", err?.message || err);
        }
      }
    }
  }

  if (figmaUrl !== undefined && prev && (figmaFields.figmaUrl ?? null) !== (prev.figmaUrl ?? null)) {
    await logActivity({
      taskId: id,
      actorId: session.userId,
      type: figmaFields.figmaUrl ? ACTIVITY_TYPES.FIGMA_LINKED : ACTIVITY_TYPES.FIGMA_REMOVED,
      data: { url: figmaFields.figmaUrl, title: figmaFields.figmaTitle },
    });
  }

  // Auto-unblock: if the task moved to a Done column, unblock dependents
  // and spawn the next occurrence for recurring tasks
  let unblocked = 0;
  let recurringTask = null;
  if (columnId && columnId !== prev?.columnId) {
    const newColumn = await prisma.column.findUnique({
      where: { id: columnId },
      select: { type: true, name: true },
    });
    const isNewDone = newColumn?.type === "done" || newColumn?.name?.toLowerCase() === "done";
    if (isNewDone) {
      const unblockResult = await autoUnblockDependents(id, session.userId);
      unblocked = unblockResult.unblocked;
      recurringTask = await spawnRecurringTask({
        sourceId: id,
        prevColumnId: prev?.columnId,
        actorId: session.userId,
      });
      if (recurringTask) {
        notifyBoard(result.task.boardId, session.userId, { task: recurringTask });
      }

      // Bidirectional GitHub sync: If task is linked to GitHub issue/PR, close it
      if (result.task.githubNumber && result.task.board?.workspaceId) {
        try {
          const conn = await prisma.GitHubConnection.findUnique({
            where: { workspaceId: result.task.board.workspaceId },
          });
          if (conn?.token) {
            await closeIssueOrPr(
              conn.token,
              conn.repoOwner,
              conn.repoName,
              result.task.githubNumber,
              result.task.githubType === "pr"
            );
            await prisma.task.update({
              where: { id },
              data: { githubState: "closed" },
            });
            updated.githubState = "closed";
          }
        } catch (err) {
          console.error("Failed to close GitHub issue/pr:", err?.message || err);
        }
      }
      // Bidirectional Linear sync: If task is linked to Linear issue, mark completed
      if (result.task.linearId && result.task.board?.workspaceId) {
        try {
          const lConn = await prisma.linearConnection.findUnique({
            where: { workspaceId: result.task.board.workspaceId },
          });
          if (lConn?.token) {
            await updateLinearIssueState(lConn.token, result.task.linearId, "completed");
            await prisma.task.update({
              where: { id },
              data: { linearState: "Done" },
            });
            updated.linearState = "Done";
          }
        } catch (err) {
          console.error("Failed to close Linear issue:", err?.message || err);
        }
      }
    } else if (prev) {
      // If moved away from Done column to an active column, reopen on GitHub
      const prevColumn = await prisma.column.findUnique({
        where: { id: prev.columnId },
        select: { type: true, name: true },
      });
      const wasPrevDone = prevColumn?.type === "done" || prevColumn?.name?.toLowerCase() === "done";
      if (wasPrevDone && result.task.githubNumber && result.task.board?.workspaceId) {
        try {
          const conn = await prisma.GitHubConnection.findUnique({
            where: { workspaceId: result.task.board.workspaceId },
          });
          if (conn?.token) {
            await reopenIssueOrPr(
              conn.token,
              conn.repoOwner,
              conn.repoName,
              result.task.githubNumber,
              result.task.githubType === "pr"
            );
            await prisma.task.update({
              where: { id },
              data: { githubState: "open" },
            });
            updated.githubState = "open";
          }
        } catch (err) {
          console.error("Failed to reopen GitHub issue/pr:", err?.message || err);
        }
      }
      if (wasPrevDone && result.task.linearId && result.task.board?.workspaceId) {
        try {
          const lConn = await prisma.linearConnection.findUnique({
            where: { workspaceId: result.task.board.workspaceId },
          });
          if (lConn?.token) {
            await updateLinearIssueState(lConn.token, result.task.linearId, "unstarted");
            await prisma.task.update({
              where: { id },
              data: { linearState: "Todo" },
            });
            updated.linearState = "Todo";
          }
        } catch (err) {
          console.error("Failed to reopen Linear issue:", err?.message || err);
        }
      }
    }
  }

  const flat = flattenTask(updated);

  // Reorder within the target column: renumber so positions stay unique 0..n-1
  if (position !== undefined) {
    const targetColumnId = columnId || result.task.columnId;
    const insertAt = await prisma.$transaction(async (tx) => {
      const siblings = await tx.task.findMany({
        where: { columnId: targetColumnId },
        orderBy: [{ position: "asc" }, { createdAt: "asc" }],
        select: { id: true, position: true },
      });
      const rest = siblings.filter((s) => s.id !== id);
      const at = Math.max(0, Math.min(position, rest.length));
      rest.splice(at, 0, { id, position: -1 });
      for (let i = 0; i < rest.length; i++) {
        const s = rest[i];
        if (s.position !== i) {
          await tx.task.update({ where: { id: s.id }, data: { position: i } });
        }
      }
      return at;
    });
    await logActivity({
      taskId: id,
      actorId: session.userId,
      type: ACTIVITY_TYPES.MOVED,
      data: { columnId: targetColumnId, position },
    });
    const fresh = await prisma.task.findUnique({
      where: { id },
      include: boardInclude,
    });
    const freshFlat = flattenTask(fresh);
    notifyBoard(result.task.boardId, session.userId, {
      task: freshFlat,
      position: insertAt,
    });
    return NextResponse.json({ success: true, task: freshFlat, unblocked, recurringTask });
  }

  notifyBoard(result.task.boardId, session.userId, { task: flat });

  return NextResponse.json({ success: true, task: flat, unblocked, recurringTask });
}

export async function DELETE(request, { params }) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  const result = await authorizeTask(session, id, "edit");
  if (result.error) {
    return NextResponse.json({ error: result.error.message }, { status: result.error.status });
  }

  // Clean up linked Google Calendar event
  try {
    const link = await prisma.calendarEventLink.findFirst({ where: { taskId: id } });
    if (link) {
      const integration = await prisma.integration.findUnique({ where: { workspaceId: link.workspaceId } });
      if (integration?.googleEnabled && integration.googleAccessToken) {
        const token = await getAccessToken(integration);
        if (token.ok) {
          calendarFetch(token.accessToken, `/calendars/${encodeURIComponent(link.calendarId || "primary")}/events/${link.eventId}`, {
            method: "DELETE",
          }).catch(() => {});
        }
      }
      if (wasPrevDone && result.task.linearId && result.task.board?.workspaceId) {
        try {
          const lConn = await prisma.linearConnection.findUnique({
            where: { workspaceId: result.task.board.workspaceId },
          });
          if (lConn?.token) {
            await updateLinearIssueState(lConn.token, result.task.linearId, "unstarted");
            await prisma.task.update({
              where: { id },
              data: { linearState: "Todo" },
            });
            updated.linearState = "Todo";
          }
        } catch (err) {
          console.error("Failed to reopen Linear issue:", err?.message || err);
        }
      }
    }
  } catch {}

  await prisma.task.delete({ where: { id } });

  notifyBoard(result.task.boardId, session.userId, { deletedTaskId: id });

  return NextResponse.json({ success: true });
}
