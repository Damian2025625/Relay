import { NextResponse } from "next/server";
import { SignJWT } from "jose";

function getSecret() {
  const secret = process.env.JWT_SECRET || "relay-dev-secret-change-in-production";
  return new TextEncoder().encode(secret);
}

function getRedirectUri(request) {
  if (process.env.GITHUB_SSO_REDIRECT_URI) return process.env.GITHUB_SSO_REDIRECT_URI;
  if (process.env.NEXT_PUBLIC_APP_URL) return `${process.env.NEXT_PUBLIC_APP_URL}/api/auth/github/callback`;
  const host = request.headers.get("host") || "localhost:3000";
  const proto = request.headers.get("x-forwarded-proto") || "http";
  return `${proto}://${host}/api/auth/github/callback`;
}

export async function GET(request) {
  const clientId = process.env.GITHUB_CLIENT_ID;
  if (!clientId) {
    return NextResponse.json({ error: "GitHub SSO is not configured." }, { status: 503 });
  }

  const redirectUri = getRedirectUri(request);
  const state = await new SignJWT({ redirectUri, nonce: crypto.randomUUID() })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("10m")
    .sign(getSecret());

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    scope: "read:user user:email",
    state,
  });

  return NextResponse.redirect(`https://github.com/login/oauth/authorize?${params.toString()}`);
}
