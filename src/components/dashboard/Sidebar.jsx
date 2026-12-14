"use client";

import { useState, useRef, useEffect, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  LayoutDashboard,
  CheckSquare,
  BarChart3,
  FolderKanban,
  Users,
  Inbox,
  Settings,
  ClipboardList,
  FileText,
  MessageSquare,
  UserPlus,
  ChevronDown,
  ChevronsLeft,
  ChevronsRight,
  Plus,
  Check,
  Keyboard,
  LogOut,
  User as UserIcon,
} from "lucide-react";
import InviteModal from "./InviteModal";
import { invitableRoles } from "@/lib/invite-roles";
import { subscribeChannel } from "@/lib/realtime-client";

const navItems = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/dashboard/tasks", label: "My Tasks", icon: CheckSquare },
  { href: "/dashboard/reports", label: "Reports", icon: BarChart3 },
  { href: "/dashboard/forms", label: "Forms", icon: ClipboardList },
  { href: "/dashboard/notes", label: "Notes", icon: FileText },
  { href: "/dashboard/chat", label: "Chat", icon: MessageSquare },
];

const bottomNavItems = [
  { href: "/dashboard/teams", label: "Teams", icon: Users },
  { href: "/dashboard/inbox", label: "Inbox", icon: Inbox },
  { href: "/dashboard/settings", label: "Settings", icon: Settings },
];

