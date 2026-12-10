import prisma from "@/lib/prisma";

/* Google Calendar OAuth and two-way sync helpers.

   Requires GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in the environment.
   The OAuth callback URI is <APP_URL>/api/integrations/google/callback. */

const SCOPES = [
  "https://www.googleapis.com/auth/calendar.events",
  "https://www.googleapis.com/auth/calendar.readonly",
  "https://www.googleapis.com/auth/userinfo.email",
];

const TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token";
const AUTH_ENDPOINT = "https://accounts.google.com/o/oauth2/v2/auth";
const CALENDAR_API = "https://www.googleapis.com/calendar/v3";

export function getGoogleClientId() {
  return process.env.GOOGLE_CLIENT_ID || "";
}

export function getGoogleClientSecret() {
  return process.env.GOOGLE_CLIENT_SECRET || "";
}

export function googleIsConfigured() {
  return !!(getGoogleClientId() && getGoogleClientSecret());
}

export function getAppUrl() {
  return (
    process.env.NEXT_PUBLIC_APP_URL ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000")
  );
}

export function getRedirectUri() {
  return process.env.GOOGLE_REDIRECT_URI || `${getAppUrl()}/api/integrations/google/callback`;
}

/* Step 1: send the user to Google's consent screen. */
export function buildGoogleAuthUrl(state) {
  const params = new URLSearchParams({
    client_id: getGoogleClientId(),
    redirect_uri: getRedirectUri(),
    response_type: "code",
    access_type: "offline",
    prompt: "consent",
    scope: SCOPES.join(" "),
    state,
  });
  return `${AUTH_ENDPOINT}?${params.toString()}`;
}

/* Step 2: swap the one time code for an access token plus refresh token. */
export async function exchangeCodeForTokens(code) {
  const res = await fetch(TOKEN_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: getGoogleClientId(),
      client_secret: getGoogleClientSecret(),
      redirect_uri: getRedirectUri(),
      grant_type: "authorization_code",
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    return { ok: false, error: data.error_description || data.error || "Google rejected the authorization code." };
  }

  return {
    ok: true,
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    expiry: data.expires_in ? new Date(Date.now() + data.expires_in * 1000) : null,
    scopes: data.scope,
  };
}

/* Refresh an expired access token using the stored refresh token. */
export async function refreshAccessToken(refreshToken) {
  const res = await fetch(TOKEN_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: getGoogleClientId(),
      client_secret: getGoogleClientSecret(),
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.access_token) {
    return { ok: false, error: data.error_description || data.error || "Could not refresh the Google access token." };
  }

  return {
    ok: true,
    accessToken: data.access_token,
    expiry: data.expires_in ? new Date(Date.now() + data.expires_in * 1000) : null,
  };
}

/* Return a usable access token, refreshing it when the stored one expired. */
export async function getAccessToken(integration) {
  if (!integration?.googleAccessToken) return { ok: false, error: "Google Calendar is not connected." };

  const expiresAt = integration.googleTokenExpiry ? new Date(integration.googleTokenExpiry) : null;
  const stillValid = expiresAt && expiresAt.getTime() > Date.now() + 60_000;

  if (stillValid) return { ok: true, accessToken: integration.googleAccessToken, refreshed: false };

  if (!integration.googleRefreshToken) {
    return { ok: false, error: "The Google connection expired. Reconnect it from Settings.", expired: true };
  }

  const refreshed = await refreshAccessToken(integration.googleRefreshToken);
  if (!refreshed.ok) {
    // If Google token expired or was revoked (common when OAuth app is in Testing mode with 7-day limit)
    if (
      refreshed.error?.includes("expired or revoked") ||
      refreshed.error?.includes("invalid_grant")
    ) {
      try {
        await prisma.integration.update({
          where: { id: integration.id },
          data: {
            googleAccessToken: null,
            googleRefreshToken: null,
            googleTokenExpiry: null,
            googleEnabled: false,
          },
        });
      } catch {}
      return {
        ok: false,
        error: "Google Calendar authorization has expired. Please reconnect Google Calendar in Settings.",
        expired: true,
      };
    }
    return refreshed;
  }

  return { ok: true, accessToken: refreshed.accessToken, refreshed: true, expiry: refreshed.expiry };
}

