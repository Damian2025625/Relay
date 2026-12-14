import { NextResponse } from "next/server";
import { readFile, unlink } from "fs/promises";
import path from "path";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { authorizeTask } from "@/lib/task-auth";
import { notifyBoard } from "@/lib/pusher";
import { logActivity, ACTIVITY_TYPES } from "@/lib/activity";
import { getStoredFile, deleteStoredFile } from "@/lib/storage";

const UPLOAD_DIR = path.join(process.cwd(), "uploads");

// Types that will execute code if the browser navigates to them directly.
const ACTIVE_CONTENT = /^(\s*)(text\/html|application\/xhtml\+xml|image\/svg\+xml|text\/xml|application\/xml|text\/javascript|application\/javascript|application\/x-shockwave-flash)(\s*;|$)/i;

function isAttachment(mimeType) {
  return ACTIVE_CONTENT.test(mimeType || "");
}

async function resolveLegacyFile(attachmentId) {
  try {
    const pointer = await readFile(path.join(UPLOAD_DIR, `${attachmentId}.path`), "utf8");
    const stored = pointer.trim();
    if (!stored) return null;
    return await readFile(path.join(UPLOAD_DIR, path.basename(stored)));
  } catch {
    return null;
  }
}

export async function GET(request, { params }) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id, attachmentId } = await params;

  const result = await authorizeTask(session, id, "view");
  if (result.error) {
    return NextResponse.json({ error: result.error.message }, { status: result.error.status });
  }

  const attachment = await prisma.attachment.findUnique({
    where: { id: attachmentId },
  });
  if (!attachment || attachment.taskId !== id) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  const buffer =
    (await getStoredFile(`attachments/${attachment.id}`)) ||
    (await resolveLegacyFile(attachment.id));

  if (!buffer) {
    return NextResponse.json({ error: "File missing." }, { status: 404 });
  }

  const mime = attachment.mimeType || "application/octet-stream";
  const disposition = isAttachment(mime) ? "attachment" : "inline";

  return new Response(buffer, {
    headers: {
      "Content-Type": mime,
      "Content-Length": String(buffer.length),
      "Content-Disposition": `${disposition}; filename="${encodeURIComponent(attachment.name)}"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, max-age=3600",
    },
  });
}

export async function DELETE(request, { params }) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id, attachmentId } = await params;

  const result = await authorizeTask(session, id, "edit");
  if (result.error) {
    return NextResponse.json({ error: result.error.message }, { status: result.error.status });
  }

  const attachment = await prisma.attachment.findUnique({
    where: { id: attachmentId },
  });
  if (!attachment || attachment.taskId !== id) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  await prisma.attachment.delete({ where: { id: attachmentId } });

  await deleteStoredFile(`attachments/${attachmentId}`);
  try {
    const pointer = await readFile(path.join(UPLOAD_DIR, `${attachmentId}.path`), "utf8");
    if (pointer.trim()) {
      unlink(path.join(UPLOAD_DIR, path.basename(pointer.trim()))).catch(() => {});
    }
    unlink(path.join(UPLOAD_DIR, `${attachmentId}.path`)).catch(() => {});
  } catch {}

  await logActivity({
    taskId: id,
    actorId: session.userId,
    type: ACTIVITY_TYPES.ATTACHMENT_REMOVED,
    data: { attachmentId, name: attachment.name },
  });

  notifyBoard(result.task.boardId, session.userId, {
    taskId: id,
    deletedAttachmentId: attachmentId,
  });

  return NextResponse.json({ success: true });
}
