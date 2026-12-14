import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { authorizeTask } from "@/lib/task-auth";
import { notifyBoard } from "@/lib/pusher";
import { logActivity, ACTIVITY_TYPES } from "@/lib/activity";
import { putStoredFile, StorageUnavailableError } from "@/lib/storage";

const MAX_SIZE = 10 * 1024 * 1024; // 10MB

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

  const attachments = await prisma.attachment.findMany({
    where: { taskId: id },
    orderBy: { createdAt: "asc" },
    include: { uploader: { select: { id: true, name: true, email: true, avatar: true } } },
  });

  return NextResponse.json({ attachments });
}

export async function POST(request, { params }) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const result = await authorizeTask(session, id, "edit");
  if (result.error) {
    return NextResponse.json({ error: result.error.message }, { status: result.error.status });
  }

  let formData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Invalid form data." }, { status: 400 });
  }

  const file = formData.get("file");
  if (!file || typeof file === "string") {
    return NextResponse.json({ error: "File is required." }, { status: 400 });
  }

  if (file.size > MAX_SIZE) {
    return NextResponse.json({ error: "File too large (max 10MB)." }, { status: 400 });
  }

  const safeName = (file.name || "file").replace(/[^\w.\- ()\[\]]+/g, "_").slice(0, 120);
  const mimeType = file.type || "application/octet-stream";
  const buffer = Buffer.from(await file.arrayBuffer());

  const attachment = await prisma.attachment.create({
    data: {
      name: safeName,
      size: file.size,
      mimeType,
      taskId: id,
      uploaderId: session.userId,
    },
    include: { uploader: { select: { id: true, name: true, email: true, avatar: true } } },
  });

  try {
    await putStoredFile(`attachments/${attachment.id}`, buffer, mimeType);
  } catch (err) {
    await prisma.attachment.delete({ where: { id: attachment.id } }).catch(() => {});
    console.error("Attachment upload failed:", err);
    if (err instanceof StorageUnavailableError) {
      return NextResponse.json(
        { error: "Couldn't reach storage — check your connection and try again." },
        { status: 502 }
      );
    }
    return NextResponse.json({ error: "Failed to upload file." }, { status: 500 });
  }

  await logActivity({
    taskId: id,
    actorId: session.userId,
    type: ACTIVITY_TYPES.ATTACHMENT_ADDED,
    data: { attachmentId: attachment.id, name: safeName, size: file.size },
  });

  notifyBoard(result.task.boardId, session.userId, {
    taskId: id,
    attachmentId: attachment.id,
  });

  return NextResponse.json({ success: true, attachment });
}
