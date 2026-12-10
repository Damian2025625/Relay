import { NextResponse } from "next/server";
import { SignJWT } from "jose";
import prisma from "@/lib/prisma";
import { sendEmail } from "@/lib/mail";
import { resetPasswordEmail } from "@/lib/mail/reset-password-template";
import { jwtSecret } from "@/lib/auth";
import { checkLoginRateLimit, recordLoginFailure } from "@/lib/auth-rate-limit";

// Never derive the app URL from request headers: a client-controlled Host
// header would let an attacker poison the reset link inside the victim's
// email. Only the configured URL (or the platform-provided VERCEL_URL) is
// trusted; fail closed in production when neither is set.
function getAppUrl() {
  if (process.env.NEXT_PUBLIC_APP_URL) return process.env.NEXT_PUBLIC_APP_URL.replace(/\/+$/, "");
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  if (process.env.NODE_ENV !== "production") return "http://localhost:3000";
  return null;
}

export async function POST(request) {
  try {
    const { email } = await request.json();

    if (!email || typeof email !== "string") {
      return NextResponse.json({ error: "Please provide a valid email." }, { status: 400 });
    }

    const clientIp = request.headers.get("x-forwarded-for") || "127.0.0.1";
    const rateLimit = checkLoginRateLimit(email.trim().toLowerCase(), clientIp);
    if (rateLimit.isLocked) {
      return NextResponse.json(
        { error: `Too many attempts. Please try again in ${rateLimit.remainingSeconds} seconds.` },
        { status: 429 }
      );
    }

    recordLoginFailure(email.trim().toLowerCase(), clientIp);

    const trimmedEmail = email.trim().toLowerCase();

    // Resolve the app URL before touching the user record so a misconfigured
    // deployment fails closed the same way for every address.
    const appUrl = getAppUrl();
    if (!appUrl) {
      return NextResponse.json(
        { error: "Password reset links are not configured on this server." },
        { status: 503 }
      );
    }

    const user = await prisma.user.findUnique({ where: { email: trimmedEmail } });

    // For privacy/security, always return success even if user doesn't exist
    if (!user) {
      return NextResponse.json({ success: true });
    }

    // Hash slice in token ensures token becomes instantly invalid once the password is changed
    const hash = user.password.slice(-10);

    const token = await new SignJWT({
      userId: user.id,
      email: user.email,
      hash,
      purpose: "password_reset",
    })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuedAt()
      .setExpirationTime("1h")
      .sign(new TextEncoder().encode(jwtSecret()));

    const resetUrl = `${appUrl}/reset-password?token=${encodeURIComponent(token)}`;

    try {
      await sendEmail({
        to: user.email,
        subject: "Reset your Relay password",
        html: resetPasswordEmail({ name: user.name, resetUrl }),
      });
    } catch (mailErr) {
      console.error("Failed to send password reset email:", mailErr);
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Forgot password error:", err);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}

