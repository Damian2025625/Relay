import { NextResponse } from "next/server";
import { readFile, unlink } from "fs/promises";
import { createReadStream } from "fs";
import path from "path";
import { Readable } from "stream";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { authorizeTask } from "@/lib/task-auth";
import { notifyBoard } from "@/lib/pusher";
import { logActivity, ACTIVITY_TYPES } from "@/lib/activity";

const UPLOAD_DIR = path.join(process.cwd(), "uploads");

// Types that will execute code if the browser navigates to them directly.
// Images loaded through <img> are unaffected by the attachment disposition
// (an SVG in <img> never runs scripts), so previews keep working.
const ACTIVE_CONTENT = /^(\s*)(text\/html|application\/xhtml\+xml|image\/svg\+xml|text\/xml|application\/xml|text\/javascript|application\/javascript|application\/x-shockwave-flash)(\s*;|$)/i;

function isAttachment(mimeType) {
  return ACTIVE_CONTENT.test(mimeType || "");
}

async function resolveFilePath(attachment) {
  try {
    const pointer = await readFile(path.join(UPLOAD_DIR, `${attachment.id}.path`), "utf8");
    const stored = pointer.trim();
    if (!stored) return null;
    const p = path.join(UPLOAD_DIR, path.basename(stored));
    return p;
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

  const filePath = await resolveFilePath(attachment);
  if (!filePath) {
    return NextResponse.json({ error: "File missing." }, { status: 404 });
  }

  try {
    const stream = createReadStream(filePath);
    const webStream = Readable.toWeb(stream);
    const mime = attachment.mimeType || "application/octet-stream";
    // HTML/SVG/XML uploads would otherwise be served inline from the app's own
    // origin and run as the reader. Force a download for those, and always
    // disable MIME sniffing so an unnamed/odd type can't be guessed as HTML.
    const disposition = isAttachment(mime) ? "attachment" : "inline";
    return new Response(webStream, {
      headers: {
        "Content-Type": mime,
        "Content-Length": String(attachment.size),
        "Content-Disposition": `${disposition}; filename="${encodeURIComponent(attachment.name)}"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch {
    return NextResponse.json({ error: "File missing." }, { status: 404 });
  }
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

  const filePath = await resolveFilePath(attachment);
  await prisma.attachment.delete({ where: { id: attachmentId } });

  if (filePath) {
    unlink(filePath).catch(() => {});
  }
  unlink(path.join(UPLOAD_DIR, `${attachmentId}.path`)).catch(() => {});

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
