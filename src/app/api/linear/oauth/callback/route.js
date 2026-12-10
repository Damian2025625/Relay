import { NextResponse } from "next/server";
import { jwtVerify } from "jose";
import { timingSafeEqual } from "node:crypto";
import prisma from "@/lib/prisma";
import { getSession, jwtSecret } from "@/lib/auth";
import { listLinearTeams } from "@/lib/linear";
import { resolveLinearTargetBoard } from "@/lib/linear-sync";

const OAUTH_STATE_COOKIE = "relay_oauth_linear";
const OAUTH_COOKIE_PATH = "/api/linear/oauth";

// Constant-time nonce compare; a length mismatch fails closed.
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

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

  // Every exit path clears the one-shot nonce cookie.
  const respond = (reason) => {
    const response = NextResponse.redirect(`${appUrl}/dashboard/settings/workspace?linear=${reason}`);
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

  // Bind the callback to the browser that started the flow (nonce cookie)
  // and to the signed-in user who requested it (session). Without this, a
  // hand-fed authorize URL would store the victim's Linear token in the
  // attacker's workspace (account-linking CSRF).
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
  if (!workspaceId) {
    return respond("missing_workspace");
  }
  if (!stateData.userId || !stateData.nonce || !redirectUri) {
    return respond("bad_state");
  }
  if (!safeEqual(stateData.nonce, nonce) || stateData.userId !== session.userId) {
    return respond("bad_state");
  }

  // Re-check ownership at callback time: the user must still be an
  // owner/admin of the target workspace.
  const member = await prisma.member.findFirst({
    where: { workspaceId, userId: session.userId, status: "active", role: { in: ["owner", "admin"] } },
  });
  const workspace = await prisma.workspace.findUnique({ where: { id: workspaceId } });
  if (!member && workspace?.userId !== session.userId) {
    return respond("bad_state");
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
      return respond("token_failed");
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

    return respond("connected");
  } catch (err) {
    console.error("Linear OAuth callback error:", err);
    return respond("error");
  }
}
