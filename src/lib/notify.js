import prisma from "@/lib/prisma";
import pusher from "@/lib/pusher";
import { getPreference } from "@/lib/notification-prefs";
import { sendEmail } from "@/lib/mail";
import { notificationEmail } from "@/lib/mail/notification-template";
import { buildWebhookMessage, detectProvider, sendWebhook } from "@/lib/webhooks";

export const NOTIFICATION_TYPES = {
  ASSIGNED: "assigned",
  COMMENT: "comment",
  MENTION: "mention",
  INVITED: "invited",
  ROLE_CHANGED: "role_changed",
  UNBLOCKED: "unblocked",
  FORM_SUBMISSION: "form_submission",
  APPROVAL_REQUESTED: "approval_requested",
  APPROVAL_DECIDED: "approval_decided",
};

// Fire-and-forget: never let a notification failure break the main action.
export async function notify(userId, { type, taskId = null, actorId = null, data = null }) {
  if (!userId || !type) return null;
  if (actorId && userId === actorId) return null; // no self-notifications

  try {
    // Respect the user's per-event preferences
    const pref = await getPreference(userId, type);
    if (pref && pref.inApp === false) return null;

    const notification = await prisma.notification.create({
      data: { userId, type, taskId, actorId, data },
      include: {
        actor: { select: { id: true, name: true, email: true, avatar: true } },
        task: {
          select: {
            id: true,
            title: true,
            boardId: true,
            board: { select: { id: true, name: true, workspaceId: true } },
          },
        },
      },
    });

    if (pusher) {
      pusher
        .trigger(`private-user-${userId}`, "notification:new", { notification })
        .catch(() => {});
    }

    // Email copy, if the user opted in for this event
    if (pref?.email) {
      sendNotificationEmail(userId, { type, notification }).catch(() => {});
    }

    // Slack / Teams copy, if the workspace enabled this event
    postToWorkspaceWebhook({ type, notification, recipientId: userId }).catch(() => {});

    return notification;
  } catch {
    return null;
  }
}

/* Send the notification to the workspace Slack or Teams webhook. */
async function postToWorkspaceWebhook({ type, notification, recipientId }) {
  const task = notification?.task;
  const workspaceId = task?.board?.workspaceId;
  if (!workspaceId || !task) return;

  const integration = await prisma.integration.findUnique({
    where: { workspaceId },
    select: { slackWebhookUrl: true, slackEnabled: true, slackEvents: true },
  });
  if (!integration?.slackEnabled || !integration.slackWebhookUrl) return;

  const events = Array.isArray(integration.slackEvents) ? integration.slackEvents : [];
  if (!events.includes(type)) return;

  // The recipient must still want to hear about this event
  const pref = await getPreference(recipientId, type);
  if (pref && pref.inApp === false) return;

  const recipient = await prisma.user.findUnique({
    where: { id: recipientId },
    select: { name: true },
  });

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const provider = detectProvider(integration.slackWebhookUrl);

  const msg = buildWebhookMessage({
    type,
    taskTitle: task.title,
    actorName: notification?.actor?.name,
    taskUrl: `${appUrl}/dashboard/boards/${task.boardId}?task=${task.id}`,
    boardName: task.board?.name,
  });

  // Make it clear who the message is for when a workspace has many people
  if (recipient?.name && type === "assigned") {
    msg.body = `${msg.body} (for ${recipient.name})`;
  }

  await sendWebhook(integration.slackWebhookUrl, provider, msg);
}

async function sendNotificationEmail(userId, { type, notification }) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { email: true },
  });
  if (!user?.email) return;

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const taskUrl = notification?.task?.id
    ? `${appUrl}/dashboard/boards/${notification.task.boardId}?task=${notification.task.id}`
    : null;

  await sendEmail({
    to: user.email,
    subject: `Relay: ${notification?.task?.title || "New notification"}`,
    html: notificationEmail({
      type,
      taskTitle: notification?.task?.title,
      actorName: notification?.actor?.name,
      taskUrl,
    }),
  });
}

export async function notifyMany(userIds, payload) {
  const unique = [...new Set(userIds.filter(Boolean))];
  await Promise.all(unique.map((id) => notify(id, payload)));
}

// Notify everyone assigned to / who created / who commented on / who follows a task (except actor).
export async function notifyTaskParticipants(taskId, actorId, payload, { excludeAssignee = false } = {}) {
  try {
    const task = await prisma.task.findUnique({
      where: { id: taskId },
      select: {
        assigneeId: true,
        createdById: true,
        comments: { select: { authorId: true } },
        followers: { select: { userId: true } },
      },
    });
    if (!task) return;

    const ids = new Set();
    if (!excludeAssignee && task.assigneeId) ids.add(task.assigneeId);
    if (task.createdById) ids.add(task.createdById);
    task.comments.forEach((c) => ids.add(c.authorId));
    task.followers.forEach((f) => ids.add(f.userId));
    ids.delete(actorId);

    await notifyMany([...ids], { ...payload, taskId });
  } catch {}
}

// When a task moves to a Done column, remove any "blocked by" links pointing to it
// and notify the assignees of the now-unblocked tasks.
export async function autoUnblockDependents(doneTaskId, actorId) {
  try {
    // Find all tasks that were blocked by this task
    const dependents = await prisma.taskDependency.findMany({
      where: { dependsOnId: doneTaskId },
      select: {
        task: {
          select: { id: true, title: true, assigneeId: true, boardId: true },
        },
      },
    });
    if (dependents.length === 0) return { unblocked: 0 };

    const depTaskIds = dependents.map((d) => d.task.id);

    // Remove the dependency links
    await prisma.taskDependency.deleteMany({
      where: { dependsOnId: doneTaskId },
    });

    // Notify assignees of unblocked tasks (skip self)
    for (const dep of dependents) {
      if (dep.task.assigneeId && dep.task.assigneeId !== actorId) {
        notify(dep.task.assigneeId, {
          type: NOTIFICATION_TYPES.UNBLOCKED,
          taskId: dep.task.id,
          actorId,
          data: { title: dep.task.title },
        });
      }
    }

    return { unblocked: dependents.length, unblockedTasks: depTaskIds };
  } catch {
    return { unblocked: 0 };
  }
}
