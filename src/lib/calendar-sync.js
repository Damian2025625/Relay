import prisma from "@/lib/prisma";
import { notifyBoard } from "@/lib/pusher";
import {
  calendarEventToDueDate,
  calendarEventToStartDate,
  calendarFetch,
  getAccessToken,
  taskToCalendarEvent,
} from "@/lib/google-calendar";

/* Two way sync between Relay tasks and a Google Calendar.

   Conflicts are resolved by whoever changed last:
     - the Google event changed after our last sync  -> pull the new date into the task
     - the task changed after our last sync           -> push the new date to the event
     - both changed                                  -> Google wins (an explicit edit outside Relay) */

const CALENDAR_ID = "primary";

/* Cheap pre-check used on the task hot path: only pay for a Google round trip
   when this board's workspace actually has sync switched on. */
export async function syncTaskDueDate(boardId, taskId) {
  try {
    const board = await prisma.board.findUnique({
      where: { id: boardId },
      select: { workspaceId: true },
    });
    if (!board?.workspaceId) return null;

    const integration = await prisma.integration.findUnique({
      where: { workspaceId: board.workspaceId },
      select: { googleEnabled: true, googleAccessToken: true },
    });
    if (!integration?.googleEnabled || !integration.googleAccessToken) return null;

    return await syncWorkspace(board.workspaceId, { taskId });
  } catch {
    return null;
  }
}

function sameInstant(a, b) {
  if (!a && !b) return true;
  if (!a || !b) return false;
  return Math.abs(new Date(a).getTime() - new Date(b).getTime()) < 60_000;
}

async function saveToken(integration, tokenResult) {
  if (!tokenResult.refreshed || !tokenResult.expiry) return;
  await prisma.integration.update({
    where: { id: integration.id },
    data: { googleAccessToken: tokenResult.accessToken, googleTokenExpiry: tokenResult.expiry },
  });
  integration.googleAccessToken = tokenResult.accessToken;
  integration.googleTokenExpiry = tokenResult.expiry;
}

