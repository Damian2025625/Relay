import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { notifyBoard } from "@/lib/pusher";
import { ensureLinearInboxColumn, resolveLinearTargetBoard } from "@/lib/linear-sync";

const taskBoardInclude = {
  assignee: { select: { id: true, name: true, email: true, avatar: true } },
  sprint: { select: { id: true, name: true, status: true } },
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
  const signature = request.headers.get("linear-signature");
  const secret = process.env.LINEAR_WEBHOOK_SECRET;

  if (!secret) {
    return NextResponse.json({ error: "Linear webhook secret not configured." }, { status: 503 });
  }
  if (!signature) {
    return NextResponse.json({ error: "Missing signature." }, { status: 401 });
  }

  {
    const crypto = require("crypto");
    const expected = crypto.createHmac("sha256", secret).update(body).digest("hex");
    const valid = (() => {
      try { return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected)); }
      catch { return false; }
    })();
    if (!valid) return NextResponse.json({ error: "Invalid signature." }, { status: 401 });
  }

  let payload;
  try { payload = JSON.parse(body); } catch { return NextResponse.json({ error: "Invalid JSON." }, { status: 400 }); }

  if (payload.type !== "Issue" || !payload.data) {
    return NextResponse.json({ ok: true });
  }

  const issue = payload.data;
  const action = payload.action; // create | update | remove
  const teamId = issue.teamId || issue.team?.id;
  if (!teamId) return NextResponse.json({ ok: true });

  const conns = await prisma.linearConnection.findMany({ where: { teamId } });
  if (conns.length === 0) return NextResponse.json({ ok: true, msg: "No connection for team." });

  const stateType = issue.state?.type;
  const stateName = issue.state?.name || (stateType === "completed" ? "Done" : "Open");
  const isCompleted = stateType === "completed" || stateType === "canceled";

  for (const conn of conns) {
    const boardId = await resolveLinearTargetBoard(conn.workspaceId, conn.boardId);
    if (!boardId) continue;

    const ensured = await ensureLinearInboxColumn(conn.workspaceId, boardId);
    const syncColumnId = ensured.column.id;

    const doneCol = await prisma.column.findFirst({
      where: { boardId, name: { equals: "done", mode: "insensitive" } },
    });

    const existing = await prisma.task.findFirst({
      where: { boardId, linearId: issue.id },
    });

    let affectedTaskId = null;

    if (action === "create") {
      if (!existing && !isCompleted) {
        const maxTask = await prisma.task.findFirst({
          where: { columnId: syncColumnId },
          orderBy: { position: "desc" },
          select: { position: true },
        });
        const createdTask = await prisma.task.create({
          data: {
            title: issue.title,
            position: (maxTask?.position ?? -1) + 1,
            columnId: syncColumnId,
            boardId,
            linearId: issue.id,
            linearIdentifier: issue.identifier,
            linearState: stateName,
            linearUrl: issue.url || null,
            linearSynced: true,
            description: issue.description || null,
          },
        });
        affectedTaskId = createdTask.id;
      }
    } else if (action === "update") {
      if (existing) {
        affectedTaskId = existing.id;
        const data = {
          title: issue.title || existing.title,
          linearState: stateName,
          ...(issue.description !== undefined && { description: issue.description || null }),
        };
        if (isCompleted && doneCol && existing.columnId !== doneCol.id) {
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
    } else if (action === "remove") {
      if (existing) {
        await prisma.task.delete({ where: { id: existing.id } }).catch(() => {});
        notifyBoard(boardId, null, { deletedTaskId: existing.id });
      }
    }

    if (ensured.created) {
      notifyBoard(boardId, null, { type: "linear:synced" });
    } else if (affectedTaskId) {
      const freshTask = await prisma.task.findUnique({
        where: { id: affectedTaskId },
        include: taskBoardInclude,
      });
      if (freshTask) {
        notifyBoard(boardId, null, { task: flattenTask(freshTask) });
      }
    }
  }

  return NextResponse.json({ ok: true });
}
