import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getAccess } from "@/lib/permissions";
import { getStoredFile } from "@/lib/storage";

const ACTIVE_CONTENT = new Set([
  "text/html",
  "application/xhtml+xml",
  "image/svg+xml",
  "text/xml",
  "application/xml",
  "application/javascript",
  "text/javascript",
]);

export async function GET(request, context) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { messageId } = await context.params;
  const message = await prisma.chatMessage.findUnique({
    where: { id: messageId },
    include: {
      channel: {
        include: { members: true },
      },
    },
  });

  if (!message || !message.attachmentKey) {
    return NextResponse.json({ error: "Attachment not found" }, { status: 404 });
  }

  const access = await getAccess(message.channel.workspaceId, session.userId);
  if (!access) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  if (
    message.channel.type === "dm" &&
    !message.channel.members.some((m) => m.userId === session.userId)
  ) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const buffer = await getStoredFile(message.attachmentKey);
  if (!buffer) {
    return NextResponse.json({ error: "File not found in storage" }, { status: 404 });
  }

  const { searchParams } = new URL(request.url);
  const forceDownload = searchParams.get("download") === "1";
  const mime = message.attachmentMime || "application/octet-stream";
  const isActive = ACTIVE_CONTENT.has(mime.toLowerCase());
  const dispositionType = forceDownload || isActive ? "attachment" : "inline";
  const safeFilename = (message.attachmentName || "attachment").replace(/["\r\n]/g, "_");

  return new NextResponse(buffer, {
    status: 200,
    headers: {
      "Content-Type": mime,
      "Content-Length": String(buffer.length),
      "Content-Disposition": `${dispositionType}; filename="${safeFilename}"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, max-age=3600",
    },
  });
}
