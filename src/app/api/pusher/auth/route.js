import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getAccess } from "@/lib/permissions";
import pusher from "@/lib/pusher";

export async function POST(request) {
  const session = await getSession(request);
  if (!session) {
    return new NextResponse("Unauthorized", { status: 401 });
  }

  const formData = await request.formData();
  const socketId = formData.get("socket_id");
  const channelName = formData.get("channel_name");

  if (!socketId || !channelName) {
    return new NextResponse("Missing socket_id or channel_name", { status: 400 });
  }

  // private-board-{id}
  if (channelName.startsWith("private-board-")) {
    const boardId = channelName.slice("private-board-".length);
    const board = await prisma.board.findUnique({
      where: { id: boardId },
      select: { workspaceId: true },
    });
    if (!board) {
      return new NextResponse("Forbidden", { status: 403 });
    }
    const access = await getAccess(board.workspaceId, session.userId);
    if (!access) {
      return new NextResponse("Forbidden", { status: 403 });
    }
    const auth = pusher.authorizeChannel(socketId, channelName);
    return NextResponse.json(auth);
  }

  // private-workspace-{id}
  if (channelName.startsWith("private-workspace-")) {
    const workspaceId = channelName.slice("private-workspace-".length);
    const access = await getAccess(workspaceId, session.userId);
    if (!access) {
      return new NextResponse("Forbidden", { status: 403 });
    }
    const auth = pusher.authorizeChannel(socketId, channelName);
    return NextResponse.json(auth);
  }

  // private-user-{id} — a user may only subscribe to their own channel
  if (channelName.startsWith("private-user-")) {
    const userId = channelName.slice("private-user-".length);
    if (userId !== session.userId) {
      return new NextResponse("Forbidden", { status: 403 });
    }
    const auth = pusher.authorizeChannel(socketId, channelName);
    return NextResponse.json(auth);
  }

  // presence-board-{id} — board membership required, user identity attached
  if (channelName.startsWith("presence-board-")) {
    const boardId = channelName.slice("presence-board-".length);
    const board = await prisma.board.findUnique({
      where: { id: boardId },
      select: { workspaceId: true },
    });
    if (!board) return new NextResponse("Forbidden", { status: 403 });
    const access = await getAccess(board.workspaceId, session.userId);
    if (!access) return new NextResponse("Forbidden", { status: 403 });

    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { id: true, name: true, email: true, avatar: true },
    });
    // The pusher SDK stringifies this object into channel_data itself.
    const auth = pusher.authorizeChannel(socketId, channelName, {
      user_id: user.id,
      user_info: {
        name: user.name || user.email,
        email: user.email,
        avatar: user.avatar,
      },
    });
    return NextResponse.json(auth);
  }

  return new NextResponse("Forbidden", { status: 403 });
}
