import { NextResponse } from "next/server";
import { SignJWT } from "jose";
import prisma from "@/lib/prisma";
import { sendEmail } from "@/lib/mail";
import { resetPasswordEmail } from "@/lib/mail/reset-password-template";

function getSecret() {
  const secret = process.env.JWT_SECRET || "relay-dev-secret-change-in-production";
  return new TextEncoder().encode(secret);
}

function getAppUrl(request) {
  if (process.env.NEXT_PUBLIC_APP_URL) return process.env.NEXT_PUBLIC_APP_URL;
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  const host = request.headers.get("host");
  const protocol = request.headers.get("x-forwarded-proto") || "http";
  return host ? `${protocol}://${host}` : "http://localhost:3000";
}

export async function POST(request) {
  try {
    const { email } = await request.json();

    if (!email || typeof email !== "string") {
      return NextResponse.json({ error: "Please provide a valid email." }, { status: 400 });
    }

    const trimmedEmail = email.trim().toLowerCase();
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
      .sign(getSecret());

    const appUrl = getAppUrl(request);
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

