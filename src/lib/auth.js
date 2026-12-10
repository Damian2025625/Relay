import { SignJWT, jwtVerify } from "jose";
import prisma from "@/lib/prisma";
import { parseUserAgent } from "@/lib/user-agent";
import { getClientIp } from "@/lib/auth-rate-limit";

// A missing JWT_SECRET must be a loud failure, not a silent fallback to a
// known string: that fallback is public, so anyone could forge a session for
// any userId. Checked at request time rather than module scope so a missing
// env var can never slip through a build, and can never serve a request.
const JWT_SECRET = process.env.JWT_SECRET;
let warned = false;

export function jwtSecret() {
  if (JWT_SECRET) return JWT_SECRET;
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "JWT_SECRET is not set. Refusing to sign or verify sessions: they would be forgeable."
    );
  }
  if (!warned) {
    warned = true;
    console.warn(
      "[auth] JWT_SECRET is not set; using an insecure development-only secret. Sessions are not safe to share."
    );
  }
  return "relay-dev-secret-change-in-production";
}

const secret = () => new TextEncoder().encode(jwtSecret());

const SESSION_EXPIRY_DAYS = 7;
const SESSION_EXPIRY_MS = SESSION_EXPIRY_DAYS * 24 * 60 * 60 * 1000;
const TOUCH_THROTTLE_MS = 5 * 60 * 1000; // Touch DB at most once every 5 minutes

export async function createSession(userId, request = null) {
  const sessionId = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + SESSION_EXPIRY_MS);

  let userAgent = "";
  let ipAddress = "127.0.0.1";
  let deviceType = "desktop";
  let browser = "Web Browser";
  let os = "Unknown OS";

  if (request) {
    try {
      userAgent = request.headers.get("user-agent") || "";
      ipAddress = getClientIp(request);
      const parsed = parseUserAgent(userAgent);
      deviceType = parsed.deviceType;
      browser = parsed.browser;
      os = parsed.os;
    } catch {}
  }

  // Persist session to database for multi-device management & revocation
  try {
    await prisma.session.create({
      data: {
        id: sessionId,
        userId,
        token: sessionId,
        userAgent: userAgent ? userAgent.slice(0, 500) : null,
        ipAddress: ipAddress ? ipAddress.slice(0, 64) : null,
        deviceType,
        browser,
        os,
        expiresAt,
        lastActiveAt: new Date(),
      },
    });
  } catch (err) {
    console.error("Failed to persist session record:", err);
  }

  const token = await new SignJWT({ userId, sessionId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_EXPIRY_DAYS}d`)
    .sign(secret());

  return token;
}

export async function getSession(request) {
  const token = request.cookies.get("session")?.value;
  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, secret());
    if (!payload?.userId) return null;

    // If session has a database-backed sessionId, verify it's active and not revoked/expired
    if (payload.sessionId) {
      const dbSession = await prisma.session.findUnique({
        where: { id: payload.sessionId },
        select: { id: true, userId: true, expiresAt: true, lastActiveAt: true },
      });

      // Session was revoked or reached expiration
      if (!dbSession || new Date(dbSession.expiresAt) <= new Date()) {
        return null;
      }

      // Ensure user ID matches session owner
      if (dbSession.userId !== payload.userId) {
        return null;
      }

      // Throttled touch of lastActiveAt
      const now = Date.now();
      const lastActive = dbSession.lastActiveAt ? new Date(dbSession.lastActiveAt).getTime() : 0;
      if (now - lastActive > TOUCH_THROTTLE_MS) {
        prisma.session
          .update({
            where: { id: dbSession.id },
            data: { lastActiveAt: new Date() },
          })
          .catch(() => {});
      }

      return { userId: payload.userId, sessionId: payload.sessionId };
    }

    if (!payload.sessionId) return null;
    return { userId: payload.userId, sessionId: payload.sessionId };
  } catch {
    return null;
  }
}

export async function revokeSession(sessionId, userId) {
  if (!sessionId) return { count: 0 };
  return prisma.session.deleteMany({
    where: {
      id: sessionId,
      ...(userId ? { userId } : {}),
    },
  });
}

export async function revokeOtherSessions(userId, currentSessionId) {
  if (!userId) return { count: 0 };
  return prisma.session.deleteMany({
    where: {
      userId,
      ...(currentSessionId ? { id: { not: currentSessionId } } : {}),
    },
  });
}

export async function cleanupExpiredSessions() {
  return prisma.session.deleteMany({
    where: {
      expiresAt: { lt: new Date() },
    },
  });
}

export function sessionOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * SESSION_EXPIRY_DAYS,
    path: "/",
  };
}
