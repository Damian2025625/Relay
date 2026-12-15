"use client";

import { useCallback, useEffect, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import {
  Bell,
  Calendar,
  Check,
  ExternalLink,
  Loader2,
  Plug,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { useDashboard } from "../../context";
import SettingsShell from "@/components/dashboard/SettingsShell";
import { ToastContainer } from "@/components/dashboard/Toast";
import { CustomDropdown } from "@/components/dashboard/NewTaskModal";

const WEBHOOK_EVENTS = [
  { key: "assigned", label: "Task assigned", desc: "A task is assigned to a member." },
  { key: "comment", label: "New comment", desc: "Someone comments on a task." },
  { key: "mention", label: "Mention", desc: "A member is @mentioned." },
  { key: "approval_requested", label: "Approval requested", desc: "A task needs approval." },
];

function IntegrationsInner() {
  const searchParams = useSearchParams();
  const { workspaces, activeWorkspaceId } = useDashboard();
  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId) || workspaces[0] || null;
  const role = activeWorkspace?.role;
  const canManage = role === "owner" || role === "admin";

  const [webhook, setWebhook] = useState({ configured: false, enabled: false, provider: null, events: [], url: "" });
  const [google, setGoogle] = useState({ connected: false, enabled: false, calendarId: "primary", expired: false });
  const [calendars, setCalendars] = useState([]);
  const [linkedTasks, setLinkedTasks] = useState(0);
  const [lastSyncedAt, setLastSyncedAt] = useState(null);

  const [url, setUrl] = useState("");
  const [events, setEvents] = useState([]);
  const [showManualWebhook, setShowManualWebhook] = useState(false);
  const [confirmRemoveOpen, setConfirmRemoveOpen] = useState(false);
  const [busy, setBusy] = useState(null);
  const [toast, setToast] = useState(null);

  const load = useCallback(async () => {
    if (!activeWorkspace?.id) return;
    try {
      const res = await fetch(`/api/workspaces/${activeWorkspace.id}/integrations`);
      if (res.ok) {
        const data = await res.json();
        setWebhook(data.webhook || {});
        setGoogle((prev) => ({ ...(data.google || {}), expired: prev.expired && !data.google?.connected }));
        setUrl(data.webhook?.url || "");
        setEvents(data.webhook?.events || []);
      }
    } catch {}
  }, [activeWorkspace]);

  const loadCalendar = useCallback(async () => {
    if (!activeWorkspace?.id) return;
    try {
      const res = await fetch(`/api/integrations/google/sync?workspaceId=${activeWorkspace.id}`);
      if (res.ok) {
        const data = await res.json();
        if (data.expired) {
          setGoogle((prev) => ({ ...prev, connected: false, expired: true }));
        } else {
          setCalendars(data.calendars || []);
          setLinkedTasks(data.linkedTasks || 0);
          setLastSyncedAt(data.lastSyncedAt || null);
        }
      }
    } catch {}
  }, [activeWorkspace]);

  useEffect(() => {
    (async () => {
      await Promise.resolve(); // yield so setState is not synchronous within the effect
      await load();
    })();
  }, [load]);
  useEffect(() => {
    if (!google.connected) return;
    (async () => {
      await Promise.resolve(); // yield so setState is not synchronous within the effect
      await loadCalendar();
    })();
  }, [google.connected, loadCalendar]);

  // Google redirects back here after the OAuth handshake
  useEffect(() => {
    const status = searchParams.get("google");
    if (!status) return;
    (async () => {
      await Promise.resolve(); // yield so setState is not synchronous within the effect
      if (status === "connected") setToast("Google Calendar connected.");
      else if (status === "denied") setToast({ message: "Google Calendar was not connected.", type: "error" });
      else if (status === "error") setToast({ message: "Google Calendar could not be connected.", type: "error" });
      else setToast({ message: "Google Calendar could not be connected.", type: "error" });
      await load();
    })();
  }, [searchParams, load]);

  // Slack redirects back here after the OAuth handshake
  useEffect(() => {
    const status = searchParams.get("slack");
    if (!status) return;
    (async () => {
      await Promise.resolve();
      if (status === "connected") setToast("Slack connected.");
      else if (status === "denied") setToast({ message: "Slack authorization was cancelled.", type: "error" });
      else setToast({ message: "Slack could not be connected.", type: "error" });
      await load();
    })();
  }, [searchParams, load]);

  async function saveWebhook(patch) {
    setBusy("save-webhook");
    try {
      const res = await fetch(`/api/workspaces/${activeWorkspace.id}/integrations`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setToast({ message: data.error || "Could not save the webhook.", type: "error" });
      } else {
        setWebhook(data.webhook);
        setGoogle(data.google);
      }
    } catch {
      setToast({ message: "Something went wrong.", type: "error" });
    }
    setBusy(null);
  }

  async function sendTest() {
    setBusy("test");
    try {
      const res = await fetch(`/api/workspaces/${activeWorkspace.id}/integrations`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "test" }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setToast({ message: data.error || "The webhook did not accept the test message.", type: "error" });
      } else {
        setToast("Test message sent.");
      }
    } catch {
      setToast({ message: "Something went wrong.", type: "error" });
    }
    setBusy(null);
  }

  async function removeWebhook() {
    setConfirmRemoveOpen(false);
    setBusy("remove-webhook");
    try {
      const res = await fetch(`/api/workspaces/${activeWorkspace.id}/integrations?target=webhook`, {
        method: "DELETE",
      });
      if (res.ok) {
        setWebhook({ configured: false, enabled: false, provider: null, events: [], url: "", teamName: null, channel: null, oauthConfigured: webhook.oauthConfigured });
        setUrl("");
        setEvents([]);
        setToast("Slack / webhook disconnected.");
      }
    } catch {}
    setBusy(null);
  }

  async function saveGoogle(patch) {
    setBusy("save-google");
    try {
      const res = await fetch(`/api/workspaces/${activeWorkspace.id}/integrations`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) setGoogle(data.google);
    } catch {}
    setBusy(null);
  }

  async function disconnectGoogle() {
    if (!window.confirm("Disconnect Google Calendar? Linked tasks will be unlinked.")) return;
    setBusy("disconnect-google");
    try {
      const res = await fetch(`/api/workspaces/${activeWorkspace.id}/integrations?target=google`, {
        method: "DELETE",
      });
      if (res.ok) {
        setGoogle({ connected: false, enabled: false, calendarId: "primary" });
        setCalendars([]);
        setLinkedTasks(0);
        setToast("Google Calendar disconnected.");
      }
    } catch {}
    setBusy(null);
  }

  async function runSync() {
    setBusy("sync");
    try {
      const res = await fetch("/api/integrations/google/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workspaceId: activeWorkspace.id }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (data.expired || res.status === 401) {
          setGoogle((prev) => ({ ...prev, connected: false, expired: true }));
          setToast({ message: data.error || "Google authorization expired. Please reconnect.", type: "error" });
        } else {
          setToast({ message: data.error || "The sync failed.", type: "error" });
        }
      } else {
        setToast(
          `Sync done. ${data.created || 0} created, ${data.pushed || 0} pushed, ${data.pulled || 0} pulled back.`
        );
        loadCalendar();
      }
    } catch {
      setToast({ message: "Something went wrong.", type: "error" });
    }
    setBusy(null);
  }

  function toggleEvent(key) {
    const next = events.includes(key) ? events.filter((e) => e !== key) : [...events, key];
    setEvents(next);
    saveWebhook({ events: next });
  }

  return (
    <SettingsShell subtitle="Send task updates to Slack or Teams, and keep due dates in sync with Google Calendar.">
      {/* Slack / Teams */}
      <section className="rounded-2xl border border-line bg-card p-6">
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand/10 text-brand">
            <Bell size={17} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-[15px] font-bold text-ink">Slack or Teams</h2>
            <p className="mt-0.5 text-[13px] text-muted">
              Connect a Slack channel in one click or paste a Slack / Teams webhook URL to post task updates.
            </p>
          </div>
          {webhook.configured && canManage && (
            <button
              onClick={() => saveWebhook({ enabled: !webhook.enabled })}
              disabled={busy === "save-webhook"}
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:opacity-60 ${
                webhook.enabled ? "bg-brand" : "bg-line"
              }`}
              aria-label="Toggle webhook notifications"
              aria-checked={webhook.enabled}
              role="switch"
            >
              <span
                className={`flex h-5 w-5 items-center justify-center rounded-full bg-white shadow transition-transform ${
                  webhook.enabled ? "translate-x-[22px]" : "translate-x-0.5"
                }`}
              >
                {webhook.enabled ? <Check size={10} className="text-brand" /> : null}
              </span>
            </button>
          )}
        </div>

        {!canManage ? (
          <p className="mt-4 rounded-xl border border-line bg-surface px-4 py-3 text-[13px] text-muted">
            Only workspace owners and admins can change integrations.
          </p>
        ) : (
          <>
            <div className="mt-5 space-y-4">
              {/* 1-click Slack OAuth */}
              {(webhook.oauthConfigured || webhook.teamName || webhook.configured) && (
                <div className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <div className="text-[13px] font-semibold text-ink">
                      {webhook.teamName
                        ? `Connected to ${webhook.teamName}${webhook.channel ? ` · ${webhook.channel}` : ""}`
                        : webhook.configured
                          ? `Connected (${webhook.provider === "teams" ? "Microsoft Teams" : "Slack"} webhook)`
                          : "Connect with Slack"}
                    </div>
                    <div className="mt-0.5 text-[12px] text-muted">
                      {webhook.teamName || webhook.configured
                        ? "Task notifications are routed directly to your chosen channel."
                        : "Authorize Relay and pick a Slack channel without copying webhook URLs."}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {webhook.oauthConfigured && (
                      <a
                        href={`/api/slack/oauth?workspaceId=${activeWorkspace?.id}`}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3.5 py-2 text-[12px] font-semibold text-white transition-colors hover:bg-blue-700"
                      >
                        <ExternalLink size={13} />
                        {webhook.teamName ? "Reconnect Slack" : "Connect Slack"}
                      </a>
                    )}
                    {webhook.configured && (
                      <>
                        <button
                          type="button"
                          onClick={sendTest}
                          disabled={busy === "test"}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-card px-3 py-2 text-[12px] font-medium text-ink transition-colors hover:bg-surface disabled:opacity-50"
                        >
                          {busy === "test" ? <Loader2 size={13} className="animate-spin" /> : <Plug size={13} />}
                          Test
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmRemoveOpen(true)}
                          disabled={busy === "remove-webhook"}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-card px-3 py-2 text-[12px] font-medium text-red-600 transition-colors hover:bg-red-50 disabled:opacity-50"
                          title="Disconnect Slack / webhook"
                        >
                          <Trash2 size={13} />
                          Disconnect
                        </button>
                      </>
                    )}
                  </div>
                </div>
              )}

              {/* Manual Webhook URL (Slack / Teams) */}
              <div>
                <button
                  type="button"
                  onClick={() => setShowManualWebhook((v) => !v)}
                  className="text-[12px] font-medium text-brand hover:underline"
                >
                  {showManualWebhook || (!webhook.oauthConfigured && !webhook.teamName)
                    ? "Hide custom webhook URL"
                    : "Or paste a custom webhook URL (Slack / Microsoft Teams)"}
                </button>

                {(showManualWebhook || (!webhook.oauthConfigured && !webhook.teamName)) && (
                  <div className="mt-3">
                    <label className="mb-1.5 block text-[12px] font-semibold uppercase tracking-wider text-muted">
                      Webhook URL
                    </label>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <input
                        type="url"
                        value={url}
                        onChange={(e) => setUrl(e.target.value)}
                        placeholder="https://hooks.slack.com/services/..."
                        className="min-w-0 flex-1 rounded-lg border border-line bg-card px-3 py-2.5 text-[13px] text-ink placeholder:text-faint focus:border-brand focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => saveWebhook({ webhookUrl: url })}
                        disabled={busy === "save-webhook" || !url.trim()}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-4 py-2.5 text-[13px] font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
                      >
                        {busy === "save-webhook" && <Loader2 size={13} className="animate-spin" />}
                        Save
                      </button>
                    </div>
                    {webhook.provider && !webhook.teamName && (
                      <p className="mt-1.5 text-[12px] text-muted">
                        Detected {webhook.provider === "teams" ? "Microsoft Teams" : "Slack"} webhook.
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>

            {webhook.configured && (
              <div className="mt-5">
                <p className="mb-1.5 text-[12px] font-semibold uppercase tracking-wider text-muted">
                  Post to the channel when
                </p>
                <div className="divide-y divide-line overflow-hidden rounded-xl border border-line">
                  {WEBHOOK_EVENTS.map((ev) => {
                    const on = events.includes(ev.key);
                    return (
                      <button
                        key={ev.key}
                        onClick={() => toggleEvent(ev.key)}
                        disabled={busy === "save-webhook"}
                        className="flex w-full items-center gap-3 bg-card px-4 py-3 text-left transition-colors hover:bg-surface disabled:opacity-60"
                      >
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                            on ? "border-brand bg-brand text-white" : "border-line bg-card"
                          }`}
                        >
                          {on && <Check size={12} />}
                        </span>
                        <span className="min-w-0">
                          <span className="block text-[13px] font-semibold text-ink">{ev.label}</span>
                          <span className="block text-[12px] text-muted">{ev.desc}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        )}
      </section>

      {/* Google Calendar */}
      <section className="mt-6 rounded-2xl border border-line bg-card p-6">
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand/10 text-brand">
            <Calendar size={17} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-[15px] font-bold text-ink">Google Calendar</h2>
            <p className="mt-0.5 text-[13px] text-muted">
              Two way sync between task due dates and your calendar.
            </p>
          </div>
          {google.connected && canManage && (
            <button
              onClick={() => saveGoogle({ googleEnabled: !google.enabled })}
              disabled={busy === "save-google"}
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:opacity-60 ${
                google.enabled ? "bg-brand" : "bg-line"
              }`}
              aria-label="Toggle Google Calendar sync"
              aria-checked={google.enabled}
              role="switch"
            >
              <span
                className={`flex h-5 w-5 items-center justify-center rounded-full bg-white shadow transition-transform ${
                  google.enabled ? "translate-x-[22px]" : "translate-x-0.5"
                }`}
              >
                {google.enabled ? <Check size={10} className="text-brand" /> : null}
              </span>
            </button>
          )}
        </div>

        {!canManage ? (
          <p className="mt-4 rounded-xl border border-line bg-surface px-4 py-3 text-[13px] text-muted">
            Only workspace owners and admins can change integrations.
          </p>
        ) : !google.connected ? (
          <div className="mt-5 space-y-3">
            {google.expired && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 dark:border-amber-900/30 dark:bg-amber-950/30 p-3 text-[12px] text-amber-700 dark:text-amber-400">
                Google authorization expired or was revoked. Reconnect below to restore synchronization.
              </div>
            )}
            <div>
              <a
                href={`/api/integrations/google/connect?workspaceId=${activeWorkspace.id}`}
                className="inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2.5 text-[13px] font-semibold text-white transition-colors hover:bg-blue-700"
              >
                <Calendar size={14} />
                {google.expired ? "Reconnect Google Calendar" : "Connect Google Calendar"}
                <ExternalLink size={12} />
              </a>
            </div>
            <p className="text-[12px] text-muted">
              You will be sent to Google to approve access. Relay only reads and writes calendar events.
            </p>
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            <div>
              <label className="mb-1.5 block text-[12px] font-semibold uppercase tracking-wider text-muted">
                Calendar
              </label>
              <CustomDropdown
                value={google.calendarId || "primary"}
                options={[
                  { id: "primary", label: "My primary calendar" },
                  ...calendars
                    .filter((c) => c.id !== "primary")
                    .map((c) => ({ id: c.id, label: c.name })),
                ]}
                onChange={(id) => saveGoogle({ calendarId: id })}
                placeholder="Select a calendar"
              />
            </div>

            <div className="rounded-xl border border-line bg-surface px-4 py-3 text-[12px] text-muted">
              <p>
                <span className="font-semibold text-ink">{linkedTasks}</span> task
                {linkedTasks === 1 ? "" : "s"} linked to Google Calendar.
              </p>
              {lastSyncedAt && (
                <p className="mt-1">Last synced {new Date(lastSyncedAt).toLocaleString()}.</p>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                onClick={runSync}
                disabled={busy === "sync" || !google.enabled}
                className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-4 py-2.5 text-[13px] font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
              >
                {busy === "sync" ? <Loader2 size={13} className="animate-spin" /> : <RefreshCw size={13} />}
                Sync now
              </button>
              <button
                onClick={disconnectGoogle}
                disabled={busy === "disconnect-google"}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-2.5 text-[13px] font-medium text-red-600 transition-colors hover:bg-red-50 disabled:opacity-50"
              >
                <Trash2 size={13} />
                Disconnect
              </button>
            </div>
          </div>
        )}
      </section>

      {confirmRemoveOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4">
          <div className="w-full max-w-sm rounded-2xl border border-line bg-card p-6 shadow-xl">
            <h3 className="text-base font-semibold text-ink">
              Disconnect Slack / Webhook?
            </h3>
            <p className="mt-2 text-[13px] text-muted">
              Relay will stop posting task updates to your Slack or Teams channel. You can reconnect at any time.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmRemoveOpen(false)}
                className="rounded-lg border border-line bg-surface px-3.5 py-2 text-[13px] font-medium text-ink hover:bg-surface/80"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={removeWebhook}
                className="rounded-lg bg-red-600 px-3.5 py-2 text-[13px] font-semibold text-white hover:bg-red-700"
              >
                Disconnect
              </button>
            </div>
          </div>
        </div>
      )}

      <ToastContainer toast={toast} onDone={() => setToast(null)} />
    </SettingsShell>
  );
}

export default function IntegrationsPage() {
  return (
    <Suspense>
      <IntegrationsInner />
    </Suspense>
  );
}
