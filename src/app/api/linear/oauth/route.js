import { NextResponse } from "next/server";
import { SignJWT } from "jose";
import { getSession, jwtSecret } from "@/lib/auth";
import prisma from "@/lib/prisma";

const OAUTH_STATE_COOKIE = "relay_oauth_linear";
const OAUTH_COOKIE_PATH = "/api/linear/oauth";

// The redirect URI comes from configuration only, never from request
// headers: a client-controlled Host must not influence the OAuth flow.
function getRedirectUri() {
  if (process.env.LINEAR_AUTH_REDIRECT_URI) return process.env.LINEAR_AUTH_REDIRECT_URI;
  const base = process.env.NEXT_PUBLIC_APP_URL;
  if (base) return `${base.replace(/\/+$/, "")}/api/linear/oauth/callback`;
  if (process.env.NODE_ENV !== "production") return "http://localhost:3000/api/linear/oauth/callback";
  return null;
}

export async function GET(request) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const workspaceId = searchParams.get("workspaceId");
  if (!workspaceId) {
    return NextResponse.json({ error: "workspaceId is required." }, { status: 400 });
  }

  const member = await prisma.member.findFirst({
    where: { workspaceId, userId: session.userId, status: "active", role: { in: ["owner", "admin"] } },
  });
  const workspace = await prisma.workspace.findUnique({ where: { id: workspaceId } });
  if (!member && workspace?.userId !== session.userId) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  const clientId = process.env.LINEAR_CLIENT_ID;
  if (!clientId) {
    return NextResponse.json({ error: "LINEAR_CLIENT_ID is not configured in server environment." }, { status: 503 });
  }

  const redirectUri = getRedirectUri();
  if (!redirectUri) {
    return NextResponse.json(
      { error: "NEXT_PUBLIC_APP_URL is not configured in server environment." },
      { status: 503 }
    );
  }

  // Random nonce carried inside the signed state and echoed in an httpOnly
  // cookie: the callback can then prove the response came back to the same
  // browser that started the flow (blocks account-linking CSRF).
  const nonce = crypto.randomUUID();
  const state = await new SignJWT({ workspaceId, userId: session.userId, redirectUri, nonce })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("15m")
    .sign(new TextEncoder().encode(jwtSecret()));

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "read,write,comments:create",
    state,
  });

  const response = NextResponse.redirect(`https://linear.app/oauth/authorize?${params.toString()}`);
  response.cookies.set(OAUTH_STATE_COOKIE, nonce, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 15,
    path: OAUTH_COOKIE_PATH,
  });
  return response;
}
