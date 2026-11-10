import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { authorizeTask } from "@/lib/task-auth";
import { notifyBoard } from "@/lib/pusher";

export async function DELETE(request, { params }) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id, commentId } = await params;

  const result = await authorizeTask(session, id, "view");
  if (result.error) {
    return NextResponse.json({ error: result.error.message }, { status: result.error.status });
  }

  const comment = await prisma.comment.findUnique({
    where: { id: commentId },
    select: { id: true, taskId: true, authorId: true },
  });
  if (!comment || comment.taskId !== id) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  const isAuthor = comment.authorId === session.userId;
  const isAdmin = result.role === "owner" || result.role === "admin";
  if (!isAuthor && !isAdmin) {
    return NextResponse.json({ error: "You can only delete your own comments." }, { status: 403 });
  }

  await prisma.comment.delete({ where: { id: commentId } });

  notifyBoard(result.task.boardId, session.userId, {
    taskId: id,
    deletedCommentId: commentId,
  });

  return NextResponse.json({ success: true });
}
