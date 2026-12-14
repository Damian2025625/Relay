"use client";

import { useEffect, useState, useCallback, useRef, useMemo, Suspense } from "react";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { motion } from "framer-motion";
import Sidebar from "@/components/dashboard/Sidebar";
import Topbar from "@/components/dashboard/Topbar";
import CommandPalette from "@/components/dashboard/CommandPalette";
import ShortcutsModal from "@/components/dashboard/ShortcutsModal";
import ImportProjectModal from "@/components/dashboard/ImportProjectModal";
import { ToastContainer } from "@/components/dashboard/Toast";
import { useGlobalShortcuts } from "@/lib/useGlobalShortcuts";
import { DashboardContext } from "./context";
import { subscribeChannel, subscribePresence } from "@/lib/realtime-client";

function ParamSync({ boards, activeBoardId, onSelectBoard }) {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const b = searchParams.get("b");
  const restoredRef = useRef(false);

  // No ?b= in the URL (e.g. /dashboard/inbox after a reload): restore the
  // last active board so presence and the topbar project switcher keep working.
  useEffect(() => {
    if (restoredRef.current) return;
    if (b) {
      restoredRef.current = true;
      return;
    }
    if (boards.length === 0) return;
    restoredRef.current = true;
    const saved = window.localStorage.getItem("relay-active-board");
    if (saved && boards.some((x) => x.id === saved)) {
      onSelectBoard(saved, true);
    } else if (saved) {
      window.localStorage.removeItem("relay-active-board");
    }
  }, [b, boards, onSelectBoard]);

  useEffect(() => {
    // Only sync ?b= on the board page itself
    if (pathname !== "/dashboard") return;
    // Only update if URL param ?b= differs from current activeBoardId,
    // and ALWAYS pass skipUrl=true because the browser is ALREADY on this URL.
    if (b && b !== activeBoardId) {
      onSelectBoard(b, true);
    }
  }, [b, activeBoardId, onSelectBoard, pathname]);

  return null;
}

