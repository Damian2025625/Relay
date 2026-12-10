import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getAccess } from "@/lib/permissions";
import { listIssues, listPulls } from "@/lib/github";
import { notifyBoard } from "@/lib/pusher";
import { ensureGithubInboxColumn, resolveGithubTargetBoard, withBoardSyncLock } from "@/lib/github-sync";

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

  const conn = await prisma.GitHubConnection.findUnique({ where: { workspaceId } });
  if (!conn) return NextResponse.json({ error: "Not connected." }, { status: 404 });
  if (!conn.repoOwner || !conn.repoName) {
    return NextResponse.json({ error: "No repository selected." }, { status: 400 });
  }

  const targetBoardId = await resolveGithubTargetBoard(workspaceId, conn.boardId);
  if (targetBoardId !== boardId) {
    return NextResponse.json({ created: 0, updated: 0, closed: 0, total: 0 });
  }

  try {
    const result = await withBoardSyncLock(boardId, async () => {
      const { repoOwner, repoName } = conn;
      const [issues, prs] = await Promise.all([
        listIssues(conn.token, repoOwner, repoName),
        listPulls(conn.token, repoOwner, repoName),
      ]);
      const items = [
        ...issues.map((i) => ({ ...i, type: "issue" })),
        ...prs.map((p) => ({ ...p, type: "pr" })),
      ];

      const repoFullName = `${repoOwner}/${repoName}`;
      const existingTasks = await prisma.task.findMany({
        where: { boardId, githubNumber: { not: null }, githubUrl: { contains: repoFullName } },
        orderBy: { createdAt: "asc" },
        include: {
          activity: {
            where: { type: "moved" },
            take: 1,
            select: { id: true },
          },
        },
      });

      const existingSync = await prisma.githubSync.findFirst({
        where: { workspaceId, column: { boardId } },
        include: { column: true },
      });

      if (items.length === 0 && existingTasks.length === 0 && (!existingSync || existingSync.column?.name !== "GitHub")) {
        return { created: 0, updated: 0, closed: 0, total: 0 };
      }

      const ensured = await ensureGithubInboxColumn(workspaceId, boardId);
      const columnId = ensured.column.id;

      // If we just migrated off a legacy column (e.g. "To Do"), move open synced tasks to "GitHub"
      if (ensured.migratedFromColumnId) {
        await prisma.task.updateMany({
          where: {
            boardId,
            columnId: ensured.migratedFromColumnId,
            githubSynced: true,
            githubState: "open",
          },
          data: { columnId },
        });
      }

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

      // Deduplicate if any earlier race left duplicate tasks for the same githubNumber
      const seenNumbers = new Set();
      const uniqueExisting = [];
      for (const task of existingTasks) {
        if (seenNumbers.has(task.githubNumber)) {
          await prisma.task.delete({ where: { id: task.id } }).catch(() => {});
          updated++;
        } else {
          seenNumbers.add(task.githubNumber);
          uniqueExisting.push(task);
        }
      }

      for (const task of uniqueExisting) {
        const item = items.find((i) => i.number === task.githubNumber);
        if (item) {
          const updateData = {};
          if (task.githubState !== item.state || task.title !== item.title) {
            updateData.title = item.title;
            updateData.githubState = item.state;
          }
          // If this open synced task was never manually moved by a user and isn't in the dedicated GitHub column yet
          // (e.g. left in "To Do" by the old per-column sync), move it into the dedicated GitHub column.
          if (task.columnId !== columnId && (task.activity || []).length === 0) {
            updateData.columnId = columnId;
            updateData.position = position++;
          }
          if (Object.keys(updateData).length > 0) {
            await prisma.task.update({
              where: { id: task.id },
              data: updateData,
            });
            updated++;
          }
        } else {
          if (task.githubState !== "closed" && task.githubState !== "merged") {
            const data = { githubState: "closed" };
            if (doneCol && task.columnId === columnId) {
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

      const existingNumbers = new Set(uniqueExisting.map((t) => t.githubNumber));
      for (const item of items) {
        if (existingNumbers.has(item.number)) continue;
        existingNumbers.add(item.number);
        await prisma.task.create({
          data: {
            title: item.title,
            position: position++,
            columnId,
            boardId,
            githubNumber: item.number,
            githubType: item.type,
            githubState: item.state,
            githubUrl: item.htmlUrl,
            githubSynced: true,
            description: item.body || (item.type === "pr" && item.draft ? "*Draft PR*" : null),
          },
        });
        created++;
      }

      await prisma.githubSync.upsert({
        where: { columnId },
        update: { workspaceId, lastSyncedAt: new Date() },
        create: { columnId, workspaceId, lastSyncedAt: new Date() },
      });

      if (created > 0 || updated > 0 || closed > 0 || ensured.created) {
        notifyBoard(boardId, null, { type: "github:synced" });
      }

      return { created, updated, closed, total: items.length };
    });

    return NextResponse.json(result);
  } catch (e) {
    console.error("GitHub sync failed:", e);
    return NextResponse.json({ error: "GitHub sync failed." }, { status: 500 });
  }
}
