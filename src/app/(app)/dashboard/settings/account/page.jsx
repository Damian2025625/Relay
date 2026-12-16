"use client";

import { useEffect, useState, useCallback, useRef } from "react";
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
  Lock,
  Download,
  Trash2,
  Eye,
  EyeOff,
  Palette,
  Camera,
  Upload,
  X,
} from "lucide-react";
import { useDashboard } from "../../context";
import SettingsShell from "@/components/dashboard/SettingsShell";
import { ToastContainer } from "@/components/dashboard/Toast";
import { Skeleton } from "@/components/Skeleton";

const AVATAR_COLORS = [
  { name: "Brand Blue", value: "#2563EB" },
  { name: "Indigo", value: "#4F46E5" },
  { name: "Violet", value: "#7C3AED" },
  { name: "Emerald", value: "#059669" },
  { name: "Rose", value: "#E11D48" },
  { name: "Amber", value: "#D97706" },
  { name: "Slate", value: "#475569" },
];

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
  const fileInputRef = useRef(null);
  const [name, setName] = useState("");
  const [avatar, setAvatar] = useState("");
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);

  // Password state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState(null);

  // Export state
  const [exporting, setExporting] = useState(false);

  // Delete state
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState("");
  const [deletePassword, setDeletePassword] = useState("");
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState(null);

  // Sessions state
  const [sessions, setSessions] = useState([]);
  const [currentSessionId, setCurrentSessionId] = useState(null);
  const [loadingSessions, setLoadingSessions] = useState(true);
  const [revokingId, setRevokingId] = useState(null);
  const [revokingAll, setRevokingAll] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    (async () => {
      await Promise.resolve(); // yield so setState is not synchronous within the effect
      if (user?.name) setName(user.name);
      if (user?.avatar) {
        setAvatar(user.avatar);
      } else {
        setAvatar("#2563EB");
      }
    })();
  }, [user?.name, user?.avatar]);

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
    (async () => {
      await Promise.resolve(); // yield so setState is not synchronous within the effect
      await loadSessions();
    })();
  }, [loadSessions]);

  async function handleAvatarUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setToast({ message: "Please select an image file (PNG, JPG, WebP).", type: "error" });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setToast({ message: "Image must be 5MB or smaller.", type: "error" });
      return;
    }

    setUploadingAvatar(true);
    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/account/avatar", {
        method: "POST",
        body: formData,
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok && data.avatarUrl) {
        setAvatar(data.avatarUrl);
        setToast("Photo uploaded successfully");
        await loadWorkspaces();
      } else {
        setToast({ message: data.error || "Failed to upload photo.", type: "error" });
      }
    } catch {
      setToast({ message: "Something went wrong uploading photo.", type: "error" });
    } finally {
      setUploadingAvatar(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function handleRemovePhoto() {
    setUploadingAvatar(true);
    try {
      const res = await fetch("/api/account/avatar", { method: "DELETE" });
      if (res.ok) {
        setAvatar("#2563EB");
        setToast("Photo removed");
        await loadWorkspaces();
      } else {
        setToast({ message: "Failed to remove photo.", type: "error" });
      }
    } catch {
      setToast({ message: "Something went wrong.", type: "error" });
    } finally {
      setUploadingAvatar(false);
    }
  }

  async function saveProfile() {
    if (!name.trim() || saving) return;
    setSaving(true);
    try {
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), avatar }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setToast("Profile updated successfully");
        await loadWorkspaces();
      } else {
        setToast({ message: data.error || "Failed to save profile.", type: "error" });
      }
    } catch {
      setToast({ message: "Something went wrong.", type: "error" });
    }
    setSaving(false);
  }

  async function handleChangePassword(e) {
    e.preventDefault();
    setPasswordError(null);

    if (newPassword.length < 8) {
      setPasswordError("New password must be at least 8 characters long.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordError("New passwords do not match.");
      return;
    }

    setSavingPassword(true);
    try {
      const res = await fetch("/api/account/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setToast("Password updated successfully");
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
      } else {
        setPasswordError(data.error || "Failed to update password.");
      }
    } catch {
      setPasswordError("Something went wrong. Please check your connection.");
    } finally {
      setSavingPassword(false);
    }
  }

  async function handleExportData() {
    if (exporting) return;
    setExporting(true);
    try {
      const res = await fetch("/api/account/export");
      if (!res.ok) throw new Error("Export failed");
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `relay-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      setToast("Data export downloaded");
    } catch {
      setToast({ message: "Failed to download data export.", type: "error" });
    } finally {
      setExporting(false);
    }
  }

  async function handleDeleteAccount(e) {
    e.preventDefault();
    setDeleteError(null);

    if (deleteConfirmation !== "DELETE") {
      setDeleteError('Please type "DELETE" exactly to confirm.');
      return;
    }

    if (!deletePassword) {
      setDeleteError("Password is required.");
      return;
    }

    setDeletingAccount(true);
    try {
      const res = await fetch("/api/account/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmation: deleteConfirmation, password: deletePassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setShowDeleteModal(false);
        router.push("/login?message=account_deleted");
      } else {
        setDeleteError(data.error || "Failed to delete account.");
      }
    } catch {
      setDeleteError("Something went wrong. Please check your connection.");
    } finally {
      setDeletingAccount(false);
    }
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
  const hasPhoto = avatar && (avatar.startsWith("/") || avatar.startsWith("http"));

  return (
    <SettingsShell subtitle="Your personal profile, active devices, and security.">
      <div className="space-y-6">
        {/* Profile Card */}
        <section className="rounded-2xl border border-line bg-card p-6">
          <h2 className="text-[15px] font-bold text-ink">Profile</h2>
          <p className="mt-0.5 text-[13px] text-muted">How you appear to teammates across Relay.</p>

          {/* Avatar preview and upload */}
          <div className="mt-5 flex flex-wrap items-center gap-4">
            {hasPhoto ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={avatar}
                alt={user?.name || "Avatar"}
                className="h-16 w-16 shrink-0 rounded-full object-cover ring-4 ring-brand/10 shadow-xs"
              />
            ) : (
              <span
                style={{ backgroundColor: avatar || "#2563EB" }}
                className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full text-[22px] font-bold text-white shadow-sm ring-4 ring-brand/10 transition-colors"
              >
                {(name || user?.name || user?.email || "?").charAt(0).toUpperCase()}
              </span>
            )}

            <div className="min-w-0">
              <p className="truncate text-[15px] font-semibold text-ink">{name || user?.name}</p>
              <p className="truncate text-[13px] text-muted">{user?.email}</p>

              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png, image/jpeg, image/jpg, image/webp"
                  onChange={handleAvatarUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploadingAvatar}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-[12px] font-semibold text-ink transition-colors hover:bg-line/40 disabled:opacity-50"
                >
                  {uploadingAvatar ? (
                    <Loader2 size={13} className="animate-spin text-brand" />
                  ) : (
                    <Camera size={13} className="text-brand" />
                  )}
                  {hasPhoto ? "Change photo" : "Upload photo"}
                </button>

                {hasPhoto && (
                  <button
                    type="button"
                    onClick={handleRemovePhoto}
                    disabled={uploadingAvatar}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50/50 px-2.5 py-1.5 text-[12px] font-medium text-red-600 transition-colors hover:bg-red-100 dark:border-red-900/30 dark:bg-red-950/20 dark:text-red-400 disabled:opacity-50"
                  >
                    <Trash2 size={12} />
                    Remove photo
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Avatar color swatches */}
          <div className="mt-5 pt-3.5 border-t border-line/60">
            <label className="mb-2 block text-[12px] font-semibold uppercase tracking-wider text-muted">
              Initials color {hasPhoto && <span className="normal-case font-normal">(used if photo is removed)</span>}
            </label>
            <div className="flex flex-wrap items-center gap-2.5">
              {AVATAR_COLORS.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  onClick={() => setAvatar(c.value)}
                  title={c.name}
                  style={{ backgroundColor: c.value }}
                  className={`h-7 w-7 rounded-full shadow-xs transition-transform hover:scale-110 flex items-center justify-center ${
                    avatar === c.value ? "ring-2 ring-offset-2 ring-brand scale-110" : ""
                  }`}
                >
                  {avatar === c.value && <CheckCircle2 size={14} className="text-white" />}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-5">
            <label className="mb-1.5 block text-[12px] font-semibold uppercase tracking-wider text-muted">
              Display name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") saveProfile();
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
              <Mail size={15} className="shrink-0 text-muted" />
              <span className="min-w-0 flex-1 truncate text-[14px] text-ink">{user?.email}</span>
              <span className="shrink-0 rounded-full bg-card px-2 py-0.5 text-[11px] font-medium text-muted">
                Can&apos;t be changed
              </span>
            </div>
          </div>

          <div className="mt-5 flex justify-end">
            <button
              onClick={saveProfile}
              disabled={saving || !name.trim()}
              className="inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2 text-[13px] font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-40"
            >
              {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
              Save profile
            </button>
          </div>
        </section>

        {/* Password & Security Card */}
        <section className="rounded-2xl border border-line bg-card p-6">
          <div className="flex items-center gap-2">
            <Lock size={18} className="text-brand" />
            <h2 className="text-[15px] font-bold text-ink">Password & Security</h2>
          </div>
          <p className="mt-0.5 text-[13px] text-muted">Update your password to keep your account secure.</p>

          {passwordError && (
            <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-[13px] text-red-600 dark:border-red-900/30 dark:bg-red-950/30 dark:text-red-400">
              {passwordError}
            </div>
          )}

          <form onSubmit={handleChangePassword} className="mt-5 space-y-4 max-w-md">
            <div>
              <label className="mb-1.5 block text-[12px] font-semibold uppercase tracking-wider text-muted">
                Current password
              </label>
              <div className="relative">
                <input
                  type={showCurrentPassword ? "text" : "password"}
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                  placeholder="••••••••"
                  className="w-full rounded-lg border border-line bg-card px-3 py-2 pr-10 text-[13px] text-ink focus:border-brand focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-ink"
                  tabIndex={-1}
                >
                  {showCurrentPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-[12px] font-semibold uppercase tracking-wider text-muted">
                New password
              </label>
              <div className="relative">
                <input
                  type={showNewPassword ? "text" : "password"}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                  minLength={8}
                  placeholder="••••••••"
                  className="w-full rounded-lg border border-line bg-card px-3 py-2 pr-10 text-[13px] text-ink focus:border-brand focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword(!showNewPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-ink"
                  tabIndex={-1}
                >
                  {showNewPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-[12px] font-semibold uppercase tracking-wider text-muted">
                Confirm new password
              </label>
              <input
                type={showNewPassword ? "text" : "password"}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                minLength={8}
                placeholder="••••••••"
                className="w-full rounded-lg border border-line bg-card px-3 py-2 text-[13px] text-ink focus:border-brand focus:outline-none"
              />
              {newPassword && confirmPassword && newPassword !== confirmPassword && (
                <p className="mt-1 text-[11px] text-red-500">Passwords do not match</p>
              )}
            </div>

            <button
              type="submit"
              disabled={savingPassword || !currentPassword || !newPassword || newPassword.length < 8 || newPassword !== confirmPassword}
              className="inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2 text-[13px] font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-40"
            >
              {savingPassword ? <Loader2 size={14} className="animate-spin" /> : <Lock size={14} />}
              Update password
            </button>
          </form>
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
              <div className="divide-y divide-line">
                {Array.from({ length: 2 }).map((_, i) => (
                  <div key={i} className="flex items-center gap-3 px-4 py-3.5">
                    <Skeleton className="h-7 w-7 shrink-0 rounded-lg" />
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <Skeleton className="h-3.5 w-44" />
                      <Skeleton className="h-3 w-28" />
                    </div>
                    <Skeleton className="h-5 w-16 shrink-0 rounded-full" />
                  </div>
                ))}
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

        {/* Data & Privacy Card */}
        <section className="rounded-2xl border border-line bg-card p-6">
          <div className="flex items-center gap-2">
            <Download size={18} className="text-brand" />
            <h2 className="text-[15px] font-bold text-ink">Data & Privacy</h2>
          </div>
          <p className="mt-0.5 text-[13px] text-muted">
            Export a full copy of your account data, workspaces, boards, and tasks.
          </p>

          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-xl border border-line bg-surface/50 p-4">
            <div>
              <p className="text-[14px] font-semibold text-ink">Export account archive</p>
              <p className="text-[12px] text-muted">Download all your data in JSON format.</p>
            </div>
            <button
              onClick={handleExportData}
              disabled={exporting}
              className="inline-flex items-center gap-2 rounded-lg border border-line bg-card px-4 py-2 text-[13px] font-medium text-ink transition-colors hover:bg-surface disabled:opacity-50"
            >
              {exporting ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
              Export JSON
            </button>
          </div>
        </section>

        {/* Danger Zone */}
        <section className="rounded-2xl border border-red-200 bg-red-50/30 dark:border-red-900/40 dark:bg-red-950/10 p-6">
          <div className="flex items-center gap-2">
            <AlertTriangle size={18} className="text-red-600 dark:text-red-400" />
            <h2 className="text-[15px] font-bold text-red-900 dark:text-red-300">Danger Zone</h2>
          </div>
          <p className="mt-0.5 text-[13px] text-red-700/80 dark:text-red-400/80">
            Irreversible actions regarding your account and workspace data.
          </p>

          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-xl border border-red-200/80 bg-card p-4 dark:border-red-900/40">
            <div>
              <p className="text-[14px] font-semibold text-ink">Delete account</p>
              <p className="text-[12px] text-muted">
                Permanently delete your account, owned workspaces, and associated data.
              </p>
            </div>
            <button
              onClick={() => {
                setDeleteConfirmation("");
                setDeletePassword("");
                setDeleteError(null);
                setShowDeleteModal(true);
              }}
              className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-[13px] font-semibold text-white transition-colors hover:bg-red-700"
            >
              <Trash2 size={14} />
              Delete account
            </button>
          </div>
        </section>
      </div>

      {/* Account Deletion Confirmation Modal */}
      {showDeleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-line bg-card p-6 shadow-2xl animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-100 dark:bg-red-950 text-red-600 dark:text-red-400">
                  <AlertTriangle size={20} />
                </div>
                <div>
                  <h3 className="text-[16px] font-bold text-ink">Delete account</h3>
                  <p className="text-[12px] text-muted">This action is permanent and cannot be undone.</p>
                </div>
              </div>
              <button
                onClick={() => setShowDeleteModal(false)}
                className="rounded-lg p-1 text-muted hover:bg-surface hover:text-ink"
              >
                <X size={18} />
              </button>
            </div>

            <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3.5 text-[12px] text-red-800 dark:border-red-900/40 dark:bg-red-950/30 dark:text-red-300 leading-relaxed">
              Deleting your account will erase your user profile, all workspaces where you are the owner, and all tasks, comments, and notes you created.
            </div>

            {deleteError && (
              <p className="mt-3 text-[12px] font-medium text-red-600 dark:text-red-400">{deleteError}</p>
            )}

            <form onSubmit={handleDeleteAccount} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-[12px] font-semibold text-ink">
                  Type <span className="font-mono text-red-600">DELETE</span> to confirm
                </label>
                <input
                  type="text"
                  value={deleteConfirmation}
                  onChange={(e) => setDeleteConfirmation(e.target.value)}
                  placeholder="DELETE"
                  required
                  className="mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2 text-[13px] text-ink focus:border-red-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-ink">Enter your password</label>
                <input
                  type="password"
                  value={deletePassword}
                  onChange={(e) => setDeletePassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  className="mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2 text-[13px] text-ink focus:border-red-500 focus:outline-none"
                />
              </div>

              <div className="mt-5 flex justify-end gap-2 pt-2 border-t border-line">
                <button
                  type="button"
                  onClick={() => setShowDeleteModal(false)}
                  className="rounded-lg border border-line px-4 py-2 text-[13px] font-medium text-ink hover:bg-surface"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={deletingAccount || deleteConfirmation !== "DELETE" || !deletePassword}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-4 py-2 text-[13px] font-semibold text-white hover:bg-red-700 disabled:opacity-40"
                >
                  {deletingAccount ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                  Permanently delete account
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ToastContainer toast={toast} onDone={() => setToast(null)} />
    </SettingsShell>
  );
}
