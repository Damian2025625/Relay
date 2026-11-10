"use client";

import { useEffect, useRef } from "react";
import { useRouter, usePathname } from "next/navigation";
import { isEditableTarget, showShortcutToast } from "./shortcuts";
import { toggleTheme } from "./theme";

export function useGlobalShortcuts({
  workspaceId,
  activeBoardId,
  onOpenCommandPalette,
  onOpenShortcuts,
  onOpenNewTask,
  onOpenNewProject,
  onOpenImport,
  onToggleSidebar,
}) {
  const router = useRouter();
  const pathname = usePathname();
  const navSequenceRef = useRef(false);
  const navTimerRef = useRef(null);

  useEffect(() => {
    function handleKeyDown(e) {
      const isMac = /Mac|iPod|iPhone|iPad/.test(navigator.platform);
      const isCmdOrCtrl = isMac ? e.metaKey : e.ctrlKey;
      const key = e.key;

      // 1. Global Command Palette (Ctrl+K or Cmd+K) - works everywhere even inside inputs
      if (isCmdOrCtrl && (key === "k" || key === "K")) {
        e.preventDefault();
        onOpenCommandPalette?.();
        return;
      }

      // 2. Toggle Sidebar (Ctrl+\, Cmd+\, or Ctrl+B)
      if (isCmdOrCtrl && (key === "\\" || e.code === "Backslash" || key === "b" || key === "B")) {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent("relay:toggle-sidebar"));
        onToggleSidebar?.();
        return;
      }

      // 3. Toggle Dark/Light Theme (Ctrl+Shift+L or Cmd+Shift+L)
      if (isCmdOrCtrl && e.shiftKey && (key === "l" || key === "L")) {
        e.preventDefault();
        toggleTheme();
        showShortcutToast("Theme toggled");
        return;
      }

      // 4. Alt shortcuts (New Project / Import / Notes)
      if (e.altKey && !isCmdOrCtrl) {
        if (key === "p" || key === "P") {
          // If in Notes, pin note; otherwise create new project
          if (pathname.startsWith("/dashboard/notes")) {
            window.dispatchEvent(new CustomEvent("relay:notes-action", { detail: { action: "pin" } }));
          } else {
            e.preventDefault();
            onOpenNewProject?.();
          }
          return;
        }
        if (key === "i" || key === "I") {
          e.preventDefault();
          onOpenImport?.();
          return;
        }
        if (key === "n" || key === "N") {
          if (pathname.startsWith("/dashboard/notes")) {
            window.dispatchEvent(new CustomEvent("relay:notes-action", { detail: { action: "new" } }));
          } else {
            showShortcutToast("Note shortcuts (Alt+N) are active inside Notes. Press G then N to go there.");
          }
          return;
        }
        if (key === "a" || key === "A") {
          if (pathname.startsWith("/dashboard/notes")) {
            window.dispatchEvent(new CustomEvent("relay:notes-action", { detail: { action: "archive" } }));
          } else {
            showShortcutToast("Archive note (Alt+A) is only active inside Notes.");
          }
          return;
        }
      }

      // Ignore single-character keys when typing in an input, textarea, or contentEditable
      if (isEditableTarget(e)) {
        return;
      }

      // Single-key sidebar toggle ('[')
      if (key === "[" && !e.altKey && !isCmdOrCtrl) {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent("relay:toggle-sidebar"));
        onToggleSidebar?.();
        return;
      }

      // 5. Help / Cheat sheet (? or Shift + /)
      if (key === "?" || (e.shiftKey && key === "/")) {
        e.preventDefault();
        onOpenShortcuts?.();
        return;
      }

      // 6. Navigation Sequence: "G" then <key>
      if (navSequenceRef.current) {
        navSequenceRef.current = false;
        if (navTimerRef.current) clearTimeout(navTimerRef.current);

        const lowerKey = key.toLowerCase();
        if (lowerKey === "b") {
          e.preventDefault();
          router.push(activeBoardId ? `/dashboard?b=${activeBoardId}` : "/dashboard");
          showShortcutToast("Navigating to Board...");
          return;
        }
        if (lowerKey === "p") {
          e.preventDefault();
          router.push("/dashboard/projects");
          showShortcutToast("Navigating to Projects...");
          return;
        }
        if (lowerKey === "t") {
          e.preventDefault();
          router.push("/dashboard/tasks");
          showShortcutToast("Navigating to My Tasks...");
          return;
        }
        if (lowerKey === "i") {
          e.preventDefault();
          router.push("/dashboard/inbox");
          showShortcutToast("Navigating to Inbox...");
          return;
        }
        if (lowerKey === "n") {
          e.preventDefault();
          router.push("/dashboard/notes");
          showShortcutToast("Navigating to Notes...");
          return;
        }
        if (lowerKey === "s") {
          e.preventDefault();
          router.push("/dashboard/settings");
          showShortcutToast("Navigating to Settings...");
          return;
        }

        showShortcutToast(`Unknown destination '${key}'. Press G then B, P, T, I, N, or S.`);
        return;
      }

      // Initiate "G" sequence
      if ((key === "g" || key === "G") && !e.altKey && !isCmdOrCtrl) {
        navSequenceRef.current = true;
        showShortcutToast("Quick Jump: Press B (Board), P (Projects), T (Tasks), I (Inbox), N (Notes), S (Settings)");
        navTimerRef.current = setTimeout(() => {
          navSequenceRef.current = false;
        }, 1800);
        return;
      }

      // 7. Check if Task Detail Modal is open
      const isTaskModalOpen = !!document.getElementById("task-detail-modal");

      // 8. Task Modal Property Shortcuts (E, D, A, T, P, L, S)
      const taskModalActions = {
        e: "title",
        d: "description",
        a: "assignee",
        t: "due",
        p: "priority",
        l: "labels",
        s: "subtasks",
      };

      const lowerKey = key.toLowerCase();
      if (!isCmdOrCtrl && !e.altKey && taskModalActions[lowerKey]) {
        if (isTaskModalOpen) {
          e.preventDefault();
          window.dispatchEvent(
            new CustomEvent("relay:task-shortcut", { detail: { action: taskModalActions[lowerKey] } })
          );
        } else {
          // Contextual warning: user pressed task shortcut when not in modal!
          const actionLabels = {
            title: "edit title",
            description: "edit description",
            assignee: "assign a member",
            due: "set due date",
            priority: "set priority",
            labels: "add labels",
            subtasks: "add subtasks",
          };
          showShortcutToast(
            `Open a task first to ${actionLabels[taskModalActions[lowerKey]]} (click a card or press Enter).`,
            "info"
          );
        }
        return;
      }

      // 9. Board view switchers (1, 2, 3, 4)
      const isOnBoard = pathname === "/dashboard" && activeBoardId;
      if (["1", "2", "3", "4"].includes(key) && !isCmdOrCtrl && !e.altKey) {
        if (isOnBoard) {
          const views = { "1": "kanban", "2": "list", "3": "calendar", "4": "gantt" };
          window.dispatchEvent(
            new CustomEvent("relay:board-view-switch", { detail: { view: views[key] } })
          );
        } else {
          showShortcutToast(
            "View switching (keys 1-4) is only active on a project board. Go to a board to switch views.",
            "info"
          );
        }
        return;
      }

      // 10. Board Search & Filter (F or /)
      if ((key === "f" || key === "F" || key === "/") && !isCmdOrCtrl && !e.altKey) {
        if (isOnBoard) {
          e.preventDefault();
          window.dispatchEvent(new CustomEvent("relay:board-filter-focus"));
        } else {
          e.preventDefault();
          showShortcutToast("Board filter (F) is active on project boards. Use Ctrl+K for global search.", "info");
        }
        return;
      }

      // 11. Focus / Zen Mode (Z)
      if ((key === "z" || key === "Z") && !isCmdOrCtrl && !e.altKey) {
        if (isOnBoard) {
          window.dispatchEvent(new CustomEvent("relay:board-zen-toggle"));
        } else {
          showShortcutToast("Zen / Focus mode (Z) is only available on a project board.", "info");
        }
        return;
      }

      // 12. Create Task (C or N)
      if ((key === "c" || key === "C" || key === "n" || key === "N") && !isCmdOrCtrl && !e.altKey) {
        e.preventDefault();
        if (isOnBoard) {
          onOpenNewTask?.();
        } else {
          showShortcutToast("Press 'C' on a project board to create a task, or Alt+P to create a new project.", "info");
        }
        return;
      }

      // 13. Refresh Board (R)
      if ((key === "r" || key === "R") && !isCmdOrCtrl && !e.altKey) {
        if (isOnBoard) {
          window.dispatchEvent(new CustomEvent("relay:board-refresh"));
          showShortcutToast("Refreshing board...");
        } else {
          showShortcutToast("Board refresh (R) is active on project boards.", "info");
        }
        return;
      }
    }

    function onOpenSidebarToggle() {
      onToggleSidebar?.();
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      if (navTimerRef.current) clearTimeout(navTimerRef.current);
    };
  }, [
    pathname,
    activeBoardId,
    workspaceId,
    router,
    onOpenCommandPalette,
    onOpenShortcuts,
    onOpenNewTask,
    onOpenNewProject,
    onOpenImport,
    onToggleSidebar,
  ]);
}
