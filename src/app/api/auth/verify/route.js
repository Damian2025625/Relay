import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { createSession, sessionOptions } from "@/lib/auth";
import { getClientIp } from "@/lib/auth-rate-limit";

/**
 * A 6-digit code with a 10-minute window is only ~1 in 10^6 per guess, so an
 * unthrottled endpoint makes it brute-forceable and success grants a full
 * session. Cap attempts per user+IP and invalidate every outstanding code
 * once the cap is hit.
 */
const MAX_ATTEMPTS = 5;
const WINDOW_MS = 10 * 60 * 1000;

if (!globalThis.__relayOtpAttempts) {
  globalThis.__relayOtpAttempts = new Map();
}
const attempts = globalThis.__relayOtpAttempts;

function attemptKey(userId, ip) {
  return `otp:${userId}:${ip}`;
}

export async function POST(request) {
  try {
    const { userId, code } = await request.json();

    if (!userId || !code) {
      return NextResponse.json(
        { error: "Invalid or expired code. Please try again." },
        { status: 400 }
      );
    }

    const ip = getClientIp(request);
    const key = attemptKey(userId, ip);
    const now = Date.now();

    let record = attempts.get(key);
    if (!record || now - record.firstAt > WINDOW_MS) {
      record = { count: 0, firstAt: now };
      attempts.set(key, record);
    }

    if (record.count >= MAX_ATTEMPTS) {
      // Burn the remaining codes so a slow trickle cannot outlast the window.
      await prisma.otpCode.updateMany({
        where: { userId, used: false },
        data: { used: true },
      });
      return NextResponse.json(
        { error: "Too many attempts. Please request a new code." },
        { status: 429 }
      );
    }

    const otp = await prisma.otpCode.findFirst({
      where: {
        userId,
        code,
        used: false,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: "desc" },
    });

    if (!otp) {
      record.count += 1;
      attempts.set(key, record);
      return NextResponse.json(
        { error: "Invalid or expired code. Please try again." },
        { status: 400 }
      );
    }

    attempts.delete(key);

    await prisma.otpCode.update({
      where: { id: otp.id },
      data: { used: true },
    });

    await prisma.user.update({
      where: { id: userId },
      data: { verified: true },
    });

    const token = await createSession(userId, request);
    const res = NextResponse.json({ success: true });
    res.cookies.set("session", token, sessionOptions());
    return res;
  } catch (error) {
    console.error("Verify error:", error);
    return NextResponse.json(
      { error: "Invalid or expired code. Please try again." },
      { status: 500 }
    );
  }
}
