"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import Link from "next/link";
import {
  Menu,
  X,
  Search,
  Sun,
  Moon,
  Copy,
  Check,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  ArrowUpRight,
} from "lucide-react";
import { DOCS_PAGES, pageToPlainText } from "@/lib/docs-pages";
import {
  toggleTheme,
  subscribeDark,
  getDarkSnapshot,
  getDarkServerSnapshot,
} from "@/lib/theme";

function InlineParts({ parts, onNavigate }) {
  if (!Array.isArray(parts)) return null;
  return parts.map((part, idx) => {
    if (typeof part === "string") return <React.Fragment key={idx}>{part}</React.Fragment>;
    if (part.b) {
      return (
        <strong key={idx} className="font-semibold text-ink">
          {part.b}
        </strong>
      );
    }
    if (part.code) {
      return (
        <code
          key={idx}
          className="rounded-md border border-line bg-surface px-1.5 py-0.5 font-mono text-[13px] text-ink"
        >
          {part.code}
        </code>
      );
    }
    if (part.kbd) {
      return (
        <kbd
          key={idx}
          className="inline-flex items-center rounded-md border border-line border-b-2 bg-surface px-1.5 py-0.5 font-mono text-[11px] font-semibold text-ink"
        >
          {part.kbd}
        </kbd>
      );
    }
    if (part.link) {
      const isHash = part.link.startsWith("#");
      if (isHash) {
        const targetId = part.link.slice(1);
        return (
          <a
            key={idx}
            href={part.link}
            onClick={(e) => {
              e.preventDefault();
              onNavigate(targetId);
            }}
            className="font-medium text-brand hover:underline"
          >
            {part.label}
          </a>
        );
      }
      return (
        <a
          key={idx}
          href={part.link}
          className="font-medium text-brand hover:underline"
        >
          {part.label}
        </a>
      );
    }
    return null;
  });
}