/* Thin wrapper around the Calendar REST API. */
export async function calendarFetch(accessToken, path, { method = "GET", body = null, params = null } = {}) {
  const url = new URL(`${CALENDAR_API}${path}`);
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, String(v));
    }
  }

  const res = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }

  if (!res.ok) {
    const message = data?.error?.message || data?.error_description || text || `Calendar returned ${res.status}`;
    return { ok: false, status: res.status, error: message };
  }
  return { ok: true, data };
}

/* Build the Google event body for a Relay task. */
export function taskToCalendarEvent(task, { boardName, columnName } = {}) {
  const start = task.startDate ? new Date(task.startDate) : null;
  const end = task.dueDate ? new Date(task.dueDate) : null;

  const base = {
    summary: task.title,
    description: [
      `Relay task: ${task.title}`,
      boardName ? `Board: ${boardName}` : null,
      columnName ? `Status: ${columnName}` : null,
      task.estimate != null ? `Estimate: ${task.estimate}h` : null,
    ]
      .filter(Boolean)
      .join("\n"),
    extendedProperties: {
      private: {
        relayTaskId: task.id,
        relayBoardId: task.boardId,
      },
    },
  };

  if (start && end) {
    if (end.getTime() <= start.getTime()) {
      // Google Calendar requires end to be strictly after start
      const adjustedEnd = new Date(start.getTime() + 60 * 60 * 1000);
      base.start = { dateTime: start.toISOString() };
      base.end = { dateTime: adjustedEnd.toISOString() };
    } else {
      base.start = { dateTime: start.toISOString() };
      base.end = { dateTime: end.toISOString() };
    }
  } else if (end) {
    // Only due date: if due date is midnight UTC, treat as an all-day event
    const isMidnight = end.getUTCHours() === 0 && end.getUTCMinutes() === 0 && end.getUTCSeconds() === 0;
    if (isMidnight) {
      const dateStr = end.toISOString().slice(0, 10);
      const nextDay = new Date(end.getTime() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
      base.start = { date: dateStr };
      base.end = { date: nextDay }; // Google all-day end date is exclusive
    } else {
      // 1-hour window ending at due date
      const startOneHourBefore = new Date(end.getTime() - 60 * 60 * 1000);
      base.start = { dateTime: startOneHourBefore.toISOString() };
      base.end = { dateTime: end.toISOString() };
    }
  } else if (start) {
    // Only start date: 1-hour window starting at start date
    const endOneHourAfter = new Date(start.getTime() + 60 * 60 * 1000);
    base.start = { dateTime: start.toISOString() };
    base.end = { dateTime: endOneHourAfter.toISOString() };
  } else {
    // No dates: an all day event for today (Google all-day end date is exclusive)
    const today = new Date().toISOString().slice(0, 10);
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    base.start = { date: today };
    base.end = { date: tomorrow };
  }

  return base;
}

/* Google event back to a Relay due date. */
export function calendarEventToDueDate(event) {
  const raw = event?.end?.dateTime || event?.end?.date || event?.start?.dateTime || event?.start?.date;
  if (!raw) return null;
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return null;
  // All day events end at midnight the next day, the due date is the day before
  if (event?.end?.date && !event?.end?.dateTime) {
    d.setDate(d.getDate() - 1);
  }
  return d;
}

/* Google event back to a Relay start date. */
export function calendarEventToStartDate(event, prevStartDate = null) {
  const rawStart = event?.start?.dateTime || event?.start?.date;
  if (!rawStart) return null;
  const start = new Date(rawStart);
  if (Number.isNaN(start.getTime())) return null;

  const rawEnd = event?.end?.dateTime || event?.end?.date;
  if (rawEnd) {
    const end = new Date(rawEnd);
    if (event?.end?.date && !event?.end?.dateTime) {
      end.setDate(end.getDate() - 1);
    }
    const sameCalendarDay =
      start.getUTCFullYear() === end.getUTCFullYear() &&
      start.getUTCMonth() === end.getUTCMonth() &&
      start.getUTCDate() === end.getUTCDate();

    // If start and end are on the exact same day in Google and there was no previous start date,
    // Google event start was just the single day of the task, so keep startDate null
    if (sameCalendarDay && !prevStartDate) {
      return null;
    }
  }

  return start;
}
