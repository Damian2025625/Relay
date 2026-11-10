import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getAccess, can, ACTIONS } from "@/lib/permissions";

const EMOJIS = new Set(["👍", "👎", "❤️", "🎉", "🔥", "👀", "🚀", "😂", "😮", "😢", "🙏", "👏", "✅", "❌", "💡", "⭐"]);

async function reactionsFor(commentId) {
  const rows = await prisma.commentReaction.findMany({
    where: { commentId },
    select: { id: true, emoji: true, userId: true },
    orderBy: { createdAt: "asc" },
  });
  return rows;
}

export async function POST(request, { params }) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { commentId } = await params;
  const body = await request.json().catch(() => ({}));
  const emoji = body?.emoji;

  if (!EMOJIS.has(emoji)) {
    return NextResponse.json({ error: "Unsupported reaction." }, { status: 400 });
  }

  const comment = await prisma.comment.findUnique({
    where: { id: commentId },
    select: { id: true, task: { select: { board: { select: { workspaceId: true } } } } },
  });
  if (!comment) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  const access = await getAccess(comment.task.board.workspaceId, session.userId);
  if (!access || !can(access.role, ACTIONS.VIEW)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 403 });
  }

  const key = { commentId_userId_emoji: { commentId, userId: session.userId, emoji } };
  const existing = await prisma.commentReaction.findUnique({ where: key, select: { id: true } });

  if (existing) {
    await prisma.commentReaction.delete({ where: { id: existing.id } });
  } else {
    try {
      await prisma.commentReaction.create({
        data: { commentId, userId: session.userId, emoji },
      });
    } catch {
      // unique race — someone double-clicked; treat as already added
    }
  }

  const reactions = await reactionsFor(commentId);
  return NextResponse.json({ success: true, reactions, mine: !existing });
}
