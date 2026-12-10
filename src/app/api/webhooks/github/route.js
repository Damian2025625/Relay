import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { notifyBoard } from "@/lib/pusher";
import { ensureGithubInboxColumn, resolveGithubTargetBoard } from "@/lib/github-sync";

const taskBoardInclude = {
  assignee: { select: { id: true, name: true, email: true, avatar: true } },
  labels: { include: { label: { select: { id: true, name: true, color: true } } } },
  subtasks: { orderBy: { position: "asc" } },
  column: { select: { id: true, name: true, color: true, position: true } },
};

function flattenTask(task) {
  if (!task) return null;
  return {
    ...task,
    labels: (task.labels || []).map((tl) => tl.label).filter(Boolean),
  };
}

export async function POST(request) {
  const body = await request.text();
  const event = request.headers.get("x-github-event");
  const signature = request.headers.get("x-hub-signature-256");
  const secret = process.env.GITHUB_WEBHOOK_SECRET;

  // Fail closed. If the secret is not configured, or the header is simply
  // omitted, the payload must not be processed: an unsigned request could
  // otherwise forge issue events and create or move tasks on any board.
  if (!secret) {
    return NextResponse.json({ error: "Webhook secret not configured." }, { status: 503 });
  }
  if (!signature) {
    return NextResponse.json({ error: "Missing signature." }, { status: 401 });
  }
  {
    const crypto = require("crypto");
    const expected = "sha256=" + crypto.createHmac("sha256", secret).update(body).digest("hex");
    const valid = (() => {
      try { return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected)); }
      catch { return false; }
    })();
    if (!valid) return NextResponse.json({ error: "Invalid signature." }, { status: 401 });
  }

  let payload;
  try { payload = JSON.parse(body); } catch { return NextResponse.json({ error: "Invalid JSON." }, { status: 400 }); }

  const repoFullName = payload.repository?.full_name;
  if (!repoFullName) return NextResponse.json({ ok: true });

  const [repoOwner, repoName] = repoFullName.split("/");

  // Find all connections for this repo
  const conns = await prisma.GitHubConnection.findMany({ where: { repoOwner, repoName } });
  if (conns.length === 0) return NextResponse.json({ ok: true, msg: "No connection for repo." });

  const action = payload.action;
  const isIssue = event === "issues";
  const isPr = event === "pull_request";
  if (!isIssue && !isPr) return NextResponse.json({ ok: true });

  const item = isIssue ? payload.issue : payload.pull_request;
  const number = item.number;
  const title = item.title;
  const itemBody = item.body || null;
  const htmlUrl = item.html_url;
  const state = isPr && action === "closed" ? (item.merged ? "merged" : "closed") : item.state;

  for (const conn of conns) {
    const boardId = await resolveGithubTargetBoard(conn.workspaceId, conn.boardId);
    if (!boardId) continue;

    const ensured = await ensureGithubInboxColumn(conn.workspaceId, boardId);
    const syncColumnId = ensured.column.id;

    // Find Done column on this board
    const doneCol = await prisma.column.findFirst({
      where: { boardId, name: { equals: "done", mode: "insensitive" } },
    });

    // Find existing task for this repo+number on this board
    const existing = await prisma.task.findFirst({
      where: { boardId, githubNumber: number, githubUrl: { contains: repoFullName } },
    });

    let affectedTaskId = null;

    if (action === "opened" || action === "reopened") {
      if (existing) {
        affectedTaskId = existing.id;
        await prisma.task.update({
          where: { id: existing.id },
          data: { githubState: "open", title, githubUrl: htmlUrl },
        });
        // If reopened, move back to the GitHub Inbox column
        if (action === "reopened" && existing.columnId !== syncColumnId) {
          const maxTask = await prisma.task.findFirst({
            where: { columnId: syncColumnId },
            orderBy: { position: "desc" },
            select: { position: true },
          });
          await prisma.task.update({
            where: { id: existing.id },
            data: { columnId: syncColumnId, position: (maxTask?.position ?? -1) + 1 },
          });
        }
      } else {
        const maxTask = await prisma.task.findFirst({
          where: { columnId: syncColumnId },
          orderBy: { position: "desc" },
          select: { position: true },
        });
        const createdTask = await prisma.task.create({
          data: {
            title,
            position: (maxTask?.position ?? -1) + 1,
            columnId: syncColumnId,
            boardId,
            githubNumber: number,
            githubType: isPr ? "pr" : "issue",
            githubState: "open",
            githubUrl: htmlUrl,
            githubSynced: true,
            description: itemBody || (isPr && item.draft ? "*Draft PR*" : null),
          },
        });
        affectedTaskId = createdTask.id;
      }
    } else if (action === "closed") {
      if (existing) {
        affectedTaskId = existing.id;
        const data = { githubState: state, title };
        // Move to Done column if it exists and the item is merged/closed
        if (doneCol && (state === "merged" || (state === "closed" && isIssue))) {
          const maxDone = await prisma.task.findFirst({
            where: { columnId: doneCol.id },
            orderBy: { position: "desc" },
            select: { position: true },
          });
          data.columnId = doneCol.id;
          data.position = (maxDone?.position ?? -1) + 1;
        }
        await prisma.task.update({ where: { id: existing.id }, data });
      }
    } else if (action === "edited") {
      if (existing) {
        affectedTaskId = existing.id;
        await prisma.task.update({ where: { id: existing.id }, data: { title, githubUrl: htmlUrl, description: itemBody } });
      }
    } else if (action === "converted_to_draft" || action === "ready_for_review") {
      if (existing) {
        affectedTaskId = existing.id;
        await prisma.task.update({
          where: { id: existing.id },
          data: { description: action === "converted_to_draft" ? "*Draft PR*" : null },
        });
      }
    }

    if (ensured.created) {
      notifyBoard(boardId, null, { type: "github:synced" });
    } else if (affectedTaskId) {
      try {
        const freshTask = await prisma.task.findUnique({
          where: { id: affectedTaskId },
          include: taskBoardInclude,
        });
        if (freshTask) {
          notifyBoard(boardId, null, { task: flattenTask(freshTask) });
        }
      } catch (err) {
        console.error("Failed to notifyBoard from GitHub webhook:", err);
      }
    }
  }

  return NextResponse.json({ ok: true });
}
