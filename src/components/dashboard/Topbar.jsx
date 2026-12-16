"use client";

import { useState, useRef, useEffect, useCallback, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createPortal } from "react-dom";
import { Bell, Plus, Search, ChevronDown, CheckCheck, Menu, Sun, Moon, Brain } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import NewProjectModal from "./NewProjectModal";
import NewTaskModal from "./NewTaskModal";
import AIChatModal from "./AIChatModal";
import { subscribeChannel } from "@/lib/realtime-client";
import { timeAgo, TYPE_META, describeNotification, notificationTarget } from "@/lib/notifications";
import { toggleTheme, subscribeDark, getDarkSnapshot, getDarkServerSnapshot } from "@/lib/theme";
import { Skeleton } from "@/components/Skeleton";

export default function Topbar({ user, workspaceName, workspaceRole, boards = [], activeBoardId, activeWorkspaceId, onSelectBoard, onBoardsChange, presenceMembers = [], onOpenNav }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [showAiChat, setShowAiChat] = useState(false);
  const [creating, setCreating] = useState(false);
  const ref = useRef(null);

  // Notification bell state
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifLoading, setNotifLoading] = useState(false);
  const [notifPos, setNotifPos] = useState({ top: 0, right: 0 });
  const notifRef = useRef(null);
  const notifLoadedRef = useRef(false);
  const darkMode = useSyncExternalStore(subscribeDark, getDarkSnapshot, getDarkServerSnapshot);

  function toggleNotif() {
    if (!notifOpen && notifRef.current) {
      const rect = notifRef.current.getBoundingClientRect();
      const vw = window.innerWidth;
      // Anchor under the bell, but clamp so the panel never spills past the left edge on mobile
      const panelW = Math.min(380, vw - 24);
      const right = Math.max(8, Math.min(vw - rect.right, vw - panelW - 8));
      setNotifPos({ top: rect.bottom + 6, right });
    }
    setNotifOpen((v) => !v);
  }

  const onBoard = activeBoardId && boards.some((b) => b.id === activeBoardId);
  const canCreateProject = workspaceRole === "owner" || workspaceRole === "admin";
  const canCreateTask = workspaceRole === "owner" || workspaceRole === "admin" || workspaceRole === "editor";
  const showActionBtn = onBoard ? canCreateTask : canCreateProject;

  const loadNotifs = useCallback(async () => {
    setNotifLoading(true);
    try {
      const res = await fetch("/api/notifications?limit=8");
      if (res.ok) {
        const data = await res.json();
        setNotifications(data.notifications || []);
        setUnreadCount(data.unreadCount || 0);
      }
    } catch {}
    setNotifLoading(false);
  }, []);

  // Fetch count on mount + realtime updates
  useEffect(() => {
    if (!user?.id) return;
    let alive = true;
    fetch("/api/notifications?unread=1&limit=1")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (alive && d?.unreadCount != null) setUnreadCount(d.unreadCount); })
      .catch(() => {});
    const unsub = subscribeChannel(`private-user-${user.id}`, "notification:new", (data) => {
      if (!alive) return;
      setUnreadCount((c) => c + 1);
      if (data?.notification) {
        setNotifications((prev) => [data.notification, ...prev]);
      }
    });
    return () => { alive = false; unsub(); };
  }, [user?.id]);

  // Load full list when dropdown first opens
  useEffect(() => {
    if (notifOpen && !notifLoadedRef.current) {
      notifLoadedRef.current = true;
      loadNotifs();
    }
  }, [notifOpen, loadNotifs]);

  // Close bell dropdown on outside click (check both bell and portal panel)
  useEffect(() => {
    if (!notifOpen) return;
    function handleClick(e) {
      const inBell = notifRef.current && notifRef.current.contains(e.target);
      const inPanel = document.getElementById("notif-panel") && document.getElementById("notif-panel").contains(e.target);
      if (!inBell && !inPanel) setNotifOpen(false);
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [notifOpen]);

  async function markNotifRead(n) {
    setNotifOpen(false);
    if (!n.read) {
      try {
        await fetch(`/api/notifications/${n.id}`, { method: "PATCH" });
        setNotifications((prev) => prev.map((x) => (x.id === n.id ? { ...x, read: true } : x)));
        setUnreadCount((c) => Math.max(0, c - 1));
      } catch {}
    }
    router.push(notificationTarget(n));
  }

  async function markAllNotifsRead() {
    if (unreadCount === 0) return;
    try {
      await fetch("/api/notifications", { method: "PATCH" });
      setNotifications((prev) => prev.map((x) => ({ ...x, read: true })));
      setUnreadCount(0);
    } catch {}
  }

  async function dismissNotif(e, n) {
    e.stopPropagation();
    try {
      await fetch(`/api/notifications/${n.id}`, { method: "DELETE" });
      setNotifications((prev) => prev.filter((x) => x.id !== n.id));
      if (!n.read) setUnreadCount((c) => Math.max(0, c - 1));
    } catch {}
  }

  useEffect(() => {
    function handleClick(e) {
      if (ref.current && !ref.current.contains(e.target)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  // Keyboard shortcut ⌘J / Ctrl+J for AI Assistant
  useEffect(() => {
    function handleKeyDown(e) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "j") {
        e.preventDefault();
        setShowAiChat((v) => !v);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  async function createProject(projectName, columns) {
    if (!projectName || creating) return;
    setCreating(true);
    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: projectName, workspaceId: activeWorkspaceId, columns }),
      });
      const text = await res.text();
      const data = text ? JSON.parse(text) : {};
      if (res.ok) {
        setShowModal(false);
        setOpen(false);
        await onBoardsChange?.();
        router.push(`/dashboard?b=${data.board.id}`);
      } else {
        console.error("Create project failed:", data);
      }
    } catch (err) {
      console.error("Create project error:", err);
    }
    setCreating(false);
  }

  return (
    <header className="relative z-40 flex min-h-16 h-[calc(4rem+env(safe-area-inset-top,0px))] pt-[env(safe-area-inset-top,0px)] items-center justify-between gap-2 border-b border-line bg-card px-3 md:px-4">
      <div className="flex min-w-0 flex-1 items-center gap-1">
        {/* Mobile: open slide-over nav */}
        <button
          onClick={onOpenNav}
          title="Open menu"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-ink transition-colors hover:bg-surface md:hidden"
        >
          <Menu size={18} />
        </button>
        {/* Project switcher */}
        <div className="relative min-w-0 max-w-[170px] xs:max-w-[240px] sm:max-w-[340px] md:max-w-[460px] lg:max-w-[600px]" ref={ref}>
        {boards.length > 0 ? (
          <button
            onClick={() => setOpen(!open)}
            className="flex min-w-0 max-w-full items-center gap-1.5 overflow-hidden rounded-lg px-2 py-1.5 transition-colors hover:bg-surface"
          >
            <span className="min-w-0 truncate text-[18px] font-semibold text-ink">
              {onBoard ? boards.find((b) => b.id === activeBoardId)?.name : workspaceName || "Workspace"}
            </span>
            <ChevronDown size={16} className={`shrink-0 text-muted transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
          </button>
        ) : (
          <div className="flex min-w-0 max-w-full items-center gap-2 overflow-hidden px-2 py-1.5">
            <span className="min-w-0 truncate text-[18px] font-semibold text-ink">
              {workspaceName || "Workspace"}
            </span>
          </div>
        )}

        <AnimatePresence>
          {open && boards.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: -4, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -4, scale: 0.98 }}
              transition={{ duration: 0.15, ease: "easeOut" }}
              className="absolute left-0 top-full z-50 mt-1 w-[280px] max-w-[calc(100vw-1.5rem)] rounded-lg border border-line bg-card py-1.5 shadow-lg"
            >
              <p className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted">
                Projects
              </p>
              {boards.map((board) => (
                <button
                  key={board.id}
                  onClick={() => { setOpen(false); router.push(`/dashboard?b=${board.id}`); }}
                  className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-[13px] text-ink transition-colors hover:bg-surface"
                >
                  <span className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded bg-brand text-[11px] font-bold text-white">
                    {board.name.charAt(0).toUpperCase()}
                  </span>
                  <span className="flex-1 truncate">{board.name}</span>
                </button>
              ))}

              <div className="my-1 border-t border-line" />

              {canCreateProject && (
                <button
                  onClick={() => { setOpen(false); setShowModal(true); }}
                  className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-[13px] font-medium text-brand transition-colors hover:bg-surface"
                >
                  <Plus size={14} />
                  New project
                </button>
              )}

              <div className="my-1 border-t border-line" />
              <a
                href="/dashboard/projects"
                onClick={() => setOpen(false)}
                className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-[13px] text-muted transition-colors hover:bg-surface hover:text-ink"
              >
                Manage projects
              </a>
            </motion.div>
          )}
        </AnimatePresence>
        </div>
      </div>

      {/* Right side. shrink-0 keeps these at their designed size so the project
          switcher on the left is the only thing that yields when space is tight. */}
      <div className="flex shrink-0 items-center gap-2 sm:gap-3">
        {/* Search: full box from xl (1280px), icon below. At 1024 the 260px box plus
            the rest of the controls leaves too little room for the project name. */}
        <button
          onClick={() => window.dispatchEvent(new Event("open-search"))}
          className="hidden h-9 w-[260px] items-center gap-2.5 rounded-lg border border-line bg-card px-3 text-left transition-colors hover:bg-surface xl:flex"
        >
          <Search size={15} className="text-muted" />
          <span className="flex-1 text-[13px] text-muted">Search</span>
          <kbd className="rounded border border-line bg-surface px-1.5 py-0.5 text-[11px] font-medium text-muted">
            ⌘ + K
          </kbd>
        </button>
        <button
          onClick={() => window.dispatchEvent(new Event("open-search"))}
          title="Search"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line text-ink transition-colors hover:bg-surface xl:hidden"
        >
          <Search size={16} />
        </button>

        {/* Ask AI — same 36px square as the bell and theme toggle, so the only
            thing that marks it as AI is the icon itself. */}
        <button
          onClick={() => setShowAiChat(true)}
          title="Relay AI Assistant (⌘J / Ctrl+J)"
          aria-label="Ask AI"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line text-brand transition-colors hover:bg-brand/10 hover:border-brand/40"
        >
          <Brain size={16} />
        </button>

        {/* Theme toggle */}
        <button
          onClick={() => toggleTheme()}
          title={darkMode ? "Switch to light mode" : "Switch to dark mode"}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line text-ink transition-colors hover:bg-surface"
        >
          {darkMode ? <Sun size={16} /> : <Moon size={16} />}
        </button>

        {/* Notifications */}
        <div ref={notifRef}>
          <button
            onClick={toggleNotif}
            title="Notifications"
            className={`relative flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line transition-colors hover:bg-surface ${
              notifOpen ? "bg-surface" : ""
            }`}
          >
            <Bell size={17} className="text-ink" />
            {unreadCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-bold leading-none text-white">
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            )}
          </button>

          {notifOpen &&
            createPortal(
              <motion.div
                id="notif-panel"
                initial={{ opacity: 0, y: -4, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -4, scale: 0.98 }}
                transition={{ duration: 0.15, ease: "easeOut" }}
                style={{ position: "fixed", top: notifPos.top, right: notifPos.right, zIndex: 70 }}
                className="w-[min(380px,calc(100vw-1.5rem))] rounded-lg border border-line bg-card shadow-lg"
              >
                <div className="flex items-center justify-between border-b border-line px-4 py-3">
                  <p className="text-[14px] font-semibold text-ink">Notifications</p>
                  <button
                    onClick={markAllNotifsRead}
                    disabled={unreadCount === 0}
                    className="flex items-center gap-1 rounded-md px-2 py-1 text-[12px] font-medium text-muted transition-colors hover:bg-surface hover:text-ink disabled:opacity-40"
                  >
                    <CheckCheck size={13} />
                    Mark all read
                  </button>
                </div>

                <div className="max-h-[420px] overflow-y-auto">
                  {notifLoading ? (
                    <div className="divide-y divide-line">
                      {Array.from({ length: 4 }).map((_, i) => (
                        <div key={i} className="flex items-start gap-3 px-4 py-3.5">
                          <Skeleton className="h-8 w-8 shrink-0 rounded-lg" />
                          <div className="min-w-0 flex-1 space-y-1.5">
                            <Skeleton className="h-3.5 w-3/4" />
                            <Skeleton className="h-3 w-1/3" />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : notifications.length === 0 ? (
                    <div className="flex flex-col items-center gap-2 py-10 text-center">
                      <Bell size={28} className="text-[#D1D5DB]" />
                      <p className="text-[13px] font-medium text-ink">Nothing here yet.</p>
                      <p className="text-[12px] text-muted">Assignments, comments, and mentions will show up here.</p>
                    </div>
                  ) : (
                    notifications.slice(0, 8).map((n) => {
                      const meta = TYPE_META[n.type] || { icon: Bell, color: "#6B6B6B" };
                      const Icon = meta.icon;
                      return (
                        <div
                          key={n.id}
                          role="button"
                          tabIndex={0}
                          onClick={() => markNotifRead(n)}
                          onKeyDown={(e) => { if (e.key === "Enter") markNotifRead(n); }}
                          className={`group relative flex w-full cursor-pointer items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-surface/70 ${
                            !n.read ? "bg-brand/[0.04]" : ""
                          }`}
                        >
                          {!n.read && (
                            <span className="absolute left-1 top-1/2 h-1.5 w-1.5 -translate-y-1/2 rounded-full bg-brand" />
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
                            <span className="mt-0.5 block text-[11px] text-muted">{timeAgo(n.createdAt)}</span>
                          </span>
                          <span
                            role="button"
                            tabIndex={-1}
                            onClick={(e) => dismissNotif(e, n)}
                            onKeyDown={(e) => { if (e.key === "Enter") dismissNotif(e, n); }}
                            className="flex h-6 w-6 flex-shrink-0 cursor-pointer items-center justify-center rounded-md text-[11px] text-muted opacity-0 transition-opacity hover:bg-red-50 hover:text-red-500 group-hover:opacity-100"
                            title="Dismiss"
                          >
                            ✕
                          </span>
                        </div>
                      );
                    })
                  )}
                </div>

                <div className="border-t border-line p-1.5">
                  <button
                    onClick={() => { setNotifOpen(false); router.push("/dashboard/inbox"); }}
                    className="flex w-full items-center justify-center gap-1.5 rounded-md py-2 text-[13px] font-medium text-brand transition-colors hover:bg-surface"
                  >
                    View all in Inbox →
                  </button>
                </div>
              </motion.div>,
              document.body
            )}
        </div>

        {/* Avatar stack: board presence + me */}
        {(() => {
          const others = presenceMembers.filter((m) => m.id !== user?.id);
          return (
            <div
              className="flex shrink-0 items-center -space-x-4"
              title={others.length > 0 ? `${others.length} other${others.length === 1 ? "" : "s"} viewing this board` : user?.name || user?.email || "User"}
            >
              {others.slice(0, 5).map((m) => (
                <span
                  key={m.id}
                  style={m.avatar?.startsWith("#") ? { backgroundColor: m.avatar } : {}}
                  className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full border-2 border-white bg-brand text-[11px] font-bold text-white"
                  title={`${m.name} (online)`}
                >
                  {m.avatar && !m.avatar.startsWith("#") ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={m.avatar} alt="" className="h-full w-full rounded-full object-cover" />
                  ) : (
                    m.name?.charAt(0)?.toUpperCase() || m.email?.charAt(0)?.toUpperCase() || "?"
                  )}
                </span>
              ))}
              {others.length > 5 && (
                <span className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-white bg-surface text-[11px] font-semibold text-muted dark:border-black">
                  +{others.length - 5}
                </span>
              )}
              <Link
                href="/dashboard/settings/account"
                className="relative block rounded-full transition-transform hover:scale-105"
                title={`${user?.name || user?.email || "User"} - Account Settings`}
              >
                <span
                  style={user?.avatar?.startsWith("#") ? { backgroundColor: user.avatar } : {}}
                  className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full border-2 border-white bg-brand text-[13px] font-semibold text-white shadow-xs"
                >
                  {user?.avatar && !user.avatar.startsWith("#") ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={user.avatar} alt="" className="h-full w-full object-cover" />
                  ) : (
                    user?.name?.charAt(0)?.toUpperCase() || user?.email?.charAt(0)?.toUpperCase() || "U"
                  )}
                </span>
                {/* Active / online indicator */}
                <span className="absolute top-6.5 left-6 h-2.5 w-2.5 rounded-full border-2 border-white bg-green-500" />
              </Link>
            </div>
          );
        })()}

        {/* New Project / New Task */}
        {showActionBtn && (
          <button
            onClick={() => {
              if (onBoard) {
                setShowTaskModal(true);
              } else {
                setShowModal(true);
              }
            }}
            className="flex h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg bg-brand px-3 text-[13px] font-semibold text-white transition-colors hover:bg-blue-700 sm:px-4"
          >
            <Plus size={15} strokeWidth={2.5} />
            <span className="hidden sm:inline">{onBoard ? "New Task" : "New Project"}</span>
          </button>
        )}
      </div>

      {/* New Project Modal */}
      <NewProjectModal
        open={showModal}
        onClose={() => setShowModal(false)}
        onCreate={createProject}
        creating={creating}
        workspaceId={activeWorkspaceId}
      />

      {/* New Task Modal */}
      <NewTaskModal
        open={showTaskModal}
        onClose={() => setShowTaskModal(false)}
        boardId={activeBoardId}
        onCreated={onBoardsChange}
      />

      {/* AI Chat Assistant Modal */}
      <AIChatModal
        open={showAiChat}
        onClose={() => setShowAiChat(false)}
        user={user}
        workspaceId={activeWorkspaceId}
        workspaceName={workspaceName}
        boardId={activeBoardId}
        boardName={boards.find((b) => b.id === activeBoardId)?.name}
      />
    </header>
  );
}
