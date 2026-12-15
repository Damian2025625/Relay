"use client";

import { useState, useEffect, useSyncExternalStore } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Menu, X, Sun, Moon } from "lucide-react";
import { toggleTheme, subscribeDark, getDarkSnapshot, getDarkServerSnapshot } from "@/lib/theme";

const links = [
  { label: "Features", href: "#features" },
  { label: "How it works", href: "#how-it-works" },
  { label: "FAQ", href: "#faq" },
  { label: "Docs", href: "/docs" },
];

const EASE = [0.32, 0.72, 0, 1];

const panel = {
  hidden: { x: "-100%" },
  visible: {
    x: 0,
    transition: { duration: 0.4, ease: EASE, delayChildren: 0.1, staggerChildren: 0.05 },
  },
  exit: { x: "-100%", transition: { duration: 0.3, ease: EASE } },
};

const item = {
  hidden: { opacity: 0, y: 12 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.3, ease: EASE } },
  exit: { opacity: 0, y: 8, transition: { duration: 0.15 } },
};

export default function Nav() {
  const [open, setOpen] = useState(false);
  const darkMode = useSyncExternalStore(subscribeDark, getDarkSnapshot, getDarkServerSnapshot);

  useEffect(() => {
    if (!open) return;
    function onKey(e) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <>
      <header className="sticky top-0 z-50 border-b border-line bg-card/90 backdrop-blur pt-[env(safe-area-inset-top,0px)]">
        <div className="mx-auto flex h-[60px] w-full max-w-[1200px] items-center justify-between px-5 sm:px-6">
          <a href="#" className="flex items-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/images/logo-full-black.png" alt="Relay" className="h-7 w-auto" />
          </a>

          <nav className="hidden items-center gap-8 lg:flex">
            {links.map((link) => (
              <a
                key={link.label}
                href={link.href}
                className="text-[13px] font-medium text-muted transition-colors hover:text-ink"
              >
                {link.label}
              </a>
            ))}
          </nav>

          {/* Desktop actions */}
          <div className="hidden items-center gap-4 sm:gap-5 lg:flex">
            <button
              type="button"
              onClick={() => toggleTheme()}
              aria-label={darkMode ? "Switch to light mode" : "Switch to dark mode"}
              title={darkMode ? "Switch to light mode" : "Switch to dark mode"}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface hover:text-ink"
            >
              {darkMode ? <Sun size={16} /> : <Moon size={16} />}
            </button>
            <a
              href="/login"
              className="text-[13px] font-medium text-ink transition-colors hover:text-brand"
            >
              Sign In
            </a>
            <a
              href="/signup"
              className="flex h-10 items-center rounded-lg bg-brand px-5 text-[13px] font-medium text-white transition-colors hover:bg-blue-700"
            >
              Get Started
            </a>
          </div>

          {/* Mobile: hamburger (links + actions live in the drawer) */}
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label="Open menu"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-ink transition-colors hover:bg-surface lg:hidden"
          >
            <Menu size={20} />
          </button>
        </div>
      </header>

      {/* Mobile slide-over sidebar (outside the header: backdrop-blur would trap fixed children) */}
      <AnimatePresence>
        {open && (
          <motion.div
            key="nav-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="fixed inset-0 z-[55] bg-black/40 lg:hidden"
            onClick={() => setOpen(false)}
            aria-hidden
          />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {open && (
          <motion.aside
            key="nav-drawer"
            variants={panel}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="fixed inset-y-0 left-0 z-[60] flex w-[300px] max-w-[85vw] flex-col border-r border-line bg-card pt-[env(safe-area-inset-top,0px)] pb-[env(safe-area-inset-bottom,0px)] lg:hidden"
          >
            <div className="flex h-[60px] shrink-0 items-center justify-between border-b border-line px-5">
              <a href="#" className="flex items-center" onClick={() => setOpen(false)}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/images/logo-full-black.png" alt="Relay" className="h-7 w-auto" />
              </a>
              <button
                type="button"
                onClick={() => toggleTheme()}
                aria-label={darkMode ? "Switch to light mode" : "Switch to dark mode"}
                className="flex h-10 w-10 items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface hover:text-ink"
              >
                {darkMode ? <Sun size={17} /> : <Moon size={17} />}
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close menu"
                className="flex h-10 w-10 items-center justify-center rounded-lg text-ink transition-colors hover:bg-surface"
              >
                <X size={20} />
              </button>
            </div>

            <nav className="flex flex-col px-5 py-2">
              {links.map((link) => (
                <motion.a
                  key={link.label}
                  variants={item}
                  href={link.href}
                  onClick={() => setOpen(false)}
                  className="border-b border-line/60 py-4 text-[15px] font-medium text-ink transition-colors last:border-0 hover:text-brand"
                >
                  {link.label}
                </motion.a>
              ))}
            </nav>

            <div className="mt-auto flex flex-col gap-3 border-t border-line px-5 py-5 pb-[max(1.25rem,calc(env(safe-area-inset-bottom)+0.5rem))]">
              <motion.a
                variants={item}
                href="/login"
                onClick={() => setOpen(false)}
                className="flex h-11 items-center justify-center rounded-lg border border-line bg-card text-[14px] font-medium text-ink transition-colors hover:bg-surface"
              >
                Sign In
              </motion.a>
              <motion.a
                variants={item}
                href="/signup"
                onClick={() => setOpen(false)}
                className="flex h-11 items-center justify-center rounded-lg bg-brand text-[14px] font-medium text-white transition-colors hover:bg-blue-700"
              >
                Get Started
              </motion.a>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>
    </>
  );
}
