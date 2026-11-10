import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { verifyCron } from "@/lib/cron-auth";
import { sendEmail } from "@/lib/mail";
import { escapeHtml } from "@/lib/mail/escape";
import {
  emailShell,
  greeting,
  paragraph,
  button,
  taskCard,
  signoff,
} from "@/lib/mail/layout";
import { detectProvider, sendWebhook } from "@/lib/webhooks";
import pusher from "@/lib/pusher";
import { detectColumnType } from "@/lib/column-types";

const DAY_MS = 24 * 60 * 60 * 1000;
const DONE_NAMES = ["done", "complete", "completed", "shipped", "closed", "finished"];

function isColumnDone(column) {
  if (!column) return false;
  if (column.type === "done") return true;
  const name = (column.name || "").trim().toLowerCase();
  if (DONE_NAMES.includes(name)) return true;
  return detectColumnType(name) === "done";
}

function getDueStatus(diffDays) {
  if (diffDays === 0) {
    return {
      label: "Due today",
      color: "#d97706",
      bg: "#fef3c7",
      border: "#fde68a",
      emoji: "🟠",
      text: "is due today",
      category: "today",
    };
  }
  if (diffDays === 1) {
    return {
      label: "Due tomorrow",
      color: "#b45309",
      bg: "#fef3c7",
      border: "#fde68a",
      emoji: "🟡",
      text: "is due tomorrow",
      category: "tomorrow",
    };
  }
  if (diffDays > 1) {
    return {
      label: `Due in ${diffDays} days`,
      color: "#2563eb",
      bg: "#eff6ff",
      border: "#bfdbfe",
      emoji: "🔵",
      text: `is due in ${diffDays} days`,
      category: "upcoming",
    };
  }
  if (diffDays === -1) {
    return {
      label: "1 day overdue",
      color: "#dc2626",
      bg: "#fee2e2",
      border: "#fecaca",
      emoji: "🔴",
      text: "is 1 day overdue",
      category: "overdue",
    };
  }
  return {
    label: `${Math.abs(diffDays)} days overdue`,
    color: "#dc2626",
    bg: "#fee2e2",
    border: "#fecaca",
    emoji: "🔴",
    text: `is ${Math.abs(diffDays)} days overdue`,
    category: "overdue",
  };
}

function buildEmailHtml(tasks, recipientName, appUrl) {
  const taskCards = tasks
    .map((item) => {
      const task = item.task;
      const status = item.status;
      const taskUrl = `${appUrl}/dashboard/boards/${task.boardId}?task=${task.id}`;
      const boardLabel = task.board
        ? `${task.board.emoji ? `${task.board.emoji} ` : ""}${task.board.name}`
        : "";
      const dueFormatted = new Date(task.dueDate).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
      });

      const rows = [];
      if (boardLabel) rows.push(escapeHtml(boardLabel));
      rows.push(`<strong style="color:#0A0A0A;">Due:</strong> ${escapeHtml(dueFormatted)}`);

      return taskCard({
        title: task.title,
        href: taskUrl,
        badge: { text: `${status.emoji} ${status.label}`, style: `color:${status.color}; background-color:${status.bg}; border:1px solid ${status.border};` },
        rows,
      });
    })
    .join("");

  const inner = `
    ${greeting(`Hi ${recipientName || "there"},`)}

    ${paragraph(
      tasks.length === 1
        ? "You have <strong>1 task</strong> due soon or already overdue."
        : `You have <strong>${tasks.length} tasks</strong> due soon or already overdue.`
    )}

    <div style="margin-top:32px;">${taskCards}</div>

    <p style="margin:8px 0 0; font-size:13px; color:#6B6B6B; line-height:1.6;">
      Tasks are reminded daily from 7 days before the due date until they are completed. To stop receiving reminders, mark a task as completed or move it to a <em>Done</em> column.
    </p>

    ${button("Open dashboard", `${appUrl}/dashboard`)}

    ${signoff()}
  `;

  return emailShell({
    title:
      tasks.length === 1
        ? "You have a task due soon"
        : `You have ${tasks.length} tasks needing attention`,
    inner,
  });
}

