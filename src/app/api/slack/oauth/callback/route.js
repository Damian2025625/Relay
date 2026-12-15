import { NextResponse } from "next/server";
import { jwtVerify } from "jose";
import { timingSafeEqual } from "node:crypto";
import prisma from "@/lib/prisma";
import { getSession, jwtSecret } from "@/lib/auth";

const OAUTH_STATE_COOKIE = "relay_oauth_slack";
const OAUTH_COOKIE_PATH = "/api/slack/oauth";
const DEFAULT_EVENTS = ["task_assigned", "comment_added", "due_soon"];

function safeEqual(a, b) {
  const bufA = Buffer.from(String(a));
  const bufB = Buffer.from(String(b));
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const error = searchParams.get("error");

  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(
    /\/+$/,
    ""
  );

  const respond = (reason) => {
    const response = NextResponse.redirect(
      `${appUrl}/dashboard/settings/integrations?slack=${reason}`
    );
    response.cookies.set(OAUTH_STATE_COOKIE, "", {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 0,
      path: OAUTH_COOKIE_PATH,
    });
    return response;
  };

  if (error || !code || !state) {
    return respond("denied");
  }

  const session = await getSession(request);
  const nonce = request.cookies.get(OAUTH_STATE_COOKIE)?.value;
  if (!session || !nonce) {
    return respond("bad_state");
  }

  let stateData;
  try {
    const verified = await jwtVerify(state, new TextEncoder().encode(jwtSecret()));
    stateData = verified.payload;
  } catch {
    return respond("bad_state");
  }

  const { workspaceId, redirectUri } = stateData || {};
  if (!workspaceId || !stateData.userId || !stateData.nonce || !redirectUri) {
    return respond("bad_state");
  }
  if (!safeEqual(stateData.nonce, nonce) || stateData.userId !== session.userId) {
    return respond("bad_state");
  }

  const member = await prisma.member.findFirst({
    where: {
      workspaceId,
      userId: session.userId,
      status: "active",
      role: { in: ["owner", "admin"] },
    },
  });
  const workspace = await prisma.workspace.findUnique({ where: { id: workspaceId } });
  if (!member && workspace?.userId !== session.userId) {
    return respond("bad_state");
  }

  try {
    const tokenRes = await fetch("https://slack.com/api/oauth.v2.access", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: process.env.SLACK_CLIENT_ID || "",
        client_secret: process.env.SLACK_CLIENT_SECRET || "",
        redirect_uri: redirectUri,
        code,
      }),
    });

    const tokenData = await tokenRes.json().catch(() => ({}));
    if (!tokenRes.ok || !tokenData.ok || !tokenData.incoming_webhook?.url) {
      console.error("Slack OAuth token exchange failed:", tokenData);
      return respond("token_failed");
    }

    const existing = await prisma.integration.findUnique({
      where: { workspaceId },
      select: { slackEvents: true },
    });
    const eventsToUse =
      Array.isArray(existing?.slackEvents) && existing.slackEvents.length > 0
        ? existing.slackEvents
        : DEFAULT_EVENTS;

    await prisma.integration.upsert({
      where: { workspaceId },
      update: {
        slackWebhookUrl: tokenData.incoming_webhook.url,
        slackTeamName: tokenData.team?.name || null,
        slackChannel: tokenData.incoming_webhook.channel || null,
        slackEnabled: true,
        slackEvents: eventsToUse,
      },
      create: {
        workspaceId,
        slackWebhookUrl: tokenData.incoming_webhook.url,
        slackTeamName: tokenData.team?.name || null,
        slackChannel: tokenData.incoming_webhook.channel || null,
        slackEnabled: true,
        slackEvents: eventsToUse,
      },
    });

    return respond("connected");
  } catch (err) {
    console.error("Slack OAuth callback error:", err);
    return respond("error");
  }
}