export default function DocsShell() {
  const [activeId, setActiveId] = useState("intro");
  const [activeHeading, setActiveHeading] = useState("");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [selectedResultIdx, setSelectedResultIdx] = useState(0);
  const [copied, setCopied] = useState(false);

  const searchInputRef = useRef(null);
  const isDark = useSyncExternalStore(
    subscribeDark,
    getDarkSnapshot,
    getDarkServerSnapshot
  );

  // Sync initial & back/forward hash
  useEffect(() => {
    const syncFromHash = () => {
      const id = window.location.hash.replace(/^#/, "");
      if (id && DOCS_PAGES.some((p) => p.id === id)) {
        setActiveId(id);
      }
    };
    syncFromHash();
    window.addEventListener("hashchange", syncFromHash);
    return () => window.removeEventListener("hashchange", syncFromHash);
  }, []);

  const navigateTo = useCallback((id) => {
    if (!DOCS_PAGES.some((p) => p.id === id)) return;
    setActiveId(id);
    setMobileNavOpen(false);
    setSearchOpen(false);
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", `#${id}`);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, []);

  const pageIndex = useMemo(
    () => Math.max(0, DOCS_PAGES.findIndex((p) => p.id === activeId)),
    [activeId]
  );
  const page = DOCS_PAGES[pageIndex] || DOCS_PAGES[0];
  const prevPage = pageIndex > 0 ? DOCS_PAGES[pageIndex - 1] : null;
  const nextPage = pageIndex < DOCS_PAGES.length - 1 ? DOCS_PAGES[pageIndex + 1] : null;

  const headings = useMemo(
    () => (page.blocks || []).filter((b) => b.type === "h2"),
    [page]
  );

  // Update document title
  useEffect(() => {
    document.title = `${page.title} | Relay Docs`;
  }, [page.title]);

  // IntersectionObserver scroll-spy for "On this page"
  useEffect(() => {
    if (headings.length === 0) {
      setActiveHeading("");
      return;
    }
    setActiveHeading(headings[0].id);

    const els = headings
      .map((h) => document.getElementById(h.id))
      .filter(Boolean);
    if (els.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActiveHeading(entry.target.id);
          }
        }
      },
      { rootMargin: "-15% 0px -72% 0px" }
    );

    els.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [headings, page.id]);

  // Grouped sidebar structure
  const groupedNav = useMemo(() => {
    const groups = [];
    for (const p of DOCS_PAGES) {
      let g = groups.find((x) => x.name === p.group);
      if (!g) {
        g = { name: p.group, pages: [] };
        groups.push(g);
      }
      g.pages.push(p);
    }
    return groups;
  }, []);

  // Search results
  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return DOCS_PAGES;
    return DOCS_PAGES.filter((p) =>
      `${p.group} ${pageToPlainText(p)}`.toLowerCase().includes(q)
    );
  }, [query]);

  useEffect(() => {
    setSelectedResultIdx(0);
  }, [query, searchOpen]);

  // Global Ctrl+K / Cmd+K and Esc shortcuts
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen(true);
        setQuery("");
        setTimeout(() => searchInputRef.current?.focus(), 20);
      } else if (e.key === "Escape") {
        setSearchOpen(false);
        setMobileNavOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const handleCopyPage = async () => {
    try {
      await navigator.clipboard.writeText(pageToPlainText(page));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div className="min-h-screen min-h-[100dvh] bg-page text-ink flex flex-col pt-safe pb-safe">
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-30 h-14 border-b border-line bg-page/95 backdrop-blur supports-[backdrop-filter]:bg-page/80">
        <div className="mx-auto flex h-full max-w-[1440px] items-center gap-3 px-4 sm:px-6">
          <button
            type="button"
            onClick={() => setMobileNavOpen((v) => !v)}
            className="md:hidden inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-card text-muted hover:text-ink"
            aria-label="Toggle docs navigation"
          >
            {mobileNavOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => navigateTo("intro")}
            className="flex items-center gap-2.5 text-left"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/logo-full-black.png"
              alt="Relay"
              className="h-5 w-auto"
            />
            <span className="rounded-md border border-line bg-surface px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-muted">
              Docs
            </span>
          </button>

          <div className="flex-1" />

          <button
            type="button"
            onClick={() => {
              setSearchOpen(true);
              setQuery("");
              setTimeout(() => searchInputRef.current?.focus(), 20);
            }}
            className="inline-flex h-9 items-center gap-2.5 rounded-lg border border-line bg-card px-3 text-xs text-muted transition-colors hover:border-strong hover:text-ink"
          >
            <Search className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Search docs...</span>
            <kbd className="hidden sm:inline-flex items-center rounded border border-line bg-surface px-1.5 py-0.5 font-mono text-[10px] font-medium text-muted">
              Ctrl K
            </kbd>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-card text-muted transition-colors hover:border-strong hover:text-ink"
            aria-label="Toggle dark or light theme"
            title="Toggle theme"
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          <Link
            href="/"
            className="hidden sm:inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-card px-3 text-xs font-medium text-ink transition-colors hover:border-strong hover:bg-surface"
          >
            <span>Back to Relay</span>
            <ArrowUpRight className="h-3.5 w-3.5 text-muted" />
          </Link>
        </div>
      </header>

      {/* Mobile Sidebar Backdrop */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-20 bg-black/50 md:hidden"
          onClick={() => setMobileNavOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* 3-Pane Documentation Grid */}
      <div className="mx-auto w-full max-w-[1440px] flex-1 md:grid md:grid-cols-[260px_minmax(0,1fr)] xl:grid-cols-[270px_minmax(0,1fr)_230px]">
        {/* Left Sidebar */}
        <nav
          aria-label="Documentation navigation"
          className={`fixed inset-y-0 left-0 top-14 z-25 w-[275px] overflow-y-auto border-r border-line bg-page px-4 py-6 transition-transform duration-200 md:sticky md:top-14 md:z-auto md:h-[calc(100vh-3.5rem)] md:w-auto md:translate-x-0 ${
            mobileNavOpen ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          <div className="mb-5 flex items-center gap-3 rounded-xl border border-line bg-card p-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-light text-brand">
              <BookOpen className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-ink leading-tight">Relay</div>
              <div className="text-xs text-muted leading-tight mt-0.5">Help and guides</div>
            </div>
          </div>

          <div className="space-y-5">
            {groupedNav.map((group) => (
              <div key={group.name}>
                <div className="px-2.5 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted">
                  {group.name}
                </div>
                <div className="space-y-0.5">
                  {group.pages.map((p) => {
                    const active = p.id === page.id;
                    return (
                      <a
                        key={p.id}
                        href={`#${p.id}`}
                        onClick={(e) => {
                          e.preventDefault();
                          navigateTo(p.id);
                        }}
                        className={`block rounded-lg px-2.5 py-1.5 text-[13.5px] transition-colors ${
                          active
                            ? "bg-brand-light font-semibold text-brand"
                            : "text-muted hover:bg-surface hover:text-ink"
                        }`}
                      >
                        {p.title}
                      </a>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </nav>

        {/* Main Article */}
        <main className="min-w-0 px-5 py-8 sm:px-10 sm:py-10 lg:px-12">
          <div className="mx-auto max-w-[72ch]">
            <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-brand">
              {page.group}
            </div>

            <div className="flex items-start justify-between gap-4">
              <h1 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl">
                {page.title}
              </h1>
              <button
                type="button"
                onClick={handleCopyPage}
                className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-line bg-card px-2.5 text-xs font-medium text-muted transition-colors hover:border-strong hover:text-ink"
                title="Copy page text"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-success" />
                    <span className="hidden sm:inline text-success">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Copy</span>
                  </>
                )}
              </button>
            </div>

            <p className="mt-3 text-base leading-relaxed text-muted sm:text-lg">
              {page.description}
            </p>

            <div className="mt-8 space-y-5 text-[15px] leading-7 text-muted">
              {(page.blocks || []).map((block, idx) => {
                if (block.type === "h2") {
                  return (
                    <h2
                      key={idx}
                      id={block.id}
                      className="scroll-mt-20 border-t border-line pt-7 text-xl font-semibold tracking-tight text-ink first:border-t-0 first:pt-0 sm:text-2xl"
                    >
                      {block.text}
                    </h2>
                  );
                }

                if (block.type === "p") {
                  return (
                    <p key={idx}>
                      <InlineParts parts={block.parts} onNavigate={navigateTo} />
                    </p>
                  );
                }

                if (block.type === "ul") {
                  return (
                    <ul key={idx} className="list-disc space-y-1.5 pl-5">
                      {block.items.map((item, i) => (
                        <li key={i}>
                          <InlineParts parts={item} onNavigate={navigateTo} />
                        </li>
                      ))}
                    </ul>
                  );
                }

                if (block.type === "steps") {
                  return (
                    <ol key={idx} className="space-y-4 py-1">
                      {block.items.map((item, i) => (
                        <li key={i} className="relative pl-10">
                          <span className="absolute left-0 top-0.5 flex h-7 w-7 items-center justify-center rounded-full bg-brand text-xs font-bold text-white">
                            {i + 1}
                          </span>
                          <div>
                            <InlineParts parts={item} onNavigate={navigateTo} />
                          </div>
                        </li>
                      ))}
                    </ol>
                  );
                }

                if (block.type === "table") {
                  return (
                    <div
                      key={idx}
                      className="overflow-x-auto rounded-xl border border-line bg-card"
                    >
                      <table className="w-full border-collapse text-left text-sm">
                        <thead>
                          <tr className="border-b border-line bg-surface">
                            {block.headers.map((h, i) => (
                              <th
                                key={i}
                                className="px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-muted"
                              >
                                {h}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {block.rows.map((row, rIdx) => (
                            <tr
                              key={rIdx}
                              className="border-b border-line last:border-b-0"
                            >
                              {row.map((cell, cIdx) => (
                                <td
                                  key={cIdx}
                                  className={`px-4 py-2.5 ${
                                    cIdx === 0 ? "font-medium text-ink" : "text-muted"
                                  }`}
                                >
                                  {cell}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  );
                }

                if (block.type === "note") {
                  const isOk = block.variant === "ok";
                  return (
                    <div
                      key={idx}
                      className={`rounded-xl border border-line border-l-4 px-4 py-3.5 text-sm ${
                        isOk
                          ? "border-l-success bg-success/10 text-ink"
                          : "border-l-brand bg-brand-light/70 text-ink"
                      }`}
                    >
                      {block.title && (
                        <div className="mb-0.5 font-semibold text-ink">{block.title}</div>
                      )}
                      <div className="text-muted">
                        <InlineParts parts={block.parts} onNavigate={navigateTo} />
                      </div>
                    </div>
                  );
                }

                if (block.type === "cards") {
                  return (
                    <div
                      key={idx}
                      className="grid grid-cols-1 gap-3.5 pt-1 sm:grid-cols-2"
                    >
                      {block.items.map((card, cIdx) => (
                        <a
                          key={cIdx}
                          href={card.href}
                          onClick={(e) => {
                            if (card.href.startsWith("#")) {
                              e.preventDefault();
                              navigateTo(card.href.slice(1));
                            }
                          }}
                          className="group block rounded-xl border border-line bg-card p-4 transition-all hover:-translate-y-0.5 hover:border-brand"
                        >
                          <div className="text-sm font-semibold text-ink group-hover:text-brand">
                            {card.title}
                          </div>
                          <div className="mt-1 text-xs leading-relaxed text-muted">
                            {card.desc}
                          </div>
                        </a>
                      ))}
                    </div>
                  );
                }

                return null;
              })}
            </div>

            {/* Previous / Next Pager */}
            <div className="mt-14 grid grid-cols-1 gap-3 border-t border-line pt-6 sm:grid-cols-2">
              <div>
                {prevPage && (
                  <a
                    href={`#${prevPage.id}`}
                    onClick={(e) => {
                      e.preventDefault();
                      navigateTo(prevPage.id);
                    }}
                    className="flex items-center justify-between rounded-xl border border-line bg-card p-4 transition-colors hover:border-brand"
                  >
                    <ChevronLeft className="h-4 w-4 text-muted" />
                    <div className="text-right">
                      <div className="text-[11px] uppercase tracking-wider text-muted">
                        Previous
                      </div>
                      <div className="text-sm font-semibold text-ink">
                        {prevPage.title}
                      </div>
                    </div>
                  </a>
                )}
              </div>
              <div>
                {nextPage && (
                  <a
                    href={`#${nextPage.id}`}
                    onClick={(e) => {
                      e.preventDefault();
                      navigateTo(nextPage.id);
                    }}
                    className="flex items-center justify-between rounded-xl border border-line bg-card p-4 transition-colors hover:border-brand"
                  >
                    <div>
                      <div className="text-[11px] uppercase tracking-wider text-muted">
                        Next
                      </div>
                      <div className="text-sm font-semibold text-ink">
                        {nextPage.title}
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-muted" />
                  </a>
                )}
              </div>
            </div>
          </div>
        </main>

        {/* Right "On this page" Rail */}
        <aside className="hidden xl:block sticky top-14 h-[calc(100vh-3.5rem)] overflow-y-auto px-5 py-10 text-xs">
          {headings.length > 0 && (
            <div>
              <h4 className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-ink">
                On this page
              </h4>
              <div className="space-y-0.5">
                {headings.map((h) => {
                  const isActive = activeHeading === h.id;
                  return (
                    <a
                      key={h.id}
                      href={`#${h.id}`}
                      onClick={(e) => {
                        e.preventDefault();
                        document
                          .getElementById(h.id)
                          ?.scrollIntoView({ behavior: "smooth" });
                        setActiveHeading(h.id);
                      }}
                      className={`block border-l-2 py-1 pl-3 transition-colors ${
                        isActive
                          ? "border-brand font-medium text-ink"
                          : "border-line text-muted hover:text-ink"
                      }`}
                    >
                      {h.text}
                    </a>
                  );
                })}
              </div>
            </div>
          )}

          <div className="mt-6 space-y-1.5 border-t border-line pt-4 text-muted">
            <a
              href="mailto:kanzegwu@gmail.com?subject=Relay%20docs%20feedback"
              className="block py-0.5 hover:text-ink"
            >
              Give feedback
            </a>
            <Link href="/terms" className="block py-0.5 hover:text-ink">
              Terms of Service
            </Link>
            <Link href="/privacy" className="block py-0.5 hover:text-ink">
              Privacy Policy
            </Link>
          </div>
        </aside>
      </div>

      {/* Ctrl+K Search Palette Modal */}
      {searchOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/55 px-4 pt-[12vh]"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSearchOpen(false);
          }}
        >
          <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-line bg-card shadow-2xl">
            <div className="flex items-center gap-2.5 border-b border-line px-4 py-3">
              <Search className="h-4 w-4 text-muted shrink-0" />
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown") {
                    e.preventDefault();
                    setSelectedResultIdx((i) =>
                      Math.min(i + 1, Math.max(0, searchResults.length - 1))
                    );
                  } else if (e.key === "ArrowUp") {
                    e.preventDefault();
                    setSelectedResultIdx((i) => Math.max(i - 1, 0));
                  } else if (e.key === "Enter" && searchResults[selectedResultIdx]) {
                    e.preventDefault();
                    navigateTo(searchResults[selectedResultIdx].id);
                  }
                }}
                placeholder="Search Relay documentation..."
                className="w-full bg-transparent text-sm text-ink placeholder:text-muted focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="rounded border border-line bg-surface px-1.5 py-0.5 font-mono text-[10px] text-muted hover:text-ink"
              >
                ESC
              </button>
            </div>
            <div className="max-h-[52vh] overflow-y-auto p-2">
              {searchResults.length === 0 ? (
                <div className="px-3 py-6 text-center text-xs text-muted">
                  No matching documentation pages.
                </div>
              ) : (
                searchResults.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateTo(item.id)}
                    onMouseEnter={() => setSelectedResultIdx(idx)}
                    className={`w-full rounded-xl px-3 py-2.5 text-left transition-colors ${
                      idx === selectedResultIdx ? "bg-brand-light" : "hover:bg-surface"
                    }`}
                  >
                    <div className="text-sm font-semibold text-ink">{item.title}</div>
                    <div className="text-xs text-muted">{item.group}</div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
