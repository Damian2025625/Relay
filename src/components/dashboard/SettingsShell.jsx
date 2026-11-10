"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Settings, User, Users, LayoutDashboard, Bell, ArrowLeft, Plug } from "lucide-react";

const SECTIONS = [
  { href: "/dashboard/settings/account", label: "Account", icon: User, desc: "Your name and email" },
  { href: "/dashboard/settings/notifications", label: "Notifications", icon: Bell, desc: "In-app, email and digest" },
  { href: "/dashboard/settings/integrations", label: "Integrations", icon: Plug, desc: "Slack, Teams, Calendar" },
  { href: "/dashboard/settings/workspace", label: "Workspace", icon: Users, desc: "Name, members, danger zone" },
  { href: "/dashboard/settings/board", label: "Board", icon: LayoutDashboard, desc: "Emoji, description, archive" },
];

export default function SettingsShell({ title, subtitle, children, wide = false }) {
  const pathname = usePathname();
  const router = useRouter();

  return (
    <div className="mx-auto max-w-[900px] p-4 sm:p-8">
      {/* Header */}
      <button
        onClick={() => router.push("/dashboard")}
        className="mb-3 inline-flex items-center gap-1.5 text-[13px] font-medium text-muted transition-colors hover:text-ink"
      >
        <ArrowLeft size={14} />
        Dashboard
      </button>
      <div className="flex items-center gap-2.5">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-surface">
          <Settings size={18} className="text-muted" />
        </span>
        <div>
          <h1 className="text-[24px] font-bold tracking-[-0.01em] text-ink">Settings</h1>
          <p className="text-[14px] text-muted">{subtitle || "Manage your account, workspace and boards."}</p>
        </div>
      </div>

      {/* Section nav */}
      <div className="mt-6 flex flex-wrap gap-2">
        {SECTIONS.map(({ href, label, icon: Icon, desc }) => {
          const active = pathname === href;
          return (
            <Link
              key={href}
              href={href}
              className={`flex items-center gap-2.5 rounded-xl border px-4 py-2.5 text-left transition-colors ${
                active
                  ? "border-brand/40 bg-brand/5 text-ink"
                  : "border-line bg-card text-ink hover:border-strong hover:bg-surface"
              }`}
            >
              <Icon size={16} className={active ? "text-brand" : "text-muted"} />
              <span>
                <span className="block text-[13px] font-semibold">{label}</span>
                <span className="block text-[11px] text-muted">{desc}</span>
              </span>
            </Link>
          );
        })}
      </div>

      {/* Content */}
      <div className={wide ? "mt-6" : "mt-6"}>
        {title && (
          <div className="mb-4">
            <h2 className="text-[16px] font-bold text-ink">{title}</h2>
          </div>
        )}
        {children}
      </div>
    </div>
  );
}
