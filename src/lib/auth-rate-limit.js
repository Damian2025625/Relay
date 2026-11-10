/**
 * Relay Auth Rate Limiter
 * Limits failed login attempts to 3 tries.
 * If 3 failed attempts occur, enforces a 60-second cooldown timer.
 * Resets on successful login or after timer expiration.
 */

const MAX_ATTEMPTS = 3;
const LOCKOUT_SECONDS = 60; // 60-second timer

// Use globalThis so memory persists across module reloads in development and server execution
if (!globalThis.__relayLoginAttempts) {
  globalThis.__relayLoginAttempts = new Map();
}

const attemptsStore = globalThis.__relayLoginAttempts;

/**
 * Extract client IP from standard request headers
 */
export function getClientIp(request) {
  try {
    const forwarded = request.headers.get("x-forwarded-for");
    if (forwarded) {
      return forwarded.split(",")[0].trim();
    }
    const realIp = request.headers.get("x-real-ip");
    if (realIp) return realIp.trim();
    const cfIp = request.headers.get("cf-connecting-ip");
    if (cfIp) return cfIp.trim();
  } catch {}
  return "127.0.0.1";
}

/**
 * Format key
 */
function getEmailKey(email) {
  return `email:${(email || "").toLowerCase().trim()}`;
}

function getIpKey(ip) {
  return `ip:${(ip || "127.0.0.1").trim()}`;
}

/**
 * Check if the email or IP is currently locked out
 */
export function checkLoginRateLimit(email, clientIp) {
  const now = Date.now();
  const emailKey = getEmailKey(email);
  const ipKey = getIpKey(clientIp);

  const emailRecord = attemptsStore.get(emailKey);
  const ipRecord = attemptsStore.get(ipKey);

  // Check email lockout
  if (emailRecord?.lockedUntil && now < emailRecord.lockedUntil) {
    const remainingSeconds = Math.ceil((emailRecord.lockedUntil - now) / 1000);
    return {
      isLocked: true,
      remainingSeconds,
      attemptsLeft: 0,
    };
  }

  // Check IP lockout
  if (ipRecord?.lockedUntil && now < ipRecord.lockedUntil) {
    const remainingSeconds = Math.ceil((ipRecord.lockedUntil - now) / 1000);
    return {
      isLocked: true,
      remainingSeconds,
      attemptsLeft: 0,
    };
  }

  // If lockout expired, reset counts
  if (emailRecord?.lockedUntil && now >= emailRecord.lockedUntil) {
    emailRecord.count = 0;
    emailRecord.lockedUntil = null;
  }
  if (ipRecord?.lockedUntil && now >= ipRecord.lockedUntil) {
    ipRecord.count = 0;
    ipRecord.lockedUntil = null;
  }

  const currentCount = Math.max(emailRecord?.count || 0, ipRecord?.count || 0);
  const attemptsLeft = Math.max(0, MAX_ATTEMPTS - currentCount);

  return {
    isLocked: false,
    remainingSeconds: 0,
    attemptsLeft,
  };
}

/**
 * Record a failed login attempt
 */
export function recordLoginFailure(email, clientIp) {
  const now = Date.now();
  const emailKey = getEmailKey(email);
  const ipKey = getIpKey(clientIp);

  // Helper to record for a single key
  function incrementKey(key) {
    let rec = attemptsStore.get(key);
    if (!rec) {
      rec = { count: 0, lockedUntil: null, lastAttempt: now };
    }

    // Reset if previous lockout has elapsed
    if (rec.lockedUntil && now >= rec.lockedUntil) {
      rec.count = 0;
      rec.lockedUntil = null;
    }

    rec.count += 1;
    rec.lastAttempt = now;

    if (rec.count >= MAX_ATTEMPTS) {
      rec.lockedUntil = now + LOCKOUT_SECONDS * 1000;
    }

    attemptsStore.set(key, rec);
    return rec;
  }

  const emailRec = incrementKey(emailKey);
  const ipRec = incrementKey(ipKey);

  const isLocked = Boolean(
    (emailRec.lockedUntil && now < emailRec.lockedUntil) ||
    (ipRec.lockedUntil && now < ipRec.lockedUntil)
  );

  const lockedUntil = Math.max(emailRec.lockedUntil || 0, ipRec.lockedUntil || 0);
  const remainingSeconds = isLocked ? Math.ceil((lockedUntil - now) / 1000) : 0;
  const currentCount = Math.max(emailRec.count, ipRec.count);
  const attemptsLeft = isLocked ? 0 : Math.max(0, MAX_ATTEMPTS - currentCount);

  return {
    isLocked,
    remainingSeconds,
    attemptsLeft,
    maxAttempts: MAX_ATTEMPTS,
  };
}

/**
 * Reset failed attempts upon successful login
 */
export function recordLoginSuccess(email, clientIp) {
  if (email) {
    attemptsStore.delete(getEmailKey(email));
  }
  if (clientIp) {
    attemptsStore.delete(getIpKey(clientIp));
  }
}
