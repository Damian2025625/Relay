import prisma from "@/lib/prisma";

/* Every event a user can turn on or off.
   `digest` is a special one: it controls the daily email digest. */
export const PREF_EVENTS = [
  { key: "assigned", label: "Task assigned to me", desc: "Someone assigns a task to you." },
  { key: "mention", label: "You are mentioned", desc: "Someone @mentions you in a comment or note." },
  { key: "comment", label: "Comments on my tasks", desc: "Someone comments on a task you follow, own or created." },
  { key: "approval_requested", label: "Approval requested", desc: "Someone asks you to approve a task." },
  { key: "approval_decided", label: "Approval decided", desc: "Your approval request is approved or rejected." },
  { key: "unblocked", label: "Task unblocked", desc: "A task you depend on was completed." },
  { key: "invited", label: "Workspace invites", desc: "You are invited to a workspace." },
  { key: "role_changed", label: "Role changes", desc: "Your workspace role is changed." },
  { key: "form_submission", label: "Form submissions", desc: "Someone submits a form on your board." },
  { key: "digest", label: "Daily email digest", desc: "A morning email listing your tasks due today.", emailOnly: true },
];

export const PREF_EVENT_KEYS = PREF_EVENTS.map((e) => e.key);
export const EMAIL_ONLY_EVENTS = new Set(PREF_EVENTS.filter((e) => e.emailOnly).map((e) => e.key));

const DEFAULT_IN_APP = true;
const DEFAULT_EMAIL = false;

/* Short-lived cache so a burst of notifications does not hammer the database. */
const cache = new Map();
const CACHE_TTL_MS = 20_000;

export function defaultPreferences() {
  const out = {};
  for (const key of PREF_EVENT_KEYS) {
    out[key] = {
      inApp: key === "digest" ? false : DEFAULT_IN_APP,
      email: key === "digest" ? true : DEFAULT_EMAIL,
    };
  }
  return out;
}

export async function getPreferences(userId) {
  const prefs = defaultPreferences();
  if (!userId) return prefs;

  const cached = cache.get(userId);
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) {
    return { ...prefs, ...cached.prefs };
  }

  try {
    const rows = await prisma.notificationPreference.findMany({ where: { userId } });
    const stored = {};
    for (const row of rows) {
      stored[row.event] = { inApp: row.inApp, email: row.email };
    }
    cache.set(userId, { at: Date.now(), prefs: stored });
    return { ...prefs, ...stored };
  } catch {
    return prefs;
  }
}

export async function getPreference(userId, event) {
  const prefs = await getPreferences(userId);
  return prefs[event] || { inApp: DEFAULT_IN_APP, email: DEFAULT_EMAIL };
}

export async function setPreference(userId, event, { inApp, email }) {
  const data = {};
  if (typeof inApp === "boolean") data.inApp = inApp;
  if (typeof email === "boolean") data.email = email;

  // Email-only events (the digest) have no in-app variant
  if (EMAIL_ONLY_EVENTS.has(event)) data.inApp = false;

  if (Object.keys(data).length === 0) return null;

  const row = await prisma.notificationPreference.upsert({
    where: { userId_event: { userId, event } },
    create: { userId, event, ...data },
    update: data,
  });

  cache.delete(userId);
  return row;
}

export function clearPreferenceCache(userId) {
  if (userId) cache.delete(userId);
  else cache.clear();
}
