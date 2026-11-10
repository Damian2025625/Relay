import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getAccess } from "@/lib/permissions";
import { listIssues, listPulls } from "@/lib/github";

export async function POST(request) {
  const session = await getSession(request);
  if (!session) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });

  const body = await request.json();
  const { workspaceId, columnId, boardId } = body;
  if (!workspaceId || !columnId || !boardId) {
    return NextResponse.json({ error: "workspaceId, columnId, boardId required." }, { status: 400 });
  }

  // Membership is checked before anything is read or written: without it any
  // signed-in user could point this at another workspace and drive its stored
  // GitHub token, creating and moving tasks on a board they cannot see.
  const access = await getAccess(workspaceId, session.userId);
  if (!access) return NextResponse.json({ error: "Not found." }, { status: 404 });

  const conn = await prisma.GitHubConnection.findUnique({ where: { workspaceId } });
  if (!conn) return NextResponse.json({ error: "Not connected." }, { status: 404 });

  // The board must belong to the same workspace, otherwise workspaceId and
  // boardId could be mixed to sync one tenant's repo into another's board.
  const board = await prisma.board.findUnique({
    where: { id: boardId },
    select: { workspaceId: true },
  });
  if (!board || board.workspaceId !== workspaceId) {
    return NextResponse.json({ error: "Invalid column." }, { status: 400 });
  }

  const column = await prisma.column.findUnique({ where: { id: columnId } });
  if (!column || column.boardId !== boardId) {
    return NextResponse.json({ error: "Invalid column." }, { status: 400 });
  }

  try {
    const { repoOwner, repoName } = conn;
    const [issues, prs] = await Promise.all([
      listIssues(conn.token, repoOwner, repoName),
      listPulls(conn.token, repoOwner, repoName),
    ]);
    const items = [
      ...issues.map((i) => ({ ...i, type: "issue" })),
      ...prs.map((p) => ({ ...p, type: "pr" })),
    ];

    // Find the Done column on this board (case-insensitive)
    const doneCol = await prisma.column.findFirst({
      where: { boardId, name: { equals: "done", mode: "insensitive" } },
    });

    const maxTask = await prisma.task.findFirst({
      where: { columnId },
      orderBy: { position: "desc" },
      select: { position: true },
    });
    let position = (maxTask?.position ?? -1) + 1;

    const repoFullName = `${repoOwner}/${repoName}`;

    // Fetch existing synced tasks for this repo on this board
    const existingTasks = await prisma.task.findMany({
      where: { boardId, githubNumber: { not: null }, githubUrl: { contains: repoFullName } },
    });

    let created = 0;
    let updated = 0;
    let closed = 0;

    // Update still-open items, move newly-closed items to Done
    for (const task of existingTasks) {
      const item = items.find((i) => i.number === task.githubNumber);
      if (item) {
        if (task.githubState !== item.state || task.title !== item.title) {
          await prisma.task.update({
            where: { id: task.id },
            data: { title: item.title, githubState: item.state },
          });
          updated++;
        }
      } else {
        // Not in the open list => closed/merged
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

    // Create cards for new open items
    const existingNumbers = new Set(existingTasks.map((t) => t.githubNumber));
    for (const item of items) {
      if (existingNumbers.has(item.number)) continue;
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

    // Upsert sync config
    await prisma.githubSync.upsert({
      where: { columnId },
      update: { workspaceId, lastSyncedAt: new Date() },
      create: { columnId, workspaceId, lastSyncedAt: new Date() },
    });

    return NextResponse.json({ created, updated, closed, total: items.length });
  } catch (e) {
    console.error("GitHub sync failed:", e);
    return NextResponse.json({ error: "GitHub sync failed." }, { status: 500 });
  }
}

export async function DELETE(request) {
  const session = await getSession(request);
  if (!session) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const columnId = searchParams.get("columnId");
  if (!columnId) return NextResponse.json({ error: "columnId required." }, { status: 400 });

  // Resolve the column back to its workspace before deleting, so the caller
  // can only detach sync on a column in a workspace they belong to.
  const column = await prisma.column.findUnique({
    where: { id: columnId },
    select: { board: { select: { workspaceId: true } } },
  });
  if (!column) return NextResponse.json({ error: "Not found." }, { status: 404 });

  const access = await getAccess(column.board.workspaceId, session.userId);
  if (!access) return NextResponse.json({ error: "Not found." }, { status: 404 });

  await prisma.githubSync.deleteMany({ where: { columnId } });
  return NextResponse.json({ ok: true });
}
