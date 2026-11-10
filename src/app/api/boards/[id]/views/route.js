import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";

async function authorizeBoard(session, boardId) {
  const board = await prisma.board.findUnique({
    where: { id: boardId },
    select: {
      id: true,
      workspace: {
        select: {
          userId: true,
          members: {
            where: { userId: session.userId, status: "active" },
            select: { role: true },
          },
        },
      },
    },
  });
  if (!board) return { error: { status: 404, message: "Not found." } };
  const ws = board.workspace;
  const isOwner = ws.userId === session.userId;
  const isMember = ws.members.length > 0;
  if (!isOwner && !isMember) return { error: { status: 403, message: "Unauthorized." } };
  return { board };
}

export async function GET(request, { params }) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const auth = await authorizeBoard(session, id);
  if (auth.error) {
    return NextResponse.json({ error: auth.error.message }, { status: auth.error.status });
  }

  const views = await prisma.savedView.findMany({
    where: { boardId: id, userId: session.userId },
    orderBy: { updatedAt: "desc" },
    select: { id: true, name: true, filters: true, updatedAt: true },
  });
  return NextResponse.json({ views });
}

export async function POST(request, { params }) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const auth = await authorizeBoard(session, id);
  if (auth.error) {
    return NextResponse.json({ error: auth.error.message }, { status: auth.error.status });
  }

  const body = await request.json();
  const name = (body.name || "").trim();
  const filters = body.filters || {};
  if (!name) {
    return NextResponse.json({ error: "Name your view." }, { status: 400 });
  }
  if (name.length > 50) {
    return NextResponse.json({ error: "Name is too long (max 50 characters)." }, { status: 400 });
  }

  try {
    const view = await prisma.savedView.create({
      data: { name, boardId: id, userId: session.userId, filters },
      select: { id: true, name: true, filters: true, updatedAt: true },
    });
    return NextResponse.json({ view });
  } catch (e) {
    if (e?.code === "P2002") {
      return NextResponse.json(
        { error: `You already have a view named "${name}".` },
        { status: 400 }
      );
    }
    throw e;
  }
}