function DashboardInner({ user, workspaces, activeWorkspaceId, setActiveWorkspaceId, activeBoardId, selectBoard, loadWorkspaces, children }) {
  const router = useRouter();
  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId) || workspaces[0] || null;
  const boards = activeWorkspace?.boards || [];
  const [focusMode, setFocusMode] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const [presence, setPresence] = useState({ boardId: null, members: [] });
  const [toast, setToast] = useState(null);
  const [showCommandPalette, setShowCommandPalette] = useState(false);
  const [showShortcutsModal, setShowShortcutsModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const pathname = usePathname();

  // Listen for global toasts ("relay:toast")
  useEffect(() => {
    function onToast(e) {
      if (e.detail) setToast(e.detail);
    }
    window.addEventListener("relay:toast", onToast);
    return () => window.removeEventListener("relay:toast", onToast);
  }, []);

  // Listen for open-search event (e.g. from Topbar search button)
  useEffect(() => {
    function onOpenSearch() {
      setShowCommandPalette(true);
    }
    function onOpenShortcuts() {
      setShowShortcutsModal(true);
    }
    window.addEventListener("open-search", onOpenSearch);
    window.addEventListener("relay:open-shortcuts", onOpenShortcuts);
    return () => {
      window.removeEventListener("open-search", onOpenSearch);
      window.removeEventListener("relay:open-shortcuts", onOpenShortcuts);
    };
  }, []);

  // Global Context-Aware Keyboard Shortcuts
  useGlobalShortcuts({
    workspaceId: activeWorkspaceId,
    activeBoardId,
    onOpenCommandPalette: () => setShowCommandPalette(true),
    onOpenShortcuts: () => setShowShortcutsModal(true),
    onOpenNewTask: () => {
      if (activeBoardId) {
        window.dispatchEvent(new CustomEvent("relay:open-new-task"));
      } else {
        router.push("/dashboard/projects");
      }
    },
    onOpenNewProject: () => {
      router.push("/dashboard/projects");
    },
    onOpenImport: () => setShowImportModal(true),
    onToggleSidebar: () => setNavOpen((v) => !v),
  });

  // Presence: who else is viewing the active board (shown in the topbar)
  useEffect(() => {
    if (!activeBoardId) return;
    const unsub = subscribePresence(`presence-board-${activeBoardId}`, (members) => {
      setPresence({ boardId: activeBoardId, members });
    });
    return unsub;
  }, [activeBoardId]);

  // Exit focus mode when navigating away from the board page;
  // always close the mobile nav drawer
  useEffect(() => {
    (async () => {
      await Promise.resolve(); // yield so setState is not synchronous within the effect
      if (pathname !== "/dashboard") setFocusMode(false);
      setNavOpen(false);
    })();
  }, [pathname]);

  // Background Google Calendar auto-sync
  useEffect(() => {
    if (!activeWorkspaceId) return;

    let busy = false;
    async function triggerAutoSync() {
      if (busy) return;
      busy = true;
      try {
        await fetch("/api/integrations/google/sync", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ workspaceId: activeWorkspaceId }),
        });
      } catch {
      } finally {
        busy = false;
      }
    }

    // 1. Trigger sync on load / workspace switch
    triggerAutoSync();

    // 2. Periodic background sync every 2 minutes
    const interval = setInterval(triggerAutoSync, 120_000);

    // 3. Trigger sync when returning to this browser tab
    function onFocus() {
      triggerAutoSync();
    }
    window.addEventListener("focus", onFocus);

    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", onFocus);
    };
  }, [activeWorkspaceId]);

  return (
    <DashboardContext.Provider
      value={{
        user,
        workspaces,
        activeWorkspace,
        activeWorkspaceId,
        setActiveWorkspaceId,
        boards,
        activeBoardId,
        selectBoard,
        loadWorkspaces,
        focusMode,
        setFocusMode,
      }}
    >
      <div className="flex h-screen h-[100dvh] max-h-[100dvh] overflow-hidden bg-card">
        {/* Mobile: backdrop for the slide-over nav */}
        {navOpen && (
          <div
            className="fixed inset-0 z-[45] bg-black/40 md:hidden"
            onClick={() => setNavOpen(false)}
            aria-hidden
          />
        )}
        <motion.div
          initial={false}
          animate={{ width: focusMode ? 0 : "auto", opacity: focusMode ? 0 : 1 }}
          transition={{ duration: 0.35, ease: [0.4, 0, 0.2, 1] }}
          className={`fixed inset-y-0 left-0 z-50 shrink-0 transition-transform duration-300 ease-in-out md:relative md:inset-auto md:z-auto md:transition-none ${
            navOpen ? "translate-x-0" : "-translate-x-full"
          } md:translate-x-0 ${focusMode ? "overflow-hidden pointer-events-none" : ""}`}
          inert={focusMode || undefined}
        >
          <Sidebar
            user={user}
            workspaces={workspaces}
            activeWorkspaceId={activeWorkspace?.id}
            onSelectWorkspace={(id) => { setActiveWorkspaceId(id); selectBoard(null); }}
            onNavigate={() => setNavOpen(false)}
          />
        </motion.div>
        <div className="flex flex-1 flex-col overflow-hidden">
          <motion.div
            initial={false}
            animate={{ height: focusMode ? 0 : "auto", opacity: focusMode ? 0 : 1 }}
            transition={{ duration: 0.35, ease: [0.4, 0, 0.2, 1] }}
            className={`shrink-0 ${focusMode ? "overflow-hidden pointer-events-none" : ""}`}
            inert={focusMode || undefined}
          >
            <Topbar
              user={user}
              workspaceName={activeWorkspace?.name}
              workspaceRole={activeWorkspace?.role}
              boards={boards}
              activeBoardId={activeBoardId}
              activeWorkspaceId={activeWorkspace?.id}
              onSelectBoard={selectBoard}
              onBoardsChange={loadWorkspaces}
              presenceMembers={presence.boardId === activeBoardId ? presence.members : []}
              onOpenNav={() => setNavOpen(true)}
            />
          </motion.div>
          <Suspense fallback={null}>
            <ParamSync boards={boards} activeBoardId={activeBoardId} onSelectBoard={selectBoard} />
          </Suspense>
          <main className={focusMode ? "flex-1 overflow-hidden" : "flex-1 overflow-y-auto pb-[max(1rem,env(safe-area-inset-bottom,0px))]"}>{children}</main>
        </div>
      </div>

      {/* Global Command Palette (Ctrl+K / Cmd+K) */}
      <CommandPalette
        open={showCommandPalette}
        onClose={() => setShowCommandPalette(false)}
        workspaceId={activeWorkspaceId}
        activeBoardId={activeBoardId}
        onOpenNewTask={() => {
          if (activeBoardId) window.dispatchEvent(new CustomEvent("relay:open-new-task"));
          else router.push("/dashboard/projects");
        }}
        onOpenNewProject={() => router.push("/dashboard/projects")}
        onOpenImport={() => setShowImportModal(true)}
        onOpenShortcuts={() => setShowShortcutsModal(true)}
        onToggleSidebar={() => setNavOpen((v) => !v)}
      />

      {/* Global Shortcuts Cheat Sheet Modal (?) */}
      <ShortcutsModal
        open={showShortcutsModal}
        onClose={() => setShowShortcutsModal(false)}
      />

      {/* Global Import Project Modal */}
      <ImportProjectModal
        open={showImportModal}
        onClose={() => setShowImportModal(false)}
        workspaceId={activeWorkspaceId}
        onImportSuccess={() => {
          loadWorkspaces();
          setToast({ message: "Project imported successfully!", type: "success" });
        }}
      />

      {/* Context-aware Feedback Toast */}
      <ToastContainer toast={toast} onDone={() => setToast(null)} />
    </DashboardContext.Provider>
  );
}

