"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { User, Users, LayoutDashboard, Bell, ArrowRight, Settings, Plug } from "lucide-react";
import { useDashboard } from "../context";

const CARDS = [
  {
    href: "/dashboard/settings/account",
    icon: User,
    title: "Account",
    desc: "Your name and email address.",
  },
  {
    href: "/dashboard/settings/notifications",
    icon: Bell,
    title: "Notifications",
    desc: "In-app alerts, email copies and the daily digest.",
  },
  {
    href: "/dashboard/settings/integrations",
    icon: Plug,
    title: "Integrations",
    desc: "Slack, Teams and Google Calendar sync.",
  },
  {
    href: "/dashboard/settings/workspace",
    icon: Users,
    title: "Workspace",
    desc: "Rename your workspace, manage members, or delete it.",
  },
  {
    href: "/dashboard/settings/board",
    icon: LayoutDashboard,
    title: "Board",
    desc: "Emoji, name, description, duplicate, archive and delete.",
  },
];

export default function SettingsHubPage() {
  const router = useRouter();
  const { user, activeWorkspace, workspaces } = useDashboard();
  const role = activeWorkspace?.role;

  return (
    <div className="mx-auto max-w-[900px] p-4 sm:p-8">
      <button
        onClick={() => router.push("/dashboard")}
        className="mb-3 inline-flex items-center gap-1.5 text-[13px] font-medium text-muted transition-colors hover:text-ink"
      >
        Dashboard
      </button>
      <div className="flex items-center gap-2.5">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-surface">
          <Settings size={18} className="text-muted" />
        </span>
        <div>
          <h1 className="text-[24px] font-bold tracking-[-0.01em] text-ink">Settings</h1>
          <p className="text-[14px] text-muted">Pick a section to configure.</p>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
        {CARDS.map(({ href, icon: Icon, title, desc }, i) => (
          <motion.div
            key={href}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, delay: i * 0.05 }}
          >
            <Link
              href={href}
              className="group flex h-full flex-col rounded-2xl border border-line bg-card p-6 transition-all hover:border-brand/40 hover:shadow-[0_6px_20px_-4px_rgba(37,99,235,0.15)]"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface text-muted transition-colors group-hover:bg-brand/10 group-hover:text-brand">
                <Icon size={18} />
              </span>
              <h2 className="mt-4 text-[15px] font-bold text-ink">{title}</h2>
              <p className="mt-1 flex-1 text-[13px] leading-5 text-muted">{desc}</p>
              <span className="mt-4 inline-flex items-center gap-1 text-[12px] font-semibold text-brand">
                Open
                <ArrowRight size={13} className="transition-transform group-hover:translate-x-0.5" />
              </span>
            </Link>
          </motion.div>
        ))}
      </div>

      {/* Quick summary */}
      <section className="mt-8 rounded-2xl border border-line bg-card p-6">
        <h2 className="text-[15px] font-bold text-ink">Current context</h2>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-line p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Signed in as</p>
            <p className="mt-1.5 truncate text-[14px] font-semibold text-ink">{user?.name}</p>
            <p className="truncate text-[12px] text-muted">{user?.email}</p>
          </div>
          <div className="rounded-xl border border-line p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Workspace</p>
            <p className="mt-1.5 truncate text-[14px] font-semibold text-ink">{activeWorkspace?.name}</p>
            <p className="capitalize text-[12px] text-muted">Your role: {role}</p>
          </div>
          <div className="rounded-xl border border-line p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Workspaces</p>
            <p className="mt-1.5 text-[14px] font-semibold text-ink">{workspaces.length}</p>
            <p className="text-[12px] text-muted">Switch in the sidebar</p>
          </div>
        </div>
      </section>
    </div>
  );
}
