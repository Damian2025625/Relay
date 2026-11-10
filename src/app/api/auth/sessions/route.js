import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import {
  getSession,
  revokeSession,
  revokeOtherSessions,
  cleanupExpiredSessions,
  sessionOptions,
} from "@/lib/auth";

export async function GET(request) {
  try {
    const session = await getSession(request);
    if (!session?.userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Clean up expired sessions in the background
    cleanupExpiredSessions().catch(() => {});

    const now = new Date();
    const rows = await prisma.session.findMany({
      where: {
        userId: session.userId,
        expiresAt: { gt: now },
      },
      orderBy: { lastActiveAt: "desc" },
      select: {
        id: true,
        deviceType: true,
        browser: true,
        os: true,
        ipAddress: true,
        lastActiveAt: true,
        expiresAt: true,
        createdAt: true,
      },
    });

    const sessions = rows.map((s) => ({
      ...s,
      isCurrent: session.sessionId ? s.id === session.sessionId : false,
    }));

    return NextResponse.json({
      sessions,
      currentSessionId: session.sessionId || null,
    });
  } catch (error) {
    console.error("Failed to fetch sessions:", error);
    return NextResponse.json(
      { error: "Failed to load active sessions." },
      { status: 500 }
    );
  }
}

export async function DELETE(request) {
  try {
    const session = await getSession(request);
    if (!session?.userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    let action = searchParams.get("action");
    let targetSessionId = searchParams.get("id");

    // Also check body if present
    try {
      const body = await request.json();
      if (body?.action) action = body.action;
      if (body?.sessionId) targetSessionId = body.sessionId;
    } catch {}

    if (action === "revoke_others") {
      const result = await revokeOtherSessions(session.userId, session.sessionId);
      return NextResponse.json({
        success: true,
        revokedCount: result.count,
        message: "Logged out of all other sessions.",
      });
    }

    if (!targetSessionId) {
      return NextResponse.json(
        { error: "Session ID or action required." },
        { status: 400 }
      );
    }

    const result = await revokeSession(targetSessionId, session.userId);

    const res = NextResponse.json({
      success: true,
      revokedCount: result.count,
      message: "Session revoked successfully.",
    });

    // If the user revoked their own current session, clear their cookie
    if (session.sessionId && targetSessionId === session.sessionId) {
      res.cookies.set("session", "", {
        ...sessionOptions(),
        maxAge: 0,
      });
    }

    return res;
  } catch (error) {
    console.error("Failed to revoke session:", error);
    return NextResponse.json(
      { error: "Failed to revoke session." },
      { status: 500 }
    );
  }
}