export default function DashboardLayout({ children }) {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [workspaces, setWorkspaces] = useState([]);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState(null);
  const [activeBoardId, setActiveBoardId] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadWorkspaces = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me");
      if (!res.ok) {
        router.push("/login");
        return;
      }
      const data = await res.json();
      setUser(data.user);
      setWorkspaces(data.workspaces || []);
      setActiveWorkspaceId((prev) => prev || data.workspaces?.[0]?.id || null);
    } catch {
      router.push("/login");
    }
  }, [router]);

  useEffect(() => {
    async function init() {
      await loadWorkspaces();
      setLoading(false);
    }
    init();
  }, [loadWorkspaces]);

  // Redirect to workspace creation if user has none
  useEffect(() => {
    if (!loading && user && workspaces.length === 0) {
      router.replace("/workspace");
    }
  }, [loading, user, workspaces, router]);

  // Listen for board changes from child pages
  useEffect(() => {
    function handleRefresh() { loadWorkspaces(); }
    window.addEventListener("boards:refresh", handleRefresh);
    return () => window.removeEventListener("boards:refresh", handleRefresh);
  }, [loadWorkspaces]);

  // Live updates: project create/rename/delete, member changes, invites
  useEffect(() => {
    if (!activeWorkspaceId) return;
    const unsub = subscribeChannel(`private-workspace-${activeWorkspaceId}`, "workspace:changed", (data) => {
      // Skip echo of our own mutation; local handlers already updated state
      if (data?.actorId && user?.id && data.actorId === user.id) return;
      loadWorkspaces();
    });
    return unsub;
  }, [activeWorkspaceId, loadWorkspaces, user?.id]);

  // Select a board: sets state + syncs URL with ?b= + remembers it for later
  const selectBoard = useCallback((id, skipUrl = false) => {
    setActiveBoardId((prev) => (prev === id ? prev : id));
    try {
      if (id) window.localStorage.setItem("relay-active-board", id);
      else window.localStorage.removeItem("relay-active-board");
    } catch {}
    if (id) {
      // If board lives in another workspace, switch to it
      setWorkspaces((prev) => {
        const ws = prev.find((w) => (w.boards || []).some((b) => b.id === id));
        if (ws) setActiveWorkspaceId((cur) => (cur === ws.id ? cur : ws.id));
        return prev;
      });
      if (!skipUrl) router.push(`/dashboard?b=${id}`, { scroll: false });
    } else {
      router.push("/dashboard", { scroll: false });
    }
  }, [router]);

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-card">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-brand border-t-transparent" />
      </div>
    );
  }

  return (
    <DashboardInner
      user={user}
      workspaces={workspaces}
      activeWorkspaceId={activeWorkspaceId}
      setActiveWorkspaceId={setActiveWorkspaceId}
      activeBoardId={activeBoardId}
      selectBoard={selectBoard}
      loadWorkspaces={loadWorkspaces}
    >
      {children}
    </DashboardInner>
  );
}
