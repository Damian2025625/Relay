import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { detectProvider, testWebhook, WEBHOOK_EVENT_KEYS } from "@/lib/webhooks";

/* Workspace level integrations: outgoing webhooks (Slack / Teams) and Google Calendar. */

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
  return { session, workspace };
}

export async function GET(request, { params }) {
  const { id: workspaceId } = await params;
  const auth = await requireAdmin(request, workspaceId);
  if (auth.error) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const integration = await prisma.integration.findUnique({ where: { workspaceId } });
  if (!integration) {
    return NextResponse.json({
      webhook: { configured: false, enabled: false, provider: null, events: [], url: "", teamName: null, channel: null, oauthConfigured: Boolean(process.env.SLACK_CLIENT_ID && process.env.SLACK_CLIENT_SECRET) },
      google: { connected: false, enabled: false, calendarId: "primary" },
    });
  }

  return NextResponse.json({
    webhook: {
      configured: !!integration.slackWebhookUrl,
      enabled: integration.slackEnabled,
      provider: detectProvider(integration.slackWebhookUrl),
      events: Array.isArray(integration.slackEvents) ? integration.slackEvents : [],
      url: integration.slackWebhookUrl || "",
      teamName: integration.slackTeamName || null,
      channel: integration.slackChannel || null,
      oauthConfigured: Boolean(process.env.SLACK_CLIENT_ID && process.env.SLACK_CLIENT_SECRET),
    },
    google: {
      connected: !!integration.googleAccessToken,
      enabled: integration.googleEnabled,
      calendarId: integration.googleCalendarId || "primary",
    },
  });
}

export async function PUT(request, { params }) {
  const { id: workspaceId } = await params;
  const auth = await requireAdmin(request, workspaceId);
  if (auth.error) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const body = await request.json().catch(() => ({}));
  const data = {};

  if (typeof body.webhookUrl === "string") {
    const url = body.webhookUrl.trim();
    if (url) {
      // Only allow http(s) so the server never makes a request to a local file
      if (!/^https?:\/\//i.test(url)) {
        return NextResponse.json({ error: "The webhook URL must start with http:// or https://" }, { status: 400 });
      }
      data.slackWebhookUrl = url;
      data.slackTeamName = null;
      data.slackChannel = null;
    } else {
      data.slackWebhookUrl = null;
      data.slackTeamName = null;
      data.slackChannel = null;
    }
  }

  if (typeof body.enabled === "boolean") data.slackEnabled = body.enabled;

  if (Array.isArray(body.events)) {
    data.slackEvents = body.events.filter((e) => WEBHOOK_EVENT_KEYS.includes(e));
  }

  if (typeof body.googleEnabled === "boolean") data.googleEnabled = body.googleEnabled;

  if (typeof body.calendarId === "string" && body.calendarId.trim()) {
    data.googleCalendarId = body.calendarId.trim();
  }

  const integration = await prisma.integration.upsert({
    where: { workspaceId },
    create: { workspaceId, ...data },
    update: data,
  });

  return NextResponse.json({
    ok: true,
    webhook: {
      configured: !!integration.slackWebhookUrl,
      enabled: integration.slackEnabled,
      provider: detectProvider(integration.slackWebhookUrl),
      events: Array.isArray(integration.slackEvents) ? integration.slackEvents : [],
      url: integration.slackWebhookUrl || "",
      teamName: integration.slackTeamName || null,
      channel: integration.slackChannel || null,
      oauthConfigured: Boolean(process.env.SLACK_CLIENT_ID && process.env.SLACK_CLIENT_SECRET),
    },
    google: {
      connected: !!integration.googleAccessToken,
      enabled: integration.googleEnabled,
      calendarId: integration.googleCalendarId || "primary",
    },
  });
}

export async function POST(request, { params }) {
  const { id: workspaceId } = await params;
  const auth = await requireAdmin(request, workspaceId);
  if (auth.error) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const body = await request.json().catch(() => ({}));
  if (body.action !== "test") {
    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  }

  const integration = await prisma.integration.findUnique({ where: { workspaceId } });
  if (!integration?.slackWebhookUrl) {
    return NextResponse.json({ error: "Add a webhook URL first." }, { status: 400 });
  }

  const result = await testWebhook(integration.slackWebhookUrl);
  if (!result.ok) {
    return NextResponse.json({ error: result.error || "The webhook did not accept the test message." }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}

export async function DELETE(request, { params }) {
  const { id: workspaceId } = await params;
  const auth = await requireAdmin(request, workspaceId);
  if (auth.error) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const { searchParams } = new URL(request.url);
  const target = searchParams.get("target");

  if (target === "google") {
    await prisma.integration.updateMany({
      where: { workspaceId },
      data: {
        googleAccessToken: null,
        googleRefreshToken: null,
        googleTokenExpiry: null,
        googleEnabled: false,
      },
    });
    await prisma.calendarEventLink.deleteMany({ where: { workspaceId } });
    return NextResponse.json({ ok: true, disconnected: "google" });
  }

  await prisma.integration.updateMany({
    where: { workspaceId },
    data: {
      slackWebhookUrl: null,
      slackTeamName: null,
      slackChannel: null,
      slackEnabled: false,
      slackEvents: [],
    },
  });
  return NextResponse.json({ ok: true, disconnected: "webhook" });
}