export default function Sidebar({ user, workspaces = [], activeWorkspaceId, onSelectWorkspace, onNavigate }) {
  const router = useRouter();
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [wsOpen, setWsOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [showInvite, setShowInvite] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const wsRef = useRef(null);
  const userRef = useRef(null);

  async function handleLogout() {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } catch {
      router.push("/login");
    }
  }

  // Listen for global toggle-sidebar shortcut (Ctrl+\ or [)
  useEffect(() => {
    function handleToggle() {
      setCollapsed((prev) => !prev);
    }
    window.addEventListener("relay:toggle-sidebar", handleToggle);
    return () => window.removeEventListener("relay:toggle-sidebar", handleToggle);
  }, []);
  // Collapse is a desktop-only affordance; the mobile drawer is always full width
  const isMobile = useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia("(max-width: 767px)");
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia("(max-width: 767px)").matches,
    () => false
  );
  const isCollapsed = collapsed && !isMobile;

  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId) || workspaces[0] || null;
  const initial = activeWorkspace?.name?.charAt(0)?.toUpperCase() || "W";
  const canInvite = invitableRoles(activeWorkspace?.role).length > 0;

  useEffect(() => {
    if (!user?.id) return;
    let alive = true;
    fetch("/api/notifications?unread=1&limit=1")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (alive && d?.unreadCount != null) setUnreadCount(d.unreadCount); })
      .catch(() => { });
    const unsub = subscribeChannel(`private-user-${user.id}`, "notification:new", () => {
      if (alive) setUnreadCount((c) => c + 1);
    });
    return () => { alive = false; unsub(); };
  }, [user?.id]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await Promise.resolve(); // yield so setState is not synchronous within the effect
      if (cancelled) return;
      if (pathname === "/dashboard/inbox") setUnreadCount(0);
    })();
    return () => { cancelled = true; };
  }, [pathname]);

  useEffect(() => {
    function handleClick(e) {
      if (wsRef.current && !wsRef.current.contains(e.target)) {
        setWsOpen(false);
      }
      if (userRef.current && !userRef.current.contains(e.target)) {
        setUserMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  return (
    <aside
      className={`relative z-40 flex h-screen h-[100dvh] max-h-[100dvh] w-[280px] flex-col border-r border-line bg-card transition-all duration-300 pt-[env(safe-area-inset-top,0px)] pb-[env(safe-area-inset-bottom,0px)] ${isCollapsed ? "md:w-[72px]" : "md:w-[280px]"
        }`}
    >
      {/* Logo + collapse toggle */}
      <div className={`relative flex items-center px-5 pt-5 pb-4 ${isCollapsed ? "justify-center" : "justify-between"}`}>
        <Link href="/dashboard" className="flex items-center overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/logo-full-black.png"
            alt="Relay"
            className={`h-7 w-auto transition-all duration-300 ${isCollapsed ? "w-0 opacity-0" : "w-auto opacity-100"
              }`}
          />
          {isCollapsed && (
            <svg viewBox="0 0 24 24" fill="none" className="h-7 w-7 flex-shrink-0">
              <path d="M13 2L4 14h6l-1 8 9-12h-6l1-8z" fill="#0A0A0A" />
            </svg>
          )}
        </Link>
        <button
          onClick={() => setCollapsed(!collapsed)}
          className={`hidden h-7 w-7 items-center justify-center rounded-md text-muted transition-colors hover:bg-surface hover:text-ink md:flex ${isCollapsed ? "absolute -right-3 top-5 z-10 border border-line bg-card" : ""
            }`}
          title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {isCollapsed ? <ChevronsRight size={14} /> : <ChevronsLeft size={16} />}
        </button>
      </div>

      {/* Workspace switcher */}
      <div className="relative px-3 pb-3" ref={wsRef}>
        <button
          onClick={() => setWsOpen(!wsOpen)}
          className={`flex w-full items-center rounded-lg bg-surface transition-colors hover:bg-row ${isCollapsed ? "justify-center px-0 py-2.5" : "gap-3 px-3 py-2.5"
            }`}
          title={activeWorkspace?.name || "Workspace"}
        >
          <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-brand text-[14px] font-bold text-white">
            {initial}
          </span>
          {!isCollapsed && (
            <>
              <span className="flex-1 truncate text-left text-[14px] font-medium text-ink">
                {activeWorkspace?.name || "Workspace"}
              </span>
              <ChevronDown size={16} className={`flex-shrink-0 text-muted transition-transform ${wsOpen ? "rotate-180" : ""}`} />
            </>
          )}
        </button>

        <AnimatePresence>
          {wsOpen && (
            <motion.div
              initial={{ opacity: 0, y: -4, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -4, scale: 0.98 }}
              transition={{ duration: 0.15, ease: "easeOut" }}
              className={`absolute z-50 mt-1 rounded-lg border border-line bg-card py-1.5 shadow-lg ${isCollapsed ? "left-[64px] w-[220px]" : "left-3 right-3"
                }`}
            >
              <p className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted">
                Workspaces
              </p>
              {workspaces.map((ws) => (
                <button
                  key={ws.id}
                  onClick={() => { onSelectWorkspace?.(ws.id); setWsOpen(false); }}
                  className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-[13px] text-ink transition-colors hover:bg-surface"
                >
                  <span className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded bg-brand text-[11px] font-bold text-white">
                    {ws.name.charAt(0).toUpperCase()}
                  </span>
                  <span className="flex-1 truncate">{ws.name}</span>
                  {ws.id === activeWorkspace?.id && <Check size={14} className="flex-shrink-0 text-brand" />}
                </button>
              ))}
              <div className="my-1 border-t border-line" />
              <Link
                href="/workspace"
                onClick={() => setWsOpen(false)}
                className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-[13px] font-medium text-brand transition-colors hover:bg-surface"
              >
                <Plus size={14} />
                Create workspace
              </Link>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-1 overflow-y-auto">
        {navItems.map((item) => {
          const active = item.href === "/dashboard" ? pathname === "/dashboard" : pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              title={item.label}
              className={`mb-0.5 flex items-center rounded-lg text-[14px] font-medium transition-colors ${isCollapsed ? "justify-center px-0 py-2.5" : "gap-3 px-3 py-2.5"
                } ${active ? "bg-brand text-white" : "text-ink hover:bg-surface"}`}
            >
              <Icon size={18} strokeWidth={active ? 2.2 : 2} className="flex-shrink-0" />
              {!isCollapsed && item.label}
            </Link>
          );
        })}

        {/* Projects nav */}
        <Link
          href="/dashboard/projects"
          onClick={onNavigate}
          title="Projects"
          className={`mb-0.5 flex items-center rounded-lg text-[14px] font-medium transition-colors ${isCollapsed ? "justify-center px-0 py-2.5" : "gap-3 px-3 py-2.5"
            } ${pathname === "/dashboard/projects" ? "bg-brand text-white" : "text-ink hover:bg-surface"}`}
        >
          <FolderKanban size={18} className="flex-shrink-0" />
          {!isCollapsed && "Projects"}
        </Link>

        <div className="my-2" />

        {bottomNavItems.map((item) => {
          const active = pathname.startsWith(item.href);
          const Icon = item.icon;
          const showBadge = item.href === "/dashboard/inbox" && unreadCount > 0;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              title={showBadge ? `${item.label} (${unreadCount} unread)` : item.label}
              className={`mb-0.5 flex items-center rounded-lg text-[14px] font-medium transition-colors ${isCollapsed ? "justify-center px-0 py-2.5" : "gap-3 px-3 py-2.5"
                } ${active ? "bg-brand text-white" : "text-ink hover:bg-surface"}`}
            >
              <span className="relative flex-shrink-0">
                <Icon size={18} strokeWidth={active ? 2.2 : 2} />
                {showBadge && (
                  <span className="absolute -right-1.5 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-bold leading-none text-white">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                )}
              </span>
              {!isCollapsed && item.label}
            </Link>
          );
        })}

        <button
          onClick={() => window.dispatchEvent(new CustomEvent("relay:open-shortcuts"))}
          className={`flex w-full items-center rounded-lg px-3 py-2 text-[13px] font-medium text-muted transition-colors hover:bg-surface hover:text-ink ${
            isCollapsed ? "justify-center px-0" : "gap-3"
          }`}
          title="Keyboard shortcuts (?)"
        >
          <Keyboard size={18} className="flex-shrink-0" />
          {!isCollapsed && (
            <>
              <span className="flex-1 text-left">Shortcuts</span>
              <kbd className="rounded border border-line bg-surface px-1.5 py-0.5 text-[10px] font-mono text-muted">?</kbd>
            </>
          )}
        </button>
      </nav>

      {/* Invite members */}
      {canInvite && (
        <div className="px-3 pb-2">
          <button
            onClick={() => setShowInvite(true)}
            title="Invite members"
            className={`flex w-full items-center rounded-lg border border-line transition-colors hover:bg-surface ${isCollapsed ? "justify-center px-0 py-3" : "gap-3 px-3 py-3"
              }`}
          >
            <UserPlus size={18} className="flex-shrink-0 text-brand" />
            {!isCollapsed && (
              <div className="text-left">
                <p className="text-[13px] font-semibold text-brand">Invite members</p>
                <p className="text-[12px] text-muted">Collaborate with your team</p>
              </div>
            )}
          </button>
        </div>
      )}

      <InviteModal
        open={showInvite}
        onClose={() => setShowInvite(false)}
        workspaceId={activeWorkspace?.id}
        workspaceName={activeWorkspace?.name}
        myRole={activeWorkspace?.role}
      />

      {/* User */}
      <div className="relative px-3 pb-4" ref={userRef}>
        <div
          onClick={() => setUserMenuOpen((v) => !v)}
          className={`group flex cursor-pointer items-center rounded-lg px-3 py-2.5 transition-colors hover:bg-surface ${
            isCollapsed ? "justify-center px-0" : "gap-3"
          }`}
          title={user?.name || "User"}
        >
          <span
            style={user?.avatar?.startsWith("#") ? { backgroundColor: user.avatar } : {}}
            className="flex h-8 w-8 flex-shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand text-[12px] font-semibold text-white shadow-xs"
          >
            {user?.avatar && !user.avatar.startsWith("#") ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={user.avatar} alt="" className="h-full w-full object-cover" />
            ) : (
              user?.name?.charAt(0)?.toUpperCase() || "U"
            )}
          </span>
          {!isCollapsed && (
            <>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <p className="truncate text-[13px] font-medium text-ink">
                    {user?.name || "User"}
                  </p>
                  {activeWorkspace?.role && (
                    <span
                      className={`flex-shrink-0 rounded px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide ${
                        activeWorkspace.role === "owner"
                          ? "bg-brand/10 text-brand"
                          : activeWorkspace.role === "admin"
                            ? "bg-purple-50 text-purple-600"
                            : activeWorkspace.role === "editor"
                              ? "bg-surface text-muted"
                              : "bg-amber-50 text-amber-600"
                      }`}
                    >
                      {activeWorkspace.role}
                    </span>
                  )}
                </div>
                <p className="truncate text-[12px] text-muted">
                  {user?.email || ""}
                </p>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setUserMenuOpen((v) => !v);
                }}
                className="flex-shrink-0 rounded p-1 text-muted transition-colors hover:bg-line/50 hover:text-ink"
                title="Account menu"
              >
                <span className="text-[16px] leading-none">···</span>
              </button>
            </>
          )}
        </div>

        {/* User Popover Menu */}
        <AnimatePresence>
          {userMenuOpen && (
            <motion.div
              initial={{ opacity: 0, y: 6, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 4, scale: 0.98 }}
              transition={{ duration: 0.15 }}
              className={`absolute z-50 rounded-xl border border-line bg-card p-1.5 shadow-xl ${
                isCollapsed
                  ? "bottom-2 left-full ml-2 w-56"
                  : "bottom-full left-3 right-3 mb-2"
              }`}
            >
              <div className="border-b border-line px-3 py-2.5">
                <p className="truncate text-[13px] font-semibold text-ink">{user?.name || "User"}</p>
                <p className="truncate text-[11px] text-muted">{user?.email || ""}</p>
              </div>

              <div className="pt-1">
                <Link
                  href="/dashboard/settings/account"
                  onClick={() => setUserMenuOpen(false)}
                  className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-[13px] font-medium text-ink transition-colors hover:bg-surface"
                >
                  <UserIcon size={14} className="text-muted" />
                  Account Settings
                </Link>

                <button
                  onClick={handleLogout}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-[13px] font-medium text-red-600 transition-colors hover:bg-red-50 dark:hover:bg-red-950/20"
                >
                  <LogOut size={14} />
                  Sign out
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </aside>
  );
}
