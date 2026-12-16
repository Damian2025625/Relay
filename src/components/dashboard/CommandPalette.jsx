"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search,
  CheckSquare,
  FolderKanban,
  UploadCloud,
  Sun,
  Moon,
  Keyboard,
  Compass,
  ArrowRight,
  Inbox,
  FileText,
  BookOpen,
  Settings,
  PanelLeftClose,
  Sparkles,
  Download,
} from "lucide-react";
import { toggleTheme, isDark } from "@/lib/theme";
import { Skeleton } from "@/components/Skeleton";

export default function CommandPalette({
  open,
  onClose,
  workspaceId,
  activeBoardId,
  onOpenNewTask,
  onOpenNewProject,
  onOpenImport,
  onOpenShortcuts,
  onToggleSidebar,
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState({ boards: [], tasks: [] });
  const [searching, setSearching] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef(null);
  const listRef = useRef(null);

  // Focus input when opened
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    (async () => {
      await Promise.resolve(); // yield so setState is not synchronous within the effect
      if (cancelled) return;
      setQuery("");
      setResults({ boards: [], tasks: [] });
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    })();
    return () => { cancelled = true; };
  }, [open]);

  // Search API debounce
  useEffect(() => {
    if (!open) return;
    const q = query.trim();
    if (!q || !workspaceId) {
      (async () => {
        await Promise.resolve(); // yield so setState is not synchronous within the effect
        setResults({ boards: [], tasks: [] });
        setSearching(false);
      })();
      return;
    }

    (async () => {
      await Promise.resolve(); // yield so setState is not synchronous within the effect
      setSearching(true);
    })();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(q)}&workspaceId=${workspaceId}`);
        if (res.ok) {
          const data = await res.json();
          setResults({
            boards: data.boards || [],
            tasks: data.tasks || [],
          });
        }
      } catch {
      } finally {
        setSearching(false);
      }
    }, 180);

    return () => clearTimeout(timer);
  }, [query, workspaceId, open]);

  // Static Action Commands
  const staticActions = [
    {
      id: "new-task",
      title: "Create new task",
      category: "Actions",
      icon: CheckSquare,
      badge: "C",
      run: () => {
        onClose();
        onOpenNewTask?.();
      },
    },
    {
      id: "new-project",
      title: "Create new project",
      category: "Actions",
      icon: FolderKanban,
      badge: "Alt + P",
      run: () => {
        onClose();
        onOpenNewProject?.();
      },
    },
    {
      id: "import-board",
      title: "Import board from Trello / Jira / CSV",
      category: "Actions",
      icon: UploadCloud,
      badge: "Alt + I",
      run: () => {
        onClose();
        onOpenImport?.();
      },
    },
    {
      id: "export-board",
      title: "Export active board (CSV / JSON)",
      category: "Actions",
      icon: Download,
      badge: "Export",
      run: () => {
        onClose();
        window.dispatchEvent(new CustomEvent("relay:export-board"));
      },
    },
    {
      id: "toggle-sidebar",
      title: "Toggle sidebar",
      category: "Actions",
      icon: PanelLeftClose,
      badge: "Ctrl + \\",
      run: () => {
        onClose();
        onToggleSidebar?.();
      },
    },
    {
      id: "toggle-theme",
      title: "Toggle dark / light theme",
      category: "Actions",
      icon: isDark() ? Sun : Moon,
      badge: "Ctrl + Shift + L",
      run: () => {
        toggleTheme();
        onClose();
      },
    },
    {
      // Not shown by default — it only surfaces when the query matches it, so
      // the sheet stays discoverable for mouse users without adding a row to
      // the empty palette. `?` opens it directly.
      id: "shortcuts-sheet",
      title: "Keyboard shortcuts cheat sheet",
      category: "Help",
      icon: Keyboard,
      badge: "?",
      run: () => {
        onClose();
        onOpenShortcuts?.();
      },
    },
  ];

  // Static Navigation Commands
  const navCommands = [
    {
      id: "nav-dashboard",
      title: "Go to Dashboard / Active Board",
      category: "Navigation",
      icon: Compass,
      badge: "G B",
      run: () => {
        onClose();
        router.push(activeBoardId ? `/dashboard?b=${activeBoardId}` : "/dashboard");
      },
    },
    {
      id: "nav-projects",
      title: "Go to Projects",
      category: "Navigation",
      icon: FolderKanban,
      badge: "G P",
      run: () => {
        onClose();
        router.push("/dashboard/projects");
      },
    },
    {
      id: "nav-tasks",
      title: "Go to My Tasks",
      category: "Navigation",
      icon: CheckSquare,
      badge: "G T",
      run: () => {
        onClose();
        router.push("/dashboard/tasks");
      },
    },
    {
      id: "nav-inbox",
      title: "Go to Inbox / Notifications",
      category: "Navigation",
      icon: Inbox,
      badge: "G I",
      run: () => {
        onClose();
        router.push("/dashboard/inbox");
      },
    },
    {
      id: "nav-notes",
      title: "Go to Notes & Docs",
      category: "Navigation",
      icon: FileText,
      badge: "G N",
      run: () => {
        onClose();
        router.push("/dashboard/notes");
      },
    },
    {
      id: "nav-settings",
      title: "Go to Settings",
      category: "Navigation",
      icon: Settings,
      badge: "G S",
      run: () => {
        onClose();
        router.push("/dashboard/settings");
      },
    },
    {
      // Public route outside the app shell — same docs page the footer links.
      id: "nav-docs",
      title: "Go to Docs",
      category: "Navigation",
      icon: BookOpen,
      run: () => {
        onClose();
        router.push("/docs");
      },
    },
  ];

  // Combine items for rendering and navigation
  const isSearchActive = query.trim().length > 0;

  // Filter static actions if searching
  const filteredActions = isSearchActive
    ? staticActions.filter((a) => a.title.toLowerCase().includes(query.toLowerCase()))
    : staticActions;

  const filteredNav = isSearchActive
    ? navCommands.filter((n) => n.title.toLowerCase().includes(query.toLowerCase()))
    : navCommands;

  const searchBoardItems = results.boards.map((b) => ({
    id: `board-${b.id}`,
    title: b.name,
    category: "Boards",
    icon: FolderKanban,
    badge: "Board",
    run: () => {
      onClose();
      router.push(`/dashboard?b=${b.id}`);
    },
  }));

  const searchTaskItems = results.tasks.map((t) => ({
    id: `task-${t.id}`,
    title: t.title,
    subtitle: `${t.boardName || "Board"} • ${t.columnName || "Column"}`,
    category: "Tasks",
    icon: CheckSquare,
    badge: t.columnName || "Task",
    badgeColor: t.columnColor,
    run: () => {
      onClose();
      router.push(`/dashboard?b=${t.boardId}&task=${t.id}`);
    },
  }));

  // Flattened array of all currently displayed selectable items.
  // With an empty query the palette shows no rows at all: it is a search box
  // first, and dumping 13 command rows at the user is what made it feel loud.
  // Commands only appear once the query matches them.
  const flatItems = isSearchActive
    ? [...searchBoardItems, ...searchTaskItems, ...filteredActions, ...filteredNav]
    : [];

  // Keep selection bounded
  useEffect(() => {
    if (selectedIndex >= flatItems.length) {
      (async () => {
        await Promise.resolve(); // yield so setState is not synchronous within the effect
        setSelectedIndex(Math.max(0, flatItems.length - 1));
      })();
    }
  }, [flatItems.length, selectedIndex]);

  // Keyboard navigation inside palette
  function handleKeyDown(e) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % Math.max(1, flatItems.length));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + flatItems.length) % Math.max(1, flatItems.length));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (flatItems[selectedIndex]) {
        flatItems[selectedIndex].run();
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      onClose();
    }
  }

  if (!open) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.15 }}
        className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-3 pt-[12vh] sm:p-6 sm:pt-[15vh]"
        onClick={onClose}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: -10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: -10 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="relative flex w-full max-w-[620px] flex-col overflow-hidden rounded-2xl border border-line bg-card shadow-[0_24px_64px_-12px_rgba(0,0,0,0.3)]"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Search Input Bar */}
          <div className="flex items-center gap-3 border-b border-line px-4 py-3.5">
            <Search size={18} className="text-muted flex-shrink-0" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setSelectedIndex(0);
              }}
              onKeyDown={handleKeyDown}
              placeholder="Search tasks and projects..."
              className="flex-1 bg-transparent text-[15px] font-medium text-ink placeholder:text-muted focus:outline-none"
            />
            {searching ? (
              <span className="text-[11px] font-medium text-muted">Searching…</span>
            ) : (
              <span className="rounded-md border border-line bg-surface px-1.5 py-0.5 text-[11px] font-semibold text-muted">
                ESC
              </span>
            )}
          </div>

          {/* Results List */}
          <div ref={listRef} className="max-h-[380px] overflow-y-auto p-2">
            {searching && flatItems.length === 0 ? (
              <div className="space-y-1 p-1">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="flex items-center gap-3 rounded-lg px-3 py-2.5">
                    <Skeleton className="h-7 w-7 shrink-0 rounded-md" />
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <Skeleton className="h-3.5 w-1/2" />
                      <Skeleton className="h-3 w-1/4" />
                    </div>
                  </div>
                ))}
              </div>
            ) : flatItems.length === 0 ? (
              isSearchActive ? (
                <div className="py-8 text-center text-[13px] text-muted">
                  No matches for &quot;{query}&quot;
                </div>
              ) : (
                <div className="px-4 py-7 text-center">
                  <p className="text-[13px] font-semibold text-ink">
                    Search tasks and projects
                  </p>
                  <p className="mx-auto mt-1.5 max-w-[400px] text-[12px] leading-5 text-muted">
                    Find anything in this workspace by name, or type a command —{" "}
                    <span className="font-medium text-ink">new task</span>,{" "}
                    <span className="font-medium text-ink">import</span>,{" "}
                    <span className="font-medium text-ink">theme</span>.
                  </p>
                </div>
              )
            ) : (
              <div className="space-y-1">
                {flatItems.map((item, idx) => {
                  const isSelected = idx === selectedIndex;
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      onClick={() => item.run()}
                      onMouseEnter={() => setSelectedIndex(idx)}
                      className={`group flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left transition-all ${
                        isSelected ? "bg-brand text-white shadow-sm" : "text-ink hover:bg-surface"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`flex h-8 w-8 items-center justify-center rounded-lg ${
                            isSelected ? "bg-white/20 text-white" : "bg-surface text-muted"
                          }`}
                        >
                          <Icon size={16} />
                        </span>
                        <div className="min-w-0">
                          <p className={`text-[13px] font-semibold truncate ${isSelected ? "text-white" : "text-ink"}`}>
                            {item.title}
                          </p>
                          {item.subtitle && (
                            <p
                              className={`text-[11px] truncate ${
                                isSelected ? "text-white/80" : "text-muted"
                              }`}
                            >
                              {item.subtitle}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 flex-shrink-0 ml-3">
                        {item.badge && (
                          <span
                            className={`rounded px-1.5 py-0.5 text-[11px] font-semibold ${
                              isSelected
                                ? "bg-white/20 text-white"
                                : item.badgeColor
                                ? "text-white"
                                : "border border-line bg-surface text-muted"
                            }`}
                            style={!isSelected && item.badgeColor ? { backgroundColor: item.badgeColor } : undefined}
                          >
                            {item.badge}
                          </span>
                        )}
                        <ArrowRight
                          size={13}
                          className={`transition-transform group-hover:translate-x-0.5 ${
                            isSelected ? "text-white" : "text-muted opacity-0 group-hover:opacity-100"
                          }`}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Footer Navigation Hints */}
          <div className="flex items-center justify-between border-t border-line bg-surface/50 px-4 py-2 text-[11px] text-muted">
            <div className="flex items-center gap-3">
              <span>
                <kbd className="rounded border border-line bg-card px-1 py-0.5 font-sans font-semibold">↑</kbd>{" "}
                <kbd className="rounded border border-line bg-card px-1 py-0.5 font-sans font-semibold">↓</kbd> navigate
              </span>
              <span>
                <kbd className="rounded border border-line bg-card px-1.5 py-0.5 font-sans font-semibold">↵</kbd> select
              </span>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
