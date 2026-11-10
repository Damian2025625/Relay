"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  Loader2,
  Save,
  Mail,
  Laptop,
  Smartphone,
  Tablet,
  ShieldCheck,
  LogOut,
  Globe,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";
import { useDashboard } from "../../context";
import SettingsShell from "@/components/dashboard/SettingsShell";
import { ToastContainer } from "@/components/dashboard/Toast";

function formatRelativeTime(dateString) {
  if (!dateString) return "Recently";
  const date = new Date(dateString);
  const now = new Date();
  const diffSec = Math.floor((now.getTime() - date.getTime()) / 1000);

  if (diffSec < 60) return "Just now";
  if (diffSec < 3600) {
    const mins = Math.floor(diffSec / 60);
    return `${mins} minute${mins === 1 ? "" : "s"} ago`;
  }
  if (diffSec < 86400) {
    const hours = Math.floor(diffSec / 3600);
    return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  }
  const days = Math.floor(diffSec / 86400);
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function getDeviceIcon(deviceType) {
  if (deviceType === "mobile") {
    return <Smartphone size={20} className="text-brand shrink-0" />;
  }
  if (deviceType === "tablet") {
    return <Tablet size={20} className="text-brand shrink-0" />;
  }
  return <Laptop size={20} className="text-brand shrink-0" />;
}

export default function AccountSettingsPage() {
  const router = useRouter();
  const { user, loadWorkspaces } = useDashboard();
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);

  // Sessions state
  const [sessions, setSessions] = useState([]);
  const [currentSessionId, setCurrentSessionId] = useState(null);
  const [loadingSessions, setLoadingSessions] = useState(true);
  const [revokingId, setRevokingId] = useState(null);
  const [revokingAll, setRevokingAll] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    if (user?.name) setName(user.name);
  }, [user?.name]);

  const loadSessions = useCallback(async () => {
    setLoadingSessions(true);
    try {
      const res = await fetch("/api/auth/sessions");
      if (res.ok) {
        const data = await res.json();
        setSessions(data.sessions || []);
        setCurrentSessionId(data.currentSessionId || null);
      }
    } catch (err) {
      console.error("Failed to load sessions:", err);
    }
    setLoadingSessions(false);
  }, []);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  async function save() {
    if (!name.trim() || saving) return;
    setSaving(true);
    try {
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim() }),
      });
      const text = await res.text();
      const data = text ? JSON.parse(text) : {};
      if (res.ok) {
        setToast("Profile updated");
        await loadWorkspaces();
      } else {
        setToast({ message: data.error || "Failed to save.", type: "error" });
      }
    } catch {
      setToast({ message: "Something went wrong.", type: "error" });
    }
    setSaving(false);
  }

  async function handleRevokeSession(sessionId) {
    if (revokingId) return;
    setRevokingId(sessionId);
    try {
      const res = await fetch(`/api/auth/sessions?id=${encodeURIComponent(sessionId)}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setToast("Session revoked");
        await loadSessions();
      } else {
        const err = await res.json();
        setToast({ message: err.error || "Failed to revoke session.", type: "error" });
      }
    } catch {
      setToast({ message: "Something went wrong.", type: "error" });
    }
    setRevokingId(null);
  }

  async function handleRevokeAllOtherSessions() {
    if (revokingAll) return;
    setRevokingAll(true);
    try {
      const res = await fetch("/api/auth/sessions?action=revoke_others", {
        method: "DELETE",
      });
      if (res.ok) {
        const data = await res.json();
        setToast(`Signed out of ${data.revokedCount || "all"} other session${data.revokedCount === 1 ? "" : "s"}`);
        await loadSessions();
      } else {
        const err = await res.json();
        setToast({ message: err.error || "Failed to revoke sessions.", type: "error" });
      }
    } catch {
      setToast({ message: "Something went wrong.", type: "error" });
    }
    setRevokingAll(false);
  }

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } catch {
      router.push("/login");
    }
  }

  const otherSessionsCount = sessions.filter((s) => !s.isCurrent).length;

  return (
    <SettingsShell subtitle="Your personal profile, active devices, and security.">
      <div className="space-y-6">
        {/* Profile Card */}
        <section className="rounded-2xl border border-line bg-card p-6">
          <h2 className="text-[15px] font-bold text-ink">Profile</h2>
          <p className="mt-0.5 text-[13px] text-muted">How you appear to teammates across Relay.</p>

          {/* Avatar preview */}
          <div className="mt-5 flex items-center gap-4">
            <span className="flex h-14 w-14 flex-shrink-0 items-center justify-center rounded-full bg-brand text-[20px] font-bold text-white ring-4 ring-brand/10">
              {(user?.name || user?.email || "?").charAt(0).toUpperCase()}
            </span>
            <div className="min-w-0">
              <p className="truncate text-[15px] font-semibold text-ink">{user?.name}</p>
              <p className="truncate text-[13px] text-muted">{user?.email}</p>
            </div>
          </div>

          <div className="mt-6">
            <label className="mb-1.5 block text-[12px] font-semibold uppercase tracking-wider text-muted">
              Display name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") save();
              }}
              maxLength={80}
              className="w-full rounded-lg border border-line bg-card px-3 py-2.5 text-[14px] text-ink focus:border-brand focus:outline-none"
              placeholder="Your name"
            />
            <p className="mt-1 text-right text-[11px] text-muted">{name.length}/80</p>
          </div>

          <div className="mt-2">
            <label className="mb-1.5 block text-[12px] font-semibold uppercase tracking-wider text-muted">
              Email
            </label>
            <div className="flex items-center gap-2 rounded-lg border border-line bg-surface px-3 py-2.5">
              <Mail size={15} className="flex-shrink-0 text-muted" />
              <span className="min-w-0 flex-1 truncate text-[14px] text-ink">{user?.email}</span>
              <span className="flex-shrink-0 rounded-full bg-card px-2 py-0.5 text-[11px] font-medium text-muted">
                Can&apos;t be changed
              </span>
            </div>
          </div>

          <div className="mt-5 flex justify-end">
            <button
              onClick={save}
              disabled={saving || !name.trim() || name.trim() === user?.name}
              className="inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2 text-[13px] font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-40"
            >
              {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
              Save changes
            </button>
          </div>
        </section>

        {/* Active Sessions & Devices Card */}
        <section className="rounded-2xl border border-line bg-card p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <ShieldCheck size={18} className="text-brand" />
                <h2 className="text-[15px] font-bold text-ink">Active Sessions & Devices</h2>
              </div>
              <p className="mt-1 text-[13px] text-muted">
                These are devices that are currently signed into your Relay account. Unused sessions automatically
                disappear after 7 days.
              </p>
            </div>

            <div className="flex items-center gap-2 self-start">
              <button
                onClick={loadSessions}
                disabled={loadingSessions}
                title="Refresh sessions"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-surface text-muted transition-colors hover:bg-line/40 hover:text-ink disabled:opacity-50"
              >
                <RefreshCw size={14} className={loadingSessions ? "animate-spin" : ""} />
              </button>

              {otherSessionsCount > 0 && (
                <button
                  onClick={handleRevokeAllOtherSessions}
                  disabled={revokingAll}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50/60 px-3 py-1.5 text-[12px] font-semibold text-red-600 transition-colors hover:bg-red-100 dark:border-red-900/40 dark:bg-red-950/20 dark:text-red-400 dark:hover:bg-red-900/30 disabled:opacity-50"
                >
                  {revokingAll ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : (
                    <LogOut size={13} />
                  )}
                  Log out other devices ({otherSessionsCount})
                </button>
              )}
            </div>
          </div>

          <div className="mt-5 divide-y divide-line rounded-xl border border-line bg-surface/50">
            {loadingSessions && sessions.length === 0 ? (
              <div className="flex items-center justify-center gap-2 py-8 text-[13px] text-muted">
                <Loader2 size={16} className="animate-spin text-brand" />
                Loading active sessions...
              </div>
            ) : sessions.length === 0 ? (
              <div className="p-6 text-center text-[13px] text-muted">
                <Globe size={24} className="mx-auto mb-2 text-muted/60" />
                <p className="font-medium text-ink">This Device (Current Session)</p>
                <p className="mt-1 text-[12px]">Your current web session is active.</p>
              </div>
            ) : (
              sessions.map((sess) => {
                const isCurrent = sess.isCurrent || sess.id === currentSessionId;
                const isRevoking = revokingId === sess.id;

                return (
                  <div
                    key={sess.id}
                    className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex items-start gap-3.5">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line bg-card shadow-xs">
                        {getDeviceIcon(sess.deviceType)}
                      </div>

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-[14px] font-semibold text-ink">
                            {sess.browser || "Web Browser"} on {sess.os || "Device"}
                          </p>

                          {isCurrent ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400">
                              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                              This device
                            </span>
                          ) : (
                            <span className="rounded-md bg-surface px-1.5 py-0.5 text-[11px] font-medium text-muted border border-line/60">
                              Other device
                            </span>
                          )}
                        </div>

                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-muted">
                          {sess.ipAddress && (
                            <span className="font-mono text-[11px]">
                              IP: {sess.ipAddress === "::1" || sess.ipAddress === "127.0.0.1" ? "Localhost" : sess.ipAddress}
                            </span>
                          )}
                          <span>•</span>
                          <span>
                            {isCurrent ? "Active now" : `Last active ${formatRelativeTime(sess.lastActiveAt)}`}
                          </span>
                          {sess.expiresAt && (
                            <>
                              <span>•</span>
                              <span className="text-[11px]">
                                Expires {new Date(sess.expiresAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pl-13 sm:pl-0">
                      {isCurrent ? (
                        <span className="inline-flex items-center gap-1 text-[12px] font-medium text-emerald-600 dark:text-emerald-400">
                          <CheckCircle2 size={14} />
                          Current session
                        </span>
                      ) : (
                        <button
                          onClick={() => handleRevokeSession(sess.id)}
                          disabled={isRevoking || revokingAll}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-card px-3 py-1.5 text-[12px] font-medium text-muted transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600 dark:hover:border-red-900/50 dark:hover:bg-red-950/20 dark:hover:text-red-400 disabled:opacity-50"
                        >
                          {isRevoking ? (
                            <Loader2 size={13} className="animate-spin text-red-600" />
                          ) : (
                            <LogOut size={13} />
                          )}
                          Revoke
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-line/60 pt-4 text-[12px] text-muted">
            <p>Need to sign out of this computer?</p>
            <button
              onClick={handleLogout}
              disabled={loggingOut}
              className="inline-flex items-center gap-1.5 font-semibold text-red-600 transition-colors hover:text-red-700 hover:underline disabled:opacity-50"
            >
              {loggingOut ? <Loader2 size={13} className="animate-spin" /> : <LogOut size={13} />}
              Sign out of Relay
            </button>
          </div>
        </section>
      </div>

      <ToastContainer toast={toast} onDone={() => setToast(null)} />
    </SettingsShell>
  );
}
