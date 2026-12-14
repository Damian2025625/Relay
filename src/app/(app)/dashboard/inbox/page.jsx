"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  Inbox, CheckCheck, Trash2, Loader2, Bell,
} from "lucide-react";
import { subscribeChannel } from "@/lib/realtime-client";
import { timeAgo, TYPE_META, describeNotification, notificationTarget } from "@/lib/notifications";

export default function InboxPage() {
  const router = useRouter();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all"); // all | unread
  const [userId, setUserId] = useState(null);
  const loadedRef = useRef(false);

  const load = useCallback(async (unreadOnly = false) => {
    try {
      const res = await fetch(`/api/notifications${unreadOnly ? "?unread=1" : ""}`);
      if (res.ok) {
        const data = await res.json();
        setNotifications(data.notifications || []);
        setUnreadCount(data.unreadCount || 0);
      }
    } catch {}
    setLoading(false);
  }, []);

  useEffect(() => {
    if (loadedRef.current) return;
    loadedRef.current = true;
    load();
    fetch("/api/auth/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setUserId(d?.user?.id || null))
      .catch(() => {});
  }, [load]);

  // Realtime: prepend new notifications
  useEffect(() => {
    if (!userId) return;
    const unsub = subscribeChannel(`private-user-${userId}`, "notification:new", (data) => {
      if (data?.notification) {
        setNotifications((prev) => [data.notification, ...prev]);
        setUnreadCount((c) => c + 1);
      }
    });
    return unsub;
  }, [userId]);

  async function markRead(n) {
    if (n.read) return navigate(n);
    try {
      await fetch(`/api/notifications/${n.id}`, { method: "PATCH" });
      setNotifications((prev) => prev.map((x) => (x.id === n.id ? { ...x, read: true } : x)));
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch {}
    navigate(n);
  }

  function navigate(n) {
    router.push(notificationTarget(n));
  }

  async function markAllRead() {
    if (unreadCount === 0) return;
    try {
      await fetch("/api/notifications", { method: "PATCH" });
      setNotifications((prev) => prev.map((x) => ({ ...x, read: true })));
      setUnreadCount(0);
    } catch {}
  }

  async function dismiss(n) {
    try {
      await fetch(`/api/notifications/${n.id}`, { method: "DELETE" });
      setNotifications((prev) => prev.filter((x) => x.id !== n.id));
      if (!n.read) setUnreadCount((c) => Math.max(0, c - 1));
    } catch {}
  }

  const visible = filter === "unread" ? notifications.filter((n) => !n.read) : notifications;

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-[22px] font-bold tracking-tight text-ink">Inbox</h1>
            <p className="mt-1 text-[13px] text-muted">
              {unreadCount > 0 ? `You have ${unreadCount} unread notification${unreadCount === 1 ? "" : "s"}.` : "You're all caught up."}
            </p>
          </div>
          <button
            onClick={markAllRead}
            disabled={unreadCount === 0}
            className="flex h-8 items-center gap-1.5 rounded-lg border border-line bg-card px-3 text-[12px] font-medium text-muted transition-colors hover:bg-surface hover:text-ink disabled:opacity-40"
          >
            <CheckCheck size={13} />
            Mark all read
          </button>
        </div>

        {/* Filter tabs */}
        <div className="mt-5 flex items-center gap-1 border-b border-line">
          {[
            { id: "all", label: "All" },
            { id: "unread", label: "Unread", count: unreadCount },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFilter(tab.id)}
              className={`relative -mb-px flex items-center gap-1.5 px-3 py-2 text-[13px] font-medium transition-colors ${
                filter === tab.id ? "text-ink" : "text-muted hover:text-ink"
              }`}
            >
              {tab.label}
              {tab.count > 0 && (
                <span className={`flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[10px] font-bold ${
                  filter === tab.id ? "bg-brand/10 text-brand" : "bg-surface text-muted"
                }`}>
                  {tab.count}
                </span>
              )}
              {filter === tab.id && <span className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-brand" />}
            </button>
          ))}
        </div>

        {/* List */}
        {loading ? (
          <div className="mt-16 flex items-center justify-center gap-2 text-[13px] text-muted">
            <Loader2 size={16} className="animate-spin" />
            Loading...
          </div>
        ) : visible.length === 0 ? (
          <div className="mt-16 flex flex-col items-center gap-3 text-center">
            <Inbox size={40} className="text-[#D1D5DB]" />
            <p className="text-[14px] font-medium text-ink">
              {filter === "unread" ? "No unread notifications." : "Nothing here yet."}
            </p>
            <p className="text-[13px] text-muted">
              {filter === "unread"
                ? "You're all caught up."
                : "Assignments, comments, mentions, and invites will show up here."}
            </p>
          </div>
        ) : (
          <div className="mt-2">
            {visible.map((n) => {
              const meta = TYPE_META[n.type] || { icon: Bell, color: "#6B6B6B" };
              const Icon = meta.icon;
              return (
                <div
                  key={n.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => markRead(n)}
                  onKeyDown={(e) => { if (e.key === "Enter") markRead(n); }}
                  className={`group relative flex w-full cursor-pointer items-start gap-3 rounded-lg px-3 py-3 text-left transition-colors hover:bg-surface/70 ${
                    !n.read ? "bg-brand/[0.04]" : ""
                  }`}
                >
                  {!n.read && (
                    <span className="absolute left-0.5 top-1/2 h-1.5 w-1.5 -translate-y-1/2 rounded-full bg-brand" />
                  )}
                  <span
                    className="mt-0.5 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full"
                    style={{ backgroundColor: `${meta.color}15`, color: meta.color }}
                  >
                    <Icon size={15} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={`block text-[13px] leading-5 ${n.read ? "text-muted" : "text-ink"}`}>
                      {describeNotification(n)}
                    </span>
                    {n.data?.excerpt && (
                      <span className="mt-0.5 block truncate text-[12px] italic text-muted">
                        &quot;{n.data.excerpt}&quot;
                      </span>
                    )}
                    <span className="mt-0.5 block text-[11px] text-muted">{timeAgo(n.createdAt)}</span>
                  </span>
                  <span
                    role="button"
                    tabIndex={-1}
                    onClick={(e) => { e.stopPropagation(); dismiss(n); }}
                    onKeyDown={(e) => { if (e.key === "Enter") { e.stopPropagation(); dismiss(n); } }}
                    className="flex h-7 w-7 flex-shrink-0 cursor-pointer items-center justify-center rounded-md text-muted opacity-0 transition-opacity hover:bg-red-50 hover:text-red-500 group-hover:opacity-100"
                    title="Dismiss"
                  >
                    <Trash2 size={13} />
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
