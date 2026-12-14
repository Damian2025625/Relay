"use client";

import { useCallback, useEffect, useState } from "react";
import { Bell, Loader2, Check } from "lucide-react";
import SettingsShell from "@/components/dashboard/SettingsShell";
import { ToastContainer } from "@/components/dashboard/Toast";

export default function NotificationSettingsPage() {
  const [events, setEvents] = useState([]);
  const [preferences, setPreferences] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(null);
  const [toast, setToast] = useState(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/notification-preferences");
      if (res.ok) {
        const data = await res.json();
        setEvents(data.events || []);
        setPreferences(data.preferences || {});
      }
    } catch {}
    setLoading(false);
  }, []);

  useEffect(() => {
    (async () => {
      await Promise.resolve(); // yield so setState is not synchronous within the effect
      await load();
    })();
  }, [load]);

  async function toggle(event, key, value) {
    const prev = preferences[event] || {};
    const next = { ...prev, [key]: value };
    setPreferences((p) => ({ ...p, [event]: next }));
    setSaving(`${event}:${key}`);
    try {
      const res = await fetch("/api/notification-preferences", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ updates: [{ event, [key]: value }] }),
      });
      if (!res.ok) throw new Error("failed");
      const data = await res.json();
      if (data.preferences) setPreferences(data.preferences);
    } catch {
      setPreferences((p) => ({ ...p, [event]: prev }));
      setToast({ message: "Could not save that preference.", type: "error" });
    }
    setSaving(null);
  }

  if (loading) {
    return (
      <SettingsShell subtitle="Choose what Relay tells you about.">
        <div className="flex items-center justify-center py-16">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-brand border-t-transparent" />
        </div>
      </SettingsShell>
    );
  }

  return (
    <SettingsShell subtitle="Choose what Relay tells you about.">
      <div className="overflow-hidden rounded-2xl border border-line bg-card">
        {/* Header row */}
        <div className="flex items-center gap-3 border-b border-line bg-surface px-5 py-4">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand/10 text-brand">
            <Bell size={17} />
          </span>
          <div>
            <h2 className="text-[15px] font-bold text-ink">Notifications</h2>
            <p className="text-[13px] text-muted">In-app shows in the bell menu. Email sends a copy to your inbox.</p>
          </div>
        </div>

        {/* Column labels */}
        <div className="hidden grid-cols-[1fr_110px_110px] gap-3 border-b border-line px-5 py-2.5 sm:grid">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">Event</span>
          <span className="text-center text-[11px] font-semibold uppercase tracking-wider text-muted">In app</span>
          <span className="text-center text-[11px] font-semibold uppercase tracking-wider text-muted">Email</span>
        </div>

        <div className="divide-y divide-line">
          {events.map((ev) => {
            const pref = preferences[ev.key] || { inApp: false, email: false };
            return (
              <div key={ev.key} className="grid grid-cols-1 gap-3 px-5 py-4 sm:grid-cols-[1fr_110px_110px] sm:items-center">
                <div className="min-w-0">
                  <p className="text-[14px] font-semibold text-ink">{ev.label}</p>
                  <p className="mt-0.5 text-[12px] text-muted">{ev.desc}</p>
                </div>

                <div className="flex items-center gap-2 sm:justify-center">
                  <span className="text-[12px] text-muted sm:hidden">In app</span>
                  {!ev.emailOnly ? (
                    <Toggle
                      checked={!!pref.inApp}
                      busy={saving === `${ev.key}:inApp`}
                      onChange={(v) => toggle(ev.key, "inApp", v)}
                      label={`Toggle ${ev.label} in-app notifications`}
                    />
                  ) : (
                    <span className="text-[12px] text-faint sm:text-[13px]">-</span>
                  )}
                </div>

                <div className="flex items-center gap-2 sm:justify-center">
                  <span className="text-[12px] text-muted sm:hidden">Email</span>
                  <Toggle
                    checked={!!pref.email}
                    busy={saving === `${ev.key}:email`}
                    onChange={(v) => toggle(ev.key, "email", v)}
                    label={`Toggle ${ev.label} email notifications`}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <p className="mt-4 text-[12px] text-muted">
        The daily digest is a single morning email with everything due today. Turn off the per-event emails if you only want the digest.
      </p>

      <ToastContainer toast={toast} onDone={() => setToast(null)} />
    </SettingsShell>
  );
}

function Toggle({ checked, onChange, busy, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => !busy && onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
        checked ? "bg-brand" : "bg-line"
      } ${busy ? "opacity-60" : ""}`}
    >
      <span
        className={`flex h-5 w-5 items-center justify-center rounded-full bg-white shadow transition-transform ${
          checked ? "translate-x-[22px]" : "translate-x-0.5"
        }`}
      >
        {busy ? (
          <Loader2 size={10} className="animate-spin text-brand" />
        ) : checked ? (
          <Check size={10} className="text-brand" />
        ) : null}
      </span>
    </button>
  );
}
