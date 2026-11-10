import { NextResponse } from "next/server";
import { jwtVerify } from "jose";
import prisma from "@/lib/prisma";
import { exchangeCodeForTokens, getAppUrl } from "@/lib/google-calendar";

const secret = new TextEncoder().encode(process.env.JWT_SECRET || "relay-dev-secret-change-in-production");

/* Step 2 of the Google Calendar handshake: swap the code for tokens and store them. */
export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const error = searchParams.get("error");

  const appUrl = getAppUrl();
  const settingsUrl = `${appUrl}/dashboard/settings/integrations`;

  if (error) {
    return NextResponse.redirect(`${settingsUrl}?google=denied`);
  }

  if (!code || !state) {
    return NextResponse.redirect(`${settingsUrl}?google=missing`);
  }

  let payload;
  try {
    ({ payload } = await jwtVerify(state, secret));
  } catch {
    return NextResponse.redirect(`${settingsUrl}?google=badstate`);
  }

  const workspaceId = payload.workspaceId;
  if (!workspaceId) {
    return NextResponse.redirect(`${settingsUrl}?google=badstate`);
  }

  const tokens = await exchangeCodeForTokens(code);
  if (!tokens.ok) {
    console.error("Google token exchange failed:", tokens.error);
    return NextResponse.redirect(`${settingsUrl}?google=error`);
  }

  const existing = await prisma.integration.findUnique({ where: { workspaceId } });

  await prisma.integration.upsert({
    where: { workspaceId },
    create: {
      workspaceId,
      googleAccessToken: tokens.accessToken,
      // Google only sends a refresh token the first time, keep the old one after that
      googleRefreshToken: tokens.refreshToken || existing?.googleRefreshToken || null,
      googleTokenExpiry: tokens.expiry,
      googleCalendarId: existing?.googleCalendarId || "primary",
      googleEnabled: true,
    },
    update: {
      googleAccessToken: tokens.accessToken,
      ...(tokens.refreshToken ? { googleRefreshToken: tokens.refreshToken } : {}),
      googleTokenExpiry: tokens.expiry,
      googleEnabled: true,
    },
  });

  return NextResponse.redirect(`${settingsUrl}?google=connected`);
}
