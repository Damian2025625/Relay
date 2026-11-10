import { NextResponse } from "next/server";
import { getSession, revokeSession, sessionOptions } from "@/lib/auth";

export async function POST(request) {
  try {
    const session = await getSession(request);

    if (session?.sessionId) {
      await revokeSession(session.sessionId, session.userId);
    }

    const res = NextResponse.json({ success: true });
    // Invalidate session cookie immediately
    res.cookies.set("session", "", {
      ...sessionOptions(),
      maxAge: 0,
    });

    return res;
  } catch (error) {
    console.error("Logout error:", error);
    // Still clear the cookie on error
    const res = NextResponse.json({ success: true });
    res.cookies.set("session", "", {
      ...sessionOptions(),
      maxAge: 0,
    });
    return res;
  }
}

