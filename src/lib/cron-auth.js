import { timingSafeEqual } from "crypto";

/**
 * Shared authorization for the scheduled (cron) endpoints.
 *
 * These routes have to stay publicly reachable because the scheduler calls
 * them, so the secret is the only thing standing between an anonymous request
 * and a mass email blast or a mass reminder run.
 *
 * Rules:
 * - The secret is only ever accepted from the Authorization header. Query
 *   strings end up in access logs and Referer headers, so they are not a
 *   valid channel for it.
 * - Comparison is timing safe.
 * - If no secret is configured the endpoint fails CLOSED (503) instead of
 *   open. A missing env var is a misconfiguration, not an invitation.
 *
 * Returns { ok: true }, { unauthorized: true } or { unconfigured: true }.
 */
export async function verifyCron(request) {
  const expected = process.env.CRON_SECRET || process.env.DIGEST_CRON_SECRET;

  if (!expected) return { unconfigured: true };

  const header = request.headers.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";

  if (!token || !safeEqual(token, expected)) return { unauthorized: true };
  return { ok: true };
}

/** Timing-safe comparison; returns false on length mismatch instead of throwing. */
function safeEqual(a, b) {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}
