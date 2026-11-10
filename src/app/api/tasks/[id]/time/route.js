import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { authorizeTask } from "@/lib/task-auth";

/* Time tracking for a task.
   GET    -> entries + total tracked minutes
   POST   -> { action: "start" | "stop" | "log" | "delete", ... } */

function minutesBetween(start, end) {
  return Math.max(0, Math.round((end.getTime() - start.getTime()) / 60000));
}

export async function GET(request, { params }) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const auth = await authorizeTask(session, id, "view");
  if (auth.error) {
    return NextResponse.json({ error: auth.error.message }, { status: auth.error.status });
  }

  const entries = await prisma.timeEntry.findMany({
    where: { taskId: id },
    orderBy: { startedAt: "desc" },
    include: { user: { select: { id: true, name: true, email: true, avatar: true } } },
  });

  const totalMinutes = entries.reduce((sum, e) => sum + (e.minutes || 0), 0);
  const running = entries.find((e) => !e.endedAt) || null;

  return NextResponse.json({ entries, totalMinutes, running });
}

export async function POST(request, { params }) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const auth = await authorizeTask(session, id, "edit");
  if (auth.error) {
    return NextResponse.json({ error: auth.error.message }, { status: auth.error.status });
  }

  const body = await request.json().catch(() => ({}));
  const action = body.action || "log";

  try {
    if (action === "start") {
      // Only one running timer per task
      const existing = await prisma.timeEntry.findFirst({
        where: { taskId: id, endedAt: null },
      });
      if (existing) {
        return NextResponse.json({ error: "A timer is already running for this task." }, { status: 409 });
      }

      const entry = await prisma.timeEntry.create({
        data: {
          taskId: id,
          userId: session.userId,
          minutes: 0,
          startedAt: new Date(),
          note: typeof body.note === "string" ? body.note.trim() || null : null,
        },
        include: { user: { select: { id: true, name: true, email: true, avatar: true } } },
      });
      return NextResponse.json({ entry }, { status: 201 });
    }

    if (action === "stop") {
      const entryId = body.entryId;
      const where = entryId ? { id: entryId, taskId: id } : { taskId: id, endedAt: null };
      const entry = await prisma.timeEntry.findFirst({ where });
      if (!entry) {
        return NextResponse.json({ error: "No running timer found." }, { status: 404 });
      }
      if (entry.userId !== session.userId) {
        return NextResponse.json({ error: "You can only stop your own timer." }, { status: 403 });
      }

      const endedAt = new Date();
      const minutes = minutesBetween(new Date(entry.startedAt), endedAt);
      const updated = await prisma.timeEntry.update({
        where: { id: entry.id },
        data: { endedAt, minutes },
        include: { user: { select: { id: true, name: true, email: true, avatar: true } } },
      });
      return NextResponse.json({ entry: updated });
    }

    if (action === "log") {
      const minutes = Math.max(0, Math.round(Number(body.minutes) || 0));
      if (minutes <= 0) {
        return NextResponse.json({ error: "Enter a number of minutes." }, { status: 400 });
      }
      const now = new Date();
      const entry = await prisma.timeEntry.create({
        data: {
          taskId: id,
          userId: session.userId,
          minutes,
          startedAt: body.startedAt ? new Date(body.startedAt) : now,
          endedAt: now,
          note: typeof body.note === "string" ? body.note.trim() || null : null,
        },
        include: { user: { select: { id: true, name: true, email: true, avatar: true } } },
      });
      return NextResponse.json({ entry }, { status: 201 });
    }

    if (action === "delete") {
      const entryId = body.entryId;
      if (!entryId) return NextResponse.json({ error: "entryId is required" }, { status: 400 });
      const entry = await prisma.timeEntry.findFirst({ where: { id: entryId, taskId: id } });
      if (!entry) return NextResponse.json({ error: "Entry not found" }, { status: 404 });
      if (entry.userId !== session.userId && auth.role === "viewer") {
        return NextResponse.json({ error: "Not allowed" }, { status: 403 });
      }
      await prisma.timeEntry.delete({ where: { id: entryId } });
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (error) {
    console.error("Time tracking error:", error);
    return NextResponse.json({ error: "Failed to update time tracking." }, { status: 500 });
  }
}
