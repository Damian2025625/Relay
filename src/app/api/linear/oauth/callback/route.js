import { NextResponse } from "next/server";
import { jwtVerify } from "jose";
import prisma from "@/lib/prisma";
import { listLinearTeams } from "@/lib/linear";
import { resolveLinearTargetBoard } from "@/lib/linear-sync";

function getSecret() {
  const secret = process.env.JWT_SECRET || "relay-dev-secret-change-in-production";
  return new TextEncoder().encode(secret);
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const error = searchParams.get("error");

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

  if (error || !code || !state) {
    return NextResponse.redirect(`${appUrl}/dashboard/settings/workspace?linear=denied`);
  }

  let stateData;
  try {
    const verified = await jwtVerify(state, getSecret());
    stateData = verified.payload;
  } catch {
    return NextResponse.redirect(`${appUrl}/dashboard/settings/workspace?linear=bad_state`);
  }

  const { workspaceId, redirectUri } = stateData;
  if (!workspaceId) {
    return NextResponse.redirect(`${appUrl}/dashboard/settings/workspace?linear=missing_workspace`);
  }

  try {
    const tokenRes = await fetch("https://api.linear.app/oauth/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        client_id: process.env.LINEAR_CLIENT_ID || "",
        client_secret: process.env.LINEAR_CLIENT_SECRET || "",
        redirect_uri: redirectUri,
        code,
      }),
    });

    const tokenData = await tokenRes.json().catch(() => ({}));
    if (!tokenRes.ok || !tokenData.access_token) {
      console.error("Linear OAuth token exchange failed:", tokenData);
      return NextResponse.redirect(`${appUrl}/dashboard/settings/workspace?linear=token_failed`);
    }

    const accessToken = tokenData.access_token;
    const teams = await listLinearTeams(accessToken).catch(() => []);
    const defaultTeam = teams[0] || { id: "", name: "" };

    const existing = await prisma.linearConnection.findUnique({ where: { workspaceId } });
    const targetBoardId = await resolveLinearTargetBoard(workspaceId, existing?.boardId);

    await prisma.linearConnection.upsert({
      where: { workspaceId },
      update: {
        token: accessToken,
        teamId: existing?.teamId || defaultTeam.id,
        teamName: existing?.teamName || defaultTeam.name,
        ...(targetBoardId && { boardId: targetBoardId }),
      },
      create: {
        workspaceId,
        token: accessToken,
        teamId: defaultTeam.id,
        teamName: defaultTeam.name,
        boardId: targetBoardId,
      },
    });

    return NextResponse.redirect(`${appUrl}/dashboard/settings/workspace?linear=connected`);
  } catch (err) {
    console.error("Linear OAuth callback error:", err);
    return NextResponse.redirect(`${appUrl}/dashboard/settings/workspace?linear=error`);
  }
}
