import { NextResponse } from "next/server";
import { SignJWT } from "jose";
import { getSession } from "@/lib/auth";
import prisma from "@/lib/prisma";

function getSecret() {
  const secret = process.env.JWT_SECRET || "relay-dev-secret-change-in-production";
  return new TextEncoder().encode(secret);
}

function getRedirectUri(request) {
  if (process.env.LINEAR_AUTH_REDIRECT_URI) return process.env.LINEAR_AUTH_REDIRECT_URI;
  if (process.env.NEXT_PUBLIC_APP_URL) return `${process.env.NEXT_PUBLIC_APP_URL}/api/linear/oauth/callback`;
  const host = request.headers.get("host") || "localhost:3000";
  const proto = request.headers.get("x-forwarded-proto") || "http";
  return `${proto}://${host}/api/linear/oauth/callback`;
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

  const redirectUri = getRedirectUri(request);
  const state = await new SignJWT({ workspaceId, userId: session.userId, redirectUri })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("15m")
    .sign(getSecret());

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "read,write,comments:create",
    state,
  });

  return NextResponse.redirect(`https://linear.app/oauth/authorize?${params.toString()}`);
}