async function handleReminders(request) {
  try {
    const { searchParams } = new URL(request.url);
    const isForce = searchParams.get("force") === "true";

    // Authentication: header-only, timing safe, fail closed.
    // This job mails every user, so an anonymous caller must never be able to
    // trigger it. No query-string secret (it leaks into logs), no session
    // bypass (any low-privilege user could fire the mass send), and a missing
    // env var is a 503 rather than an open door.
    const auth = await verifyCron(request);
    if (auth.unconfigured) {
      return NextResponse.json(
        { error: "CRON_SECRET is not configured." },
        { status: 503 }
      );
    }
    if (!auth.ok) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
    const now = new Date();
    const today = new Date(now);
    today.setHours(0, 0, 0, 0);

    // Seven days from today at end of day
    const sevenDaysLater = new Date(today.getTime() + 7 * DAY_MS + (DAY_MS - 1));

    // Find all unarchived, non-completed tasks with a due date on or before 7 days from now
    const candidateTasks = await prisma.task.findMany({
      where: {
        dueDate: {
          not: null,
          lte: sevenDaysLater,
        },
        board: {
          archived: false,
        },
      },
      include: {
        column: {
          select: { id: true, name: true, type: true },
        },
        board: {
          select: {
            id: true,
            name: true,
            emoji: true,
            workspaceId: true,
            workspace: {
              select: {
                id: true,
                name: true,
                userId: true,
                user: { select: { id: true, name: true, email: true } },
                integrations: true,
              },
            },
          },
        },
        assignee: {
          select: { id: true, name: true, email: true },
        },
        createdBy: {
          select: { id: true, name: true, email: true },
        },
      },
      orderBy: { dueDate: "asc" },
    });

    const activeDueTasks = [];

    for (const task of candidateTasks) {
      // Skip completed tasks (column type done or named done)
      if (isColumnDone(task.column)) continue;

      const due = new Date(task.dueDate);
      const dueStart = new Date(due);
      dueStart.setHours(0, 0, 0, 0);

      const diffMs = dueStart.getTime() - today.getTime();
      const diffDays = Math.round(diffMs / DAY_MS);

      // Must be <= 7 days (7, 6, 5, 4, 3, 2, 1, 0, -1, -2, ...)
      if (diffDays > 7) continue;

      const status = getDueStatus(diffDays);
      activeDueTasks.push({
        task,
        diffDays,
        status,
      });
    }

    if (activeDueTasks.length === 0) {
      return NextResponse.json({
        success: true,
        message: "No active tasks are due within 7 days or overdue.",
        count: 0,
        emailsSent: 0,
        webhooksSent: 0,
      });
    }

    // Deduplication check: have we already recorded a due_reminder notification today for this task?
    const tasksToNotify = [];
    let skippedAlreadyNotified = 0;

    for (const item of activeDueTasks) {
      if (!isForce) {
        const alreadyNotified = await prisma.notification.findFirst({
          where: {
            taskId: item.task.id,
            type: "due_reminder",
            createdAt: { gte: today },
          },
        });

        if (alreadyNotified) {
          skippedAlreadyNotified++;
          continue;
        }
      }
      tasksToNotify.push(item);
    }

    // Group tasks by recipient (assignee, fallback to workspace owner / creator)
    const tasksByUser = new Map();
    // Group tasks by workspace for Slack / Teams webhooks
    const tasksByWorkspace = new Map();

    for (const item of tasksToNotify) {
      const { task } = item;
      const recipient = task.assignee || task.createdBy || task.board?.workspace?.user;

      if (recipient?.id && recipient?.email) {
        if (!tasksByUser.has(recipient.id)) {
          tasksByUser.set(recipient.id, {
            user: recipient,
            items: [],
          });
        }
        tasksByUser.get(recipient.id).items.push(item);
      }

      const workspace = task.board?.workspace;
      if (workspace?.id && workspace.integrations?.slackEnabled && workspace.integrations?.slackWebhookUrl) {
        if (!tasksByWorkspace.has(workspace.id)) {
          tasksByWorkspace.set(workspace.id, {
            workspace,
            integration: workspace.integrations,
            items: [],
          });
        }
        tasksByWorkspace.get(workspace.id).items.push(item);
      }
    }

    let emailsSent = 0;
    let webhooksSent = 0;
    const errors = [];

    // 1. Send Email Reminders & create in-app notifications
    for (const [userId, { user, items }] of tasksByUser.entries()) {
      try {
        // Create in-app notifications and trigger pusher for each task
        for (const item of items) {
          try {
            const notif = await prisma.notification.create({
              data: {
                userId,
                type: "due_reminder",
                taskId: item.task.id,
                data: {
                  diffDays: item.diffDays,
                  dueDate: item.task.dueDate,
                  statusLabel: item.status.label,
                  taskTitle: item.task.title,
                  boardName: item.task.board?.name,
                },
              },
            });

            if (pusher) {
              pusher
                .trigger(`private-user-${userId}`, "notification:new", { notification: notif })
                .catch(() => {});
            }
          } catch (notifErr) {
            console.error("Failed creating in-app due reminder notification:", notifErr);
          }
        }

        // Send consolidated email
        const subject =
          items.length === 1
            ? `⏰ Task Due Reminder: "${items[0].task.title}" ${items[0].status.text}`
            : `⏰ Task Due Reminder: ${items.length} tasks need your attention`;

        await sendEmail({
          to: user.email,
          subject,
          html: buildEmailHtml(items, user.name, appUrl),
        });

        emailsSent++;
      } catch (emailErr) {
        console.error(`Failed sending reminder email to ${user.email}:`, emailErr);
        errors.push({ recipient: user.email, error: emailErr.message || "Email dispatch failed" });
      }
    }

    // 2. Send Slack / Teams Webhooks per workspace
    for (const [workspaceId, { workspace, integration, items }] of tasksByWorkspace.entries()) {
      try {
        const webhookUrl = integration.slackWebhookUrl;
        const provider = detectProvider(webhookUrl);

        // Format bulleted list of tasks
        const taskBullets = items
          .slice(0, 10)
          .map((item) => {
            const task = item.task;
            const status = item.status;
            const assigneeName = task.assignee?.name ? ` (@${task.assignee.name})` : "";
            const taskUrl = `${appUrl}/dashboard/boards/${task.boardId}?task=${task.id}`;
            return `${status.emoji} *${status.label}*: <${taskUrl}|${task.title}>${assigneeName}`;
          })
          .join("\n");

        const extraCount = items.length > 10 ? `\n...and ${items.length - 10} more` : "";

        const msg = {
          heading: `Task Due Reminders (${items.length} task${items.length > 1 ? "s" : ""})`,
          body: `Here are upcoming and overdue tasks for *${workspace.name}*:\n\n${taskBullets}${extraCount}`,
          context: `Relay Automated Due Date Engine`,
          taskUrl: `${appUrl}/dashboard`,
        };

        const result = await sendWebhook(webhookUrl, provider, msg);
        if (result?.ok) {
          webhooksSent++;
        } else {
          errors.push({ workspaceId, error: result?.error || "Webhook failed" });
        }
      } catch (webhookErr) {
        console.error(`Failed sending webhook to workspace ${workspaceId}:`, webhookErr);
        errors.push({ workspaceId, error: webhookErr.message || "Webhook dispatch failed" });
      }
    }

    return NextResponse.json({
      success: true,
      timestamp: now.toISOString(),
      totalMatchingTasks: activeDueTasks.length,
      processed: tasksToNotify.length,
      skippedAlreadyNotified,
      emailsSent,
      webhooksSent,
      errors: errors.length > 0 ? errors : undefined,
      tasks: activeDueTasks.map((t) => ({
        id: t.task.id,
        title: t.task.title,
        dueDate: t.task.dueDate,
        diffDays: t.diffDays,
        status: t.status.label,
        board: t.task.board?.name,
        assignee: t.task.assignee?.name || "Unassigned",
      })),
    });
  } catch (error) {
    console.error("Cron reminders error:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Internal server error" },
      { status: 500 }
    );
  }
}

export async function GET(request) {
  return handleReminders(request);
}

export async function POST(request) {
  return handleReminders(request);
}
