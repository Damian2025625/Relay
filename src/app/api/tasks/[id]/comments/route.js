import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { authorizeTask } from "@/lib/task-auth";
import { notifyBoard } from "@/lib/pusher";
import { logActivity, ACTIVITY_TYPES } from "@/lib/activity";
import { notify, NOTIFICATION_TYPES } from "@/lib/notify";
import { addIssueComment } from "@/lib/github";
import { addLinearComment } from "@/lib/linear";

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

  const comments = await prisma.comment.findMany({
    where: { taskId: id },
    orderBy: { createdAt: "asc" },
    include: {
      author: { select: { id: true, name: true, email: true, avatar: true } },
      reactions: { select: { id: true, emoji: true, userId: true } },
    },
  });

  return NextResponse.json({ comments });
}

export async function POST(request, { params }) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const { body } = await request.json();

  if (!body?.trim()) {
    return NextResponse.json({ error: "Comment cannot be empty." }, { status: 400 });
  }

  const result = await authorizeTask(session, id, "view");
  if (result.error) {
    return NextResponse.json({ error: result.error.message }, { status: result.error.status });
  }

  const comment = await prisma.comment.create({
    data: {
      body: body.trim(),
      taskId: id,
      authorId: session.userId,
    },
    include: {
      author: { select: { id: true, name: true, email: true, avatar: true } },
      reactions: { select: { id: true, emoji: true, userId: true } },
    },
  });

  await logActivity({
    taskId: id,
    actorId: session.userId,
    type: ACTIVITY_TYPES.COMMENT_ADDED,
    data: { commentId: comment.id },
  });

  notifyBoard(result.task.boardId, session.userId, {
    taskId: id,
    commentId: comment.id,
  });

  // Bidirectional GitHub sync: sync comment to GitHub issue/PR thread
  if (result.task.githubNumber && result.task.board?.workspaceId) {
    prisma.GitHubConnection.findUnique({
      where: { workspaceId: result.task.board.workspaceId },
    }).then(async (conn) => {
      if (conn?.token) {
        const commenter = comment.author?.name || session.name || "Relay User";
        const ghComment = `> **${commenter}** (via Relay):\n\n${comment.body}`;
        try {
          await addIssueComment(
            conn.token,
            conn.repoOwner,
            conn.repoName,
            result.task.githubNumber,
            ghComment
          );
        } catch (err) {
          console.error("Failed to post comment to GitHub:", err?.message || err);
        }
      }
    }).catch(() => {});
  }

  // Bidirectional Linear sync: sync comment to Linear issue
  if (result.task.linearId && result.task.board?.workspaceId) {
    prisma.linearConnection.findUnique({
      where: { workspaceId: result.task.board.workspaceId },
    }).then(async (conn) => {
      if (conn?.token) {
        const commenter = comment.author?.name || session.name || "Relay User";
        await addLinearComment(conn.token, result.task.linearId, `**${commenter}** (via Relay):\n\n${comment.body}`);
      }
    }).catch(() => {});
  }

  // Mentions: resolve @Name / @email tokens against workspace members.
  try {
    const members = await prisma.member.findMany({
      where: { workspaceId: result.task.board.workspaceId, status: "active" },
      select: { user: { select: { id: true, name: true, email: true } } },
    });
    const users = members.map((m) => m.user).filter(Boolean);
    const bodyLower = comment.body.toLowerCase();
    const mentioned = users.filter((u) => {
      const name = u.name?.toLowerCase();
      const email = u.email?.toLowerCase();
      return (name && bodyLower.includes(`@${name}`)) || (email && bodyLower.includes(`@${email}`));
    });

    for (const u of mentioned) {
      await notify(u.id, {
        type: NOTIFICATION_TYPES.MENTION,
        taskId: id,
        actorId: session.userId,
        data: { excerpt: comment.body.slice(0, 140) },
      });
    }

    const mentionedIds = new Set(mentioned.map((u) => u.id));
    const task = await prisma.task.findUnique({
      where: { id },
      select: { assigneeId: true, createdById: true, comments: { select: { authorId: true } } },
    });
    if (task) {
      const participantIds = new Set();
      if (task.assigneeId) participantIds.add(task.assigneeId);
      if (task.createdById) participantIds.add(task.createdById);
      task.comments.forEach((c) => participantIds.add(c.authorId));
      for (const uid of participantIds) {
        if (uid === session.userId || mentionedIds.has(uid)) continue;
        await notify(uid, {
          type: NOTIFICATION_TYPES.COMMENT,
          taskId: id,
          actorId: session.userId,
          data: { excerpt: comment.body.slice(0, 140) },
        });
      }
    }
  } catch {}

  return NextResponse.json({ success: true, comment });
}
