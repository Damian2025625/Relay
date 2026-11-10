import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import prisma from "@/lib/prisma";
import { createSession, sessionOptions } from "@/lib/auth";
import {
  getClientIp,
  checkLoginRateLimit,
  recordLoginFailure,
  recordLoginSuccess,
} from "@/lib/auth-rate-limit";

export async function POST(request) {
  try {
    const { email, password } = await request.json();
    const clientIp = getClientIp(request);

    if (!email || !password) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 400 }
      );
    }

    // 1. Check if user or IP is currently locked out
    const rateStatus = checkLoginRateLimit(email, clientIp);
    if (rateStatus.isLocked) {
      return NextResponse.json(
        {
          error: `Too many failed login attempts. Please wait ${rateStatus.remainingSeconds}s before trying again.`,
          locked: true,
          remainingSeconds: rateStatus.remainingSeconds,
          attemptsLeft: 0,
        },
        {
          status: 429,
          headers: { "Retry-After": String(rateStatus.remainingSeconds) },
        }
      );
    }

    // 2. Validate credentials
    const user = await prisma.user.findUnique({ where: { email } });
    const valid = user ? await bcrypt.compare(password, user.password) : false;

    if (!valid) {
      // Record failure and check if limit (3 tries) is exceeded
      const failStatus = recordLoginFailure(email, clientIp);

      if (failStatus.isLocked) {
        return NextResponse.json(
          {
            error: `Too many failed login attempts. Account temporarily locked for ${failStatus.remainingSeconds} seconds.`,
            locked: true,
            remainingSeconds: failStatus.remainingSeconds,
            attemptsLeft: 0,
          },
          {
            status: 429,
            headers: { "Retry-After": String(failStatus.remainingSeconds) },
          }
        );
      }

      const attemptsWord = failStatus.attemptsLeft === 1 ? "attempt" : "attempts";
      return NextResponse.json(
        {
          error: `Invalid email or password. ${failStatus.attemptsLeft} ${attemptsWord} remaining.`,
          locked: false,
          attemptsLeft: failStatus.attemptsLeft,
        },
        { status: 401 }
      );
    }

    // 3. Login successful - clear failed attempts
    recordLoginSuccess(email, clientIp);

    const token = await createSession(user.id, request);
    const res = NextResponse.json({ success: true });
    res.cookies.set("session", token, sessionOptions());
    return res;
  } catch (error) {
    console.error("Login error:", error);
    return NextResponse.json(
      { error: "Something went wrong. Please try again." },
      { status: 500 }
    );
  }
}
