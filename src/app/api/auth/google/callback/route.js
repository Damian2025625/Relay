import { NextResponse } from "next/server";
import { jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import prisma from "@/lib/prisma";
import { createSession, sessionOptions } from "@/lib/auth";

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
    return NextResponse.redirect(`${appUrl}/login?error=google_denied`);
  }

  let redirectUri;
  try {
    const verified = await jwtVerify(state, getSecret());
    redirectUri = verified.payload?.redirectUri;
  } catch {
    return NextResponse.redirect(`${appUrl}/login?error=bad_state`);
  }

  try {
    // Exchange code for tokens
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: process.env.GOOGLE_CLIENT_ID || "",
        client_secret: process.env.GOOGLE_CLIENT_SECRET || "",
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });

    const tokenData = await tokenRes.json().catch(() => ({}));
    if (!tokenRes.ok || !tokenData.access_token) {
      console.error("Google SSO token error:", tokenData);
      return NextResponse.redirect(`${appUrl}/login?error=google_token_failed`);
    }

    // Get user profile from Google
    const profileRes = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    const profile = await profileRes.json().catch(() => ({}));

    if (!profileRes.ok || !profile.email || !profile.verified_email) {
      return NextResponse.redirect(`${appUrl}/login?error=google_profile_failed`);
    }

    const email = profile.email.toLowerCase().trim();
    const name = profile.name || email.split("@")[0] || "User";
    const picture = profile.picture || null;

    let user = await prisma.user.findUnique({ where: { email } });

    if (user) {
      // Existing user: update avatar and ensure verified
      user = await prisma.user.update({
        where: { id: user.id },
        data: {
          verified: true,
          ...(picture && !user.avatar ? { avatar: picture } : {}),
        },
      });
    } else {
      // New user: create user + default workspace + default board
      const dummyPassword = await bcrypt.hash(crypto.randomUUID(), 10);
      user = await prisma.user.create({
        data: {
          email,
          name,
          password: dummyPassword,
          avatar: picture,
          verified: true,
          workspaces: {
            create: {
              name: `${name}'s Workspace`,
              boards: {
                create: {
                  name: "Main Project",
                  columns: {
                    create: [
                      { name: "To Do", color: "#64748b", type: "todo", position: 0 },
                      { name: "In Progress", color: "#2563EB", type: "in_progress", position: 1 },
                      { name: "Done", color: "#16a34a", type: "done", position: 2 },
                    ],
                  },
                },
              },
            },
          },
        },
      });
    }

    const sessionToken = await createSession(user.id, request);
    const response = NextResponse.redirect(`${appUrl}/dashboard`);
    response.cookies.set("session", sessionToken, sessionOptions());
    return response;
  } catch (err) {
    console.error("Google SSO callback error:", err);
    return NextResponse.redirect(`${appUrl}/login?error=google_failed`);
  }
}

