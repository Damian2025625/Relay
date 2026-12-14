import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getAccess } from "@/lib/permissions";

const USER_SELECT = {
  id: true,
  name: true,
  email: true,
  avatar: true,
};

async function getWorkspaceUsers(workspaceId) {
  const workspace = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    select: {
      userId: true,
      user: { select: USER_SELECT },
      members: {
        where: { status: "active" },
        select: {
          role: true,
          user: { select: USER_SELECT },
        },
      },
    },
  });
  if (!workspace) return [];

  const map = new Map();
  if (workspace.user) {
    map.set(workspace.user.id, { ...workspace.user, role: "owner" });
  }
  for (const m of workspace.members) {
    if (m.user && !map.has(m.user.id)) {
      map.set(m.user.id, { ...m.user, role: m.role });
    }
  }
  return Array.from(map.values());
}

async function ensureGeneralChannel(workspaceId, userId) {
  let general = await prisma.chatChannel.findFirst({
    where: { workspaceId, type: "group", name: "general" },
  });
  if (!general) {
    general = await prisma.chatChannel.create({
      data: {
        workspaceId,
        type: "group",
        name: "general",
      },
    });
  }
  await prisma.chatMember.upsert({
    where: { channelId_userId: { channelId: general.id, userId } },
    update: {},
    create: { channelId: general.id, userId },
  });
  return general;
}

export async function GET(request) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const workspaceId = searchParams.get("workspaceId");
  if (!workspaceId) {
    return NextResponse.json({ error: "workspaceId is required" }, { status: 400 });
  }

  const access = await getAccess(workspaceId, session.userId);
  if (!access) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const [general, workspaceUsers, dmChannels, recentTasks] = await Promise.all([
      ensureGeneralChannel(workspaceId, session.userId),
      getWorkspaceUsers(workspaceId),
      prisma.chatChannel.findMany({
        where: {
          workspaceId,
          type: "dm",
          members: { some: { userId: session.userId } },
        },
        include: {
          members: {
            include: { user: { select: USER_SELECT } },
          },
          messages: {
            orderBy: { createdAt: "desc" },
            take: 1,
            include: { sender: { select: USER_SELECT } },
          },
        },
        orderBy: { updatedAt: "desc" },
      }),
      prisma.task.findMany({
        where: {
          column: { board: { workspaceId } },
        },
        select: {
          id: true,
          title: true,
          column: {
            select: {
              boardId: true,
              board: { select: { name: true } },
            },
          },
        },
        orderBy: { updatedAt: "desc" },
        take: 40,
      }),
    ]);

    const generalWithDetails = await prisma.chatChannel.findUnique({
      where: { id: general.id },
      include: {
        members: { where: { userId: session.userId } },
        messages: {
          orderBy: { createdAt: "desc" },
          take: 1,
          include: { sender: { select: USER_SELECT } },
        },
      },
    });

    const generalMember = generalWithDetails?.members?.[0];
    const generalUnread = generalMember
      ? await prisma.chatMessage.count({
          where: {
            channelId: general.id,
            senderId: { not: session.userId },
            createdAt: { gt: generalMember.lastReadAt },
          },
        })
      : 0;

    const dmList = await Promise.all(
      dmChannels.map(async (ch) => {
        const myMember = ch.members.find((m) => m.userId === session.userId);
        const otherMember = ch.members.find((m) => m.userId !== session.userId) || myMember;
        const unreadCount = myMember
          ? await prisma.chatMessage.count({
              where: {
                channelId: ch.id,
                senderId: { not: session.userId },
                createdAt: { gt: myMember.lastReadAt },
              },
            })
          : 0;

        return {
          id: ch.id,
          type: "dm",
          name: otherMember?.user?.name || otherMember?.user?.email || "Teammate",
          peer: otherMember?.user || null,
          lastMessage: ch.messages[0] || null,
          unreadCount,
          updatedAt: ch.updatedAt,
        };
      })
    );

    const channels = [
      {
        id: general.id,
        type: "group",
        name: "general",
        peer: null,
        lastMessage: generalWithDetails?.messages?.[0] || null,
        unreadCount: generalUnread,
        updatedAt: generalWithDetails?.updatedAt || general.updatedAt,
      },
      ...dmList,
    ];

    return NextResponse.json({
      channels,
      members: workspaceUsers,
      tasks: recentTasks.map((t) => ({
        id: t.id,
        title: t.title,
        boardId: t.column?.boardId || null,
        boardName: t.column?.board?.name || "Board",
      })),
    });
  } catch (err) {
    console.error("Chat channels GET error:", err);
    return NextResponse.json({ error: "Failed to load chat channels" }, { status: 500 });
  }
}

export async function POST(request) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const { workspaceId, targetUserId } = body || {};
  if (!workspaceId || !targetUserId) {
    return NextResponse.json({ error: "workspaceId and targetUserId are required" }, { status: 400 });
  }

  if (targetUserId === session.userId) {
    return NextResponse.json({ error: "Cannot start a direct message with yourself" }, { status: 400 });
  }

  const [myAccess, targetAccess] = await Promise.all([
    getAccess(workspaceId, session.userId),
    getAccess(workspaceId, targetUserId),
  ]);

  if (!myAccess || !targetAccess) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const dmKey = [session.userId, targetUserId].sort().join(":");
    let channel = await prisma.chatChannel.findUnique({
      where: { workspaceId_dmKey: { workspaceId, dmKey } },
      include: {
        members: { include: { user: { select: USER_SELECT } } },
        messages: {
          orderBy: { createdAt: "desc" },
          take: 1,
          include: { sender: { select: USER_SELECT } },
        },
      },
    });

    if (!channel) {
      channel = await prisma.chatChannel.create({
        data: {
          workspaceId,
          type: "dm",
          dmKey,
          members: {
            create: [{ userId: session.userId }, { userId: targetUserId }],
          },
        },
        include: {
          members: { include: { user: { select: USER_SELECT } } },
          messages: {
            orderBy: { createdAt: "desc" },
            take: 1,
            include: { sender: { select: USER_SELECT } },
          },
        },
      });
    }

    const otherMember = channel.members.find((m) => m.userId !== session.userId);
    return NextResponse.json({
      channel: {
        id: channel.id,
        type: "dm",
        name: otherMember?.user?.name || otherMember?.user?.email || "Teammate",
        peer: otherMember?.user || null,
        lastMessage: channel.messages[0] || null,
        unreadCount: 0,
        updatedAt: channel.updatedAt,
      },
    });
  } catch (err) {
    console.error("Chat DM create error:", err);
    return NextResponse.json({ error: "Failed to create direct message" }, { status: 500 });
  }
}
