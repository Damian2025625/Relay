import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getAccess, can } from "@/lib/permissions";
import { listLinearIssues } from "@/lib/linear";
import { notifyBoard } from "@/lib/pusher";
import { ensureLinearInboxColumn, resolveLinearTargetBoard, withBoardSyncLock } from "@/lib/linear-sync";

function mapLinearPriority(p) {
  // Linear: 0 = No priority, 1 = Urgent, 2 = High, 3 = Medium, 4 = Low
  if (p === 1) return "urgent";
  if (p === 2) return "high";
  if (p === 3) return "medium";
  if (p === 4) return "low";
  return "none";
}

export async function POST(request) {
  const session = await getSession(request);
  if (!session) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });

  const body = await request.json();
  const { workspaceId, boardId } = body;
  if (!workspaceId || !boardId) {
    return NextResponse.json({ error: "workspaceId and boardId required." }, { status: 400 });
  }

  const access = await getAccess(workspaceId, session.userId);
  if (!access) return NextResponse.json({ error: "Not found." }, { status: 404 });
  if (!can(access.role, ACTIONS.CREATE_TASK)) {
    return NextResponse.json({ error: "Forbidden: CREATE_TASK permission required." }, { status: 403 });
  }

  const conn = await prisma.linearConnection.findUnique({ where: { workspaceId } });
  if (!conn) return NextResponse.json({ error: "Not connected." }, { status: 404 });
  if (!conn.teamId) {
    return NextResponse.json({ error: "No Linear team selected." }, { status: 400 });
  }

  const targetBoardId = await resolveLinearTargetBoard(workspaceId, conn.boardId);
  if (targetBoardId !== boardId) {
    return NextResponse.json({ created: 0, updated: 0, closed: 0, total: 0 });
  }

  try {
    const result = await withBoardSyncLock(`linear:${boardId}`, async () => {
      const issues = await listLinearIssues(conn.token, conn.teamId);

      const existingTasks = await prisma.task.findMany({
        where: { boardId, linearId: { not: null } },
        orderBy: { createdAt: "asc" },
      });

      const existingSync = await prisma.linearSync.findFirst({
        where: { workspaceId, column: { boardId } },
        include: { column: true },
      });

      if (issues.length === 0 && existingTasks.length === 0 && !existingSync) {
        return { created: 0, updated: 0, closed: 0, total: 0 };
      }

      const ensured = await ensureLinearInboxColumn(workspaceId, boardId);
      const columnId = ensured.column.id;

      const doneCol = await prisma.column.findFirst({
        where: { boardId, name: { equals: "done", mode: "insensitive" } },
      });

      const maxTask = await prisma.task.findFirst({
        where: { columnId },
        orderBy: { position: "desc" },
        select: { position: true },
      });
      let position = (maxTask?.position ?? -1) + 1;

      let created = 0;
      let updated = 0;
      let closed = 0;

      // Deduplicate by linearId
      const seenIds = new Set();
      const uniqueExisting = [];
      for (const task of existingTasks) {
        if (seenIds.has(task.linearId)) {
          await prisma.task.delete({ where: { id: task.id } }).catch(() => {});
          updated++;
        } else {
          seenIds.add(task.linearId);
          uniqueExisting.push(task);
        }
      }

      for (const task of uniqueExisting) {
        const item = issues.find((i) => i.id === task.linearId);
        if (item) {
          const stateName = item.state?.name || "Open";
          if (task.linearState !== stateName || task.title !== item.title) {
            await prisma.task.update({
              where: { id: task.id },
              data: { title: item.title, linearState: stateName },
            });
            updated++;
          }
        } else {
          if (task.linearState !== "Done" && task.linearState !== "Canceled") {
            const data = { linearState: "Done" };
            if (doneCol && task.columnId !== doneCol.id) {
              const maxDone = await prisma.task.findFirst({
                where: { columnId: doneCol.id },
                orderBy: { position: "desc" },
                select: { position: true },
              });
              data.columnId = doneCol.id;
              data.position = (maxDone?.position ?? -1) + 1;
            }
            await prisma.task.update({ where: { id: task.id }, data });
            closed++;
          }
        }
      }

      const existingIds = new Set(uniqueExisting.map((t) => t.linearId));
      for (const item of issues) {
        if (existingIds.has(item.id)) continue;
        existingIds.add(item.id);
        await prisma.task.create({
          data: {
            title: item.title,
            position: position++,
            columnId,
            boardId,
            priority: mapLinearPriority(item.priority),
            linearId: item.id,
            linearIdentifier: item.identifier,
            linearState: item.state?.name || "Open",
            linearUrl: item.url,
            linearSynced: true,
            description: item.description || null,
          },
        });
        created++;
      }

      await prisma.linearSync.upsert({
        where: { columnId },
        update: { workspaceId, lastSyncedAt: new Date() },
        create: { columnId, workspaceId, lastSyncedAt: new Date() },
      });

      if (created > 0 || updated > 0 || closed > 0 || ensured.created) {
        notifyBoard(boardId, null, { type: "linear:synced" });
      }

      return { created, updated, closed, total: issues.length };
    });

    return NextResponse.json(result);
  } catch (e) {
    console.error("Linear sync failed:", e);
    return NextResponse.json({ error: "Linear sync failed." }, { status: 500 });
  }
}
