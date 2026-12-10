import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { syncWorkspace } from "@/lib/calendar-sync";
import { calendarFetch, getAccessToken, googleIsConfigured } from "@/lib/google-calendar";

async function requireMember(request, workspaceId) {
  const session = await getSession(request);
  if (!session) return { error: "Unauthorized", status: 401 };

  const member = await prisma.member.findFirst({
    where: { workspaceId, userId: session.userId, status: "active" },
  });
  const workspace = await prisma.workspace.findUnique({ where: { id: workspaceId } });
  if (!member && workspace?.userId !== session.userId) {
    return { error: "Forbidden", status: 403 };
  }
  return { session };
}

async function requireAdmin(request, workspaceId) {
  const session = await getSession(request);
  if (!session) return { error: "Unauthorized", status: 401 };

  const member = await prisma.member.findFirst({
    where: { workspaceId, userId: session.userId, status: "active", role: { in: ["owner", "admin"] } },
  });
  const workspace = await prisma.workspace.findUnique({ where: { id: workspaceId } });
  if (!member && workspace?.userId !== session.userId) {
    return { error: "Forbidden", status: 403 };
  }
  return { session };
}

/* GET  -> current sync status and the list of Google calendars to pick from
   POST -> run a two way sync for the workspace (optionally one board) */
export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const workspaceId = searchParams.get("workspaceId");
  if (!workspaceId) return NextResponse.json({ error: "workspaceId is required" }, { status: 400 });

  const auth = await requireAdmin(request, workspaceId);
  if (auth.error) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const integration = await prisma.integration.findUnique({ where: { workspaceId } });
  if (!integration?.googleAccessToken) {
    return NextResponse.json({ connected: false, configured: googleIsConfigured() });
  }

  const linked = await prisma.calendarEventLink.count({ where: { workspaceId } });
  const lastSync = await prisma.calendarEventLink.findFirst({
    where: { workspaceId },
    orderBy: { lastSyncedAt: "desc" },
    select: { lastSyncedAt: true },
  });

  const token = await getAccessToken(integration);
  if (!token.ok) {
    return NextResponse.json({
      connected: false,
      configured: googleIsConfigured(),
      expired: token.expired || false,
      error: token.error,
    });
  }

  let calendars = [];
  const res = await calendarFetch(token.accessToken, "/users/me/calendarList", {
    params: { maxResults: 50 },
  });
  if (res.ok) {
    calendars = (res.data.items || []).map((c) => ({
      id: c.id,
      name: c.summary,
      primary: c.primary || false,
      accessRole: c.accessRole,
    }));
  }

  return NextResponse.json({
    connected: true,
    enabled: integration.googleEnabled,
    calendarId: integration.googleCalendarId || "primary",
    linkedTasks: linked,
    lastSyncedAt: lastSync?.lastSyncedAt || null,
    calendars,
  });
}

export async function POST(request) {
  const body = await request.json().catch(() => ({}));
  const workspaceId = body.workspaceId || new URL(request.url).searchParams.get("workspaceId");
  if (!workspaceId) return NextResponse.json({ error: "workspaceId is required" }, { status: 400 });

  const auth = await requireMember(request, workspaceId);
  if (auth.error) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const result = await syncWorkspace(workspaceId, {
    boardId: body.boardId || null,
    taskId: body.taskId || null,
  });

  if (!result.ok) {
    const status = result.expired ? 401 : 400;
    return NextResponse.json({ error: result.error, expired: result.expired || false }, { status });
  }
  return NextResponse.json(result);
}
