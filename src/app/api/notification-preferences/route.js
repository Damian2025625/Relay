import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import {
  PREF_EVENTS,
  PREF_EVENT_KEYS,
  getPreferences,
  setPreference,
  clearPreferenceCache,
} from "@/lib/notification-prefs";

export async function GET(request) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const preferences = await getPreferences(session.userId);
  return NextResponse.json({ preferences, events: PREF_EVENTS });
}

export async function PUT(request) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => ({}));
  const updates = Array.isArray(body.updates) ? body.updates : [];

  const allowed = new Set(PREF_EVENT_KEYS);
  const results = [];

  for (const u of updates) {
    const event = String(u?.event || "");
    if (!allowed.has(event)) continue;
    const row = await setPreference(session.userId, event, {
      inApp: typeof u.inApp === "boolean" ? u.inApp : undefined,
      email: typeof u.email === "boolean" ? u.email : undefined,
    });
    if (row) results.push(row);
  }

  clearPreferenceCache(session.userId);
  const preferences = await getPreferences(session.userId);
  return NextResponse.json({ preferences, updated: results.length });
}