export async function syncWorkspace(workspaceId, { boardId = null, taskId = null } = {}) {
  const integration = await prisma.integration.findUnique({ where: { workspaceId } });
  if (!integration?.googleAccessToken) {
    return { ok: false, error: "Google Calendar is not connected for this workspace." };
  }
  if (!integration.googleEnabled) {
    return { ok: false, error: "Google Calendar sync is turned off for this workspace." };
  }

  const token = await getAccessToken(integration);
  if (!token.ok) return { ok: false, error: token.error, expired: token.expired || false };
  await saveToken(integration, token);

  const calendarId = integration.googleCalendarId || CALENDAR_ID;
  const accessToken = token.accessToken;

  /* Load the tasks in scope together with their board and column. */
  const where = { board: { workspaceId } };
  if (boardId) where.boardId = boardId;
  if (taskId) where.id = taskId;

  const tasks = await prisma.task.findMany({
    where,
    select: {
      id: true,
      title: true,
      dueDate: true,
      startDate: true,
      estimate: true,
      boardId: true,
      updatedAt: true,
      board: { select: { id: true, name: true } },
      column: { select: { id: true, name: true } },
      calendarLink: { select: { id: true, eventId: true, calendarId: true, lastSyncedAt: true } },
    },
  });

  const links = await prisma.calendarEventLink.findMany({ where: { workspaceId } });
  const linkByTask = new Map(links.map((l) => [l.taskId, l]));

  const result = {
    ok: true,
    pushed: 0,
    pulled: 0,
    created: 0,
    skipped: 0,
    deleted: 0,
    errors: [],
  };

  const now = new Date();

  for (const task of tasks) {
    const link = task.calendarLink || linkByTask.get(task.id) || null;

    try {
      if (!task.dueDate) {
        /* The task lost its due date, remove the event we created for it. */
        if (link) {
          await calendarFetch(accessToken, `/calendars/${encodeURIComponent(link.calendarId || calendarId)}/events/${link.eventId}`, {
            method: "DELETE",
          });
          await prisma.calendarEventLink.delete({ where: { id: link.id } });
          result.deleted += 1;
        }
        continue;
      }

      if (!link) {
        /* New task with a due date, create the matching calendar event. */
        const event = taskToCalendarEvent(task, {
          boardName: task.board?.name,
          columnName: task.column?.name,
        });
        const created = await calendarFetch(
          accessToken,
          `/calendars/${encodeURIComponent(calendarId)}/events`,
          { method: "POST", body: event }
        );
        if (!created.ok) {
          result.errors.push({ taskId: task.id, error: created.error });
          continue;
        }
        await prisma.calendarEventLink.create({
          data: {
            workspaceId,
            taskId: task.id,
            eventId: created.data.id,
            calendarId,
            lastSyncedAt: now,
          },
        });
        result.created += 1;
        result.pushed += 1;
        continue;
      }

      /* Already linked: work out who changed last. */
      const eventRes = await calendarFetch(
        accessToken,
        `/calendars/${encodeURIComponent(link.calendarId || calendarId)}/events/${link.eventId}`,
        { params: { timeZone: "UTC" } }
      );

      if (!eventRes.ok) {
        // The event was deleted in Google, drop the link and create a fresh one next run
        if (eventRes.status === 404 || eventRes.status === 410) {
          await prisma.calendarEventLink.delete({ where: { id: link.id } });
          result.skipped += 1;
          continue;
        }
        result.errors.push({ taskId: task.id, error: eventRes.error });
        continue;
      }

      const googleEvent = eventRes.data;
      const googleUpdated = googleEvent.updated ? new Date(googleEvent.updated) : null;
      const linkSync = new Date(link.lastSyncedAt);
      const googleChanged = googleUpdated ? googleUpdated.getTime() > linkSync.getTime() + 1000 : false;
      const taskChanged = task.updatedAt ? task.updatedAt.getTime() > linkSync.getTime() + 1000 : false;

      if (googleChanged && taskChanged) {
        /* Both sides changed, Google wins. */
        const due = calendarEventToDueDate(googleEvent);
        const start = calendarEventToStartDate(googleEvent, task.startDate);
        const dueChanged = due && !sameInstant(due, task.dueDate);
        const startChanged = start ? !sameInstant(start, task.startDate) : false;
        if (dueChanged || startChanged) {
          const updated = await prisma.task.update({
            where: { id: task.id },
            data: {
              ...(dueChanged && { dueDate: due }),
              ...(startChanged && { startDate: start }),
            },
            include: {
              assignee: { select: { id: true, name: true, email: true, avatar: true } },
              labels: { include: { label: { select: { id: true, name: true, color: true } } } },
            },
          });
          result.pulled += 1;
          try {
            notifyBoard(task.boardId, null, {
              task: {
                ...updated,
                labels: (updated.labels || []).map((tl) => tl.label).filter(Boolean),
              },
            });
          } catch {}
        }
        await prisma.calendarEventLink.update({ where: { id: link.id }, data: { lastSyncedAt: now } });
        continue;
      }

      if (googleChanged) {
        const due = calendarEventToDueDate(googleEvent);
        const start = calendarEventToStartDate(googleEvent, task.startDate);
        const dueChanged = due && !sameInstant(due, task.dueDate);
        const startChanged = start ? !sameInstant(start, task.startDate) : false;
        if (dueChanged || startChanged) {
          const updated = await prisma.task.update({
            where: { id: task.id },
            data: {
              ...(dueChanged && { dueDate: due }),
              ...(startChanged && { startDate: start }),
            },
            include: {
              assignee: { select: { id: true, name: true, email: true, avatar: true } },
              labels: { include: { label: { select: { id: true, name: true, color: true } } } },
            },
          });
          result.pulled += 1;
          try {
            notifyBoard(task.boardId, null, {
              task: {
                ...updated,
                labels: (updated.labels || []).map((tl) => tl.label).filter(Boolean),
              },
            });
          } catch {}
        }
        await prisma.calendarEventLink.update({ where: { id: link.id }, data: { lastSyncedAt: now } });
        continue;
      }

      if (taskChanged) {
        const event = taskToCalendarEvent(task, {
          boardName: task.board?.name,
          columnName: task.column?.name,
        });
        const updated = await calendarFetch(
          accessToken,
          `/calendars/${encodeURIComponent(link.calendarId || calendarId)}/events/${link.eventId}`,
          { method: "PUT", body: event }
        );
        if (!updated.ok) {
          result.errors.push({ taskId: task.id, error: updated.error });
          continue;
        }
        await prisma.calendarEventLink.update({ where: { id: link.id }, data: { lastSyncedAt: now } });
        result.pushed += 1;
        continue;
      }

      result.skipped += 1;
    } catch (error) {
      result.errors.push({ taskId: task.id, error: error?.message || "sync failed" });
    }
  }

  return result;
}
