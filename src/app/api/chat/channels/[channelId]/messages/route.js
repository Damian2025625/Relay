import { NextResponse } from "next/server";
import crypto from "crypto";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getAccess } from "@/lib/permissions";
import pusher from "@/lib/pusher";
import { notify } from "@/lib/notify";
import { putStoredFile, StorageUnavailableError } from "@/lib/storage";

const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024; // 10 MB

const USER_SELECT = {
  id: true,
  name: true,
  email: true,
  avatar: true,
};

async function loadAuthorizedChannel(channelId, userId) {
  const channel = await prisma.chatChannel.findUnique({
    where: { id: channelId },
    include: { members: true },
  });
  if (!channel) return { error: "Channel not found", status: 404 };

  const access = await getAccess(channel.workspaceId, userId);
  if (!access) return { error: "Forbidden", status: 403 };

  if (channel.type === "dm" && !channel.members.some((m) => m.userId === userId)) {
    return { error: "Forbidden", status: 403 };
  }

  return { channel };
}

export async function GET(request, context) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { channelId } = await context.params;
  const auth = await loadAuthorizedChannel(channelId, session.userId);
  if (auth.error) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const { searchParams } = new URL(request.url);
    const limit = Math.min(Math.max(Number(searchParams.get("limit") || 80), 1), 100);

    const messagesDesc = await prisma.chatMessage.findMany({
      where: { channelId },
      include: { sender: { select: USER_SELECT } },
      orderBy: { createdAt: "desc" },
      take: limit,
    });

    await prisma.chatMember.upsert({
      where: { channelId_userId: { channelId, userId: session.userId } },
      update: { lastReadAt: new Date() },
      create: { channelId, userId: session.userId, lastReadAt: new Date() },
    });

    return NextResponse.json({ messages: messagesDesc.reverse() });
  } catch (err) {
    console.error("Chat messages GET error:", err);
    return NextResponse.json({ error: "Failed to load messages" }, { status: 500 });
  }
}

export async function POST(request, context) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { channelId } = await context.params;
  const auth = await loadAuthorizedChannel(channelId, session.userId);
  if (auth.error) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { channel } = auth;

  try {
    let text = "";
    let taskId = null;
    let file = null;

    const contentType = request.headers.get("content-type") || "";
    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      text = String(formData.get("body") || "");
      const rawTaskId = formData.get("taskId");
      taskId = rawTaskId ? String(rawTaskId) : null;
      const maybeFile = formData.get("file");
      if (maybeFile && typeof maybeFile === "object" && "arrayBuffer" in maybeFile && maybeFile.size > 0) {
        file = maybeFile;
      }
    } else {
      const json = await request.json().catch(() => ({}));
      text = String(json?.body || "");
      taskId = json?.taskId ? String(json.taskId) : null;
    }

    const trimmed = text.trim();
    if (!trimmed && !file && !taskId) {
      return NextResponse.json({ error: "Message cannot be empty" }, { status: 400 });
    }

    let attachmentData = {};
    if (file) {
      if (file.size > MAX_ATTACHMENT_BYTES) {
        return NextResponse.json({ error: "File exceeds 10 MB limit" }, { status: 400 });
      }
      const buffer = Buffer.from(await file.arrayBuffer());
      const safeName = (file.name || "attachment").replace(/[^a-zA-Z0-9._-]/g, "_");
      const key = `chat/${channel.workspaceId}/${channel.id}/${crypto.randomUUID()}-${safeName}`;
      const mime = file.type || "application/octet-stream";
      await putStoredFile(key, buffer, mime);
      attachmentData = {
        attachmentName: file.name || safeName,
        attachmentMime: mime,
        attachmentSize: buffer.length,
        attachmentKey: key,
      };
    }

    let resolvedTaskTitle = null;
    let resolvedTaskId = null;
    if (taskId) {
      const task = await prisma.task.findFirst({
        where: { id: taskId, column: { board: { workspaceId: channel.workspaceId } } },
        select: { id: true, title: true },
      });
      if (task) {
        resolvedTaskId = task.id;
        resolvedTaskTitle = task.title;
      }
    }

    const message = await prisma.chatMessage.create({
      data: {
        channelId: channel.id,
        senderId: session.userId,
        body: trimmed,
        taskId: resolvedTaskId,
        taskTitle: resolvedTaskTitle,
        ...attachmentData,
      },
      include: { sender: { select: USER_SELECT } },
    });

    await Promise.all([
      prisma.chatChannel.update({
        where: { id: channel.id },
        data: { updatedAt: new Date() },
      }),
      prisma.chatMember.upsert({
        where: { channelId_userId: { channelId: channel.id, userId: session.userId } },
        update: { lastReadAt: new Date() },
        create: { channelId: channel.id, userId: session.userId, lastReadAt: new Date() },
      }),
    ]);

    if (channel.type === "group") {
      pusher
        .trigger(`private-workspace-${channel.workspaceId}`, "chat:message", {
          channelId: channel.id,
          message,
        })
        .catch((err) => console.error("Pusher group chat error:", err?.message || err));
    } else {
      for (const member of channel.members) {
        pusher
          .trigger(`private-user-${member.userId}`, "chat:message", {
            channelId: channel.id,
            message,
          })
          .catch((err) => console.error("Pusher DM error:", err?.message || err));

        if (member.userId !== session.userId) {
          const preview = trimmed
            ? trimmed.slice(0, 100)
            : message.attachmentName
              ? `Sent attachment: ${message.attachmentName}`
              : resolvedTaskTitle
                ? `Shared task: ${resolvedTaskTitle}`
                : "Sent you a message";
          notify(member.userId, {
            type: "chat_dm",
            taskId: resolvedTaskId,
            actorId: session.userId,
            data: {
              channelId: channel.id,
              workspaceId: channel.workspaceId,
              preview,
            },
          }).catch(() => {});
        }
      }
    }

    return NextResponse.json({ message }, { status: 201 });
  } catch (err) {
    console.error("Chat messages POST error:", err);
    if (err instanceof StorageUnavailableError) {
      return NextResponse.json(
        { error: "Couldn't reach storage — check your connection and try again." },
        { status: 502 }
      );
    }
    return NextResponse.json({ error: "Failed to send message" }, { status: 500 });
  }
}
