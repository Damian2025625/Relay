import { NextResponse } from "next/server";
import { writeFile, mkdir } from "fs/promises";
import path from "path";
import crypto from "crypto";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { authorizeTask } from "@/lib/task-auth";
import { notifyBoard } from "@/lib/pusher";
import { logActivity, ACTIVITY_TYPES } from "@/lib/activity";

const MAX_SIZE = 10 * 1024 * 1024; // 10MB
const UPLOAD_DIR = path.join(process.cwd(), "uploads");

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
  const ext = path.extname(safeName).toLowerCase();
  const storedName = `${crypto.randomBytes(16).toString("hex")}${ext}`;
  const filePath = path.join(UPLOAD_DIR, storedName);

  await mkdir(UPLOAD_DIR, { recursive: true });
  const buffer = Buffer.from(await file.arrayBuffer());
  await writeFile(filePath, buffer);

  const attachment = await prisma.attachment.create({
    data: {
      name: safeName,
      size: file.size,
      mimeType: file.type || "application/octet-stream",
      taskId: id,
      uploaderId: session.userId,
    },
    include: { uploader: { select: { id: true, name: true, email: true, avatar: true } } },
  });

  // Pointer file maps the attachment row to its random on-disk name
  await writeFile(
    path.join(UPLOAD_DIR, `${attachment.id}.path`),
    storedName,
    "utf8"
  );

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
