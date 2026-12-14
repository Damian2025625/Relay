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
    return NextResponse.redirect(`${appUrl}/login?error=github_denied`);
  }

  let redirectUri;
  try {
    const verified = await jwtVerify(state, getSecret());
    redirectUri = verified.payload?.redirectUri;
  } catch {
    return NextResponse.redirect(`${appUrl}/login?error=bad_state`);
  }

  try {
    const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        client_id: process.env.GITHUB_CLIENT_ID || "",
        client_secret: process.env.GITHUB_CLIENT_SECRET || "",
        code,
        redirect_uri: redirectUri,
      }),
    });

    const tokenData = await tokenRes.json().catch(() => ({}));
    if (!tokenRes.ok || !tokenData.access_token) {
      return NextResponse.redirect(`${appUrl}/login?error=github_token_failed`);
    }

    const headers = {
      Authorization: `Bearer ${tokenData.access_token}`,
      Accept: "application/vnd.github+json",
    };

    const [profileRes, emailsRes] = await Promise.all([
      fetch("https://api.github.com/user", { headers }),
      fetch("https://api.github.com/user/emails", { headers }),
    ]);

    const profile = await profileRes.json().catch(() => ({}));
    const emails = await emailsRes.json().catch(() => []);

    const verifiedEmail = Array.isArray(emails)
      ? (emails.find((e) => e.primary && e.verified) || emails.find((e) => e.verified))?.email
      : null;

    const rawEmail = verifiedEmail || profile.email;
    if (!profileRes.ok || !rawEmail) {
      return NextResponse.redirect(`${appUrl}/login?error=github_email_required`);
    }

    const email = rawEmail.toLowerCase().trim();
    const name = profile.name || profile.login || email.split("@")[0] || "User";
    const picture = profile.avatar_url || null;

    let user = await prisma.user.findUnique({ where: { email } });

    if (user) {
      user = await prisma.user.update({
        where: { id: user.id },
        data: {
          verified: true,
          ...(picture && !user.avatar ? { avatar: picture } : {}),
        },
      });
    } else {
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
    console.error("GitHub SSO callback error:", err);
    return NextResponse.redirect(`${appUrl}/login?error=github_failed`);
  }
}
