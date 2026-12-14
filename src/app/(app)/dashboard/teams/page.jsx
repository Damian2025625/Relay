"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import { Users, ChevronDown, Check, Trash2, Mail, Shield, Eye, Pencil, UserPlus, Clock, Search } from "lucide-react";
import { useDashboard } from "../context";
import InviteModal from "@/components/dashboard/InviteModal";
import { invitableRoles } from "@/lib/invite-roles";
import { ToastContainer } from "@/components/dashboard/Toast";
import { subscribeChannel } from "@/lib/realtime-client";

const ROLE_OPTIONS = [
  { value: "admin", label: "Admin", desc: "Can manage projects, members, and labels", icon: Shield },
  { value: "editor", label: "Editor", desc: "Can create and edit tasks, manage columns", icon: Pencil },
  { value: "viewer", label: "Viewer", desc: "Can view boards and tasks only", icon: Eye },
];

const ROLE_STYLES = {
  owner: { bg: "#0a0a0a", fg: "#ffffff", dot: "#0a0a0a" },
  admin: { bg: "#2563EB15", fg: "#2563EB", dot: "#2563EB" },
  editor: { bg: "#16A34A15", fg: "#16A34A", dot: "#16A34A" },
  viewer: { bg: "#6B6B6B15", fg: "#6B6B6B", dot: "#9CA3AF" },
};

function RolePill({ role }) {
  const s = ROLE_STYLES[role] || ROLE_STYLES.viewer;
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold capitalize"
      style={{ backgroundColor: s.bg, color: s.fg }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: s.dot }} />
      {role}
    </span>
  );
}

function RoleDropdown({ value, onChange, disabled }) {
  const [open, setOpen] = useState(false);
  const [menuStyle, setMenuStyle] = useState({});
  const triggerRef = useRef(null);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    function onDown(e) {
      if (
        triggerRef.current && !triggerRef.current.contains(e.target) &&
        menuRef.current && !menuRef.current.contains(e.target)
      ) {
        setOpen(false);
      }
    }
    function onScroll() {
      setOpen(false);
    }
    document.addEventListener("mousedown", onDown);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [open]);

  function getMenuStyle() {
    if (!triggerRef.current || typeof window === "undefined") return {};
    const rect = triggerRef.current.getBoundingClientRect();
    const menuW = Math.min(260, window.innerWidth - 24);
    let left = rect.right - menuW;
    if (left < 12) left = 12;
    if (left + menuW > window.innerWidth - 12) left = window.innerWidth - menuW - 12;

    const menuH = 190;
    const flipUp = rect.bottom + menuH + 8 > window.innerHeight;
    return {
      position: "fixed",
      top: flipUp ? undefined : rect.bottom + 6,
      bottom: flipUp ? window.innerHeight - rect.top + 6 : undefined,
      left,
      width: menuW,
      zIndex: 9999,
    };
  }

  return (
    <div className="relative inline-block">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => {
          if (disabled) return;
          if (!open) setMenuStyle(getMenuStyle());
          setOpen(!open);
        }}
        disabled={disabled}
        className={`flex h-8 items-center gap-1.5 rounded-lg border border-line bg-card px-2.5 text-[12px] font-medium text-ink transition-colors ${
          disabled ? "cursor-default opacity-60" : "hover:bg-surface"
        }`}
      >
        <span className="capitalize">{value}</span>
        {!disabled && <ChevronDown size={12} className={`text-muted transition-transform ${open ? "rotate-180" : ""}`} />}
      </button>

      {open && typeof document !== "undefined" && createPortal(
        <div
          ref={menuRef}
          style={menuStyle}
          className="overflow-hidden rounded-xl border border-line bg-card py-1.5 shadow-xl"
        >
          {ROLE_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => { onChange(opt.value); setOpen(false); }}
              className="flex w-full items-start gap-2.5 px-3 py-2 text-left transition-colors hover:bg-surface"
            >
              <opt.icon size={14} className="mt-0.5 flex-shrink-0 text-muted" />
              <span className="flex-1 min-w-0">
                <span className="block text-[13px] font-medium text-ink">{opt.label}</span>
                <span className="block text-[11px] text-muted leading-snug">{opt.desc}</span>
              </span>
              {opt.value === value && <Check size={14} className="mt-0.5 flex-shrink-0 text-brand" />}
            </button>
          ))}
        </div>,
        document.body
      )}
    </div>
  );
}

function Avatar({ name, email, size = 32, bg }) {
  const initial = name?.charAt(0)?.toUpperCase() || email?.charAt(0)?.toUpperCase() || "?";
  return (
    <span
      className="flex flex-shrink-0 items-center justify-center rounded-full font-bold text-white"
      style={{ width: size, height: size, backgroundColor: bg || "#2563EB", fontSize: size * 0.375 }}
    >
      {initial}
    </span>
  );
}

function joinedLabel(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  const now = new Date();
  const diffMs = now - d;
  const mins = Math.floor(diffMs / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: d.getFullYear() !== now.getFullYear() ? "numeric" : undefined });
}

export default function TeamsPage() {
  const { activeWorkspaceId, activeWorkspace } = useDashboard();
  const [owner, setOwner] = useState(null);
  const [members, setMembers] = useState([]);
  const [myRole, setMyRole] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showInvite, setShowInvite] = useState(false);
  const [toast, setToast] = useState(null);
  const [removingId, setRemovingId] = useState(null);
  const [search, setSearch] = useState("");

  const canManage = myRole === "owner" || myRole === "admin";
  const canInvite = invitableRoles(myRole).length > 0;
  const isOwner = myRole === "owner";

  const loadMembers = useCallback(async (silent = false) => {
    if (!activeWorkspaceId) return;
    if (!silent) setLoading(true);
    try {
      const res = await fetch(`/api/members?workspaceId=${activeWorkspaceId}`);
      if (res.ok) {
        const data = await res.json();
        setOwner(data.owner);
        setMembers(data.members || []);
        setMyRole(data.myRole);
      }
    } catch {}
    if (!silent) setLoading(false);
  }, [activeWorkspaceId]);

  useEffect(() => {
    (async () => {
      await Promise.resolve(); // yield so setState is not synchronous within the effect
      await loadMembers();
    })();
  }, [loadMembers]);

  useEffect(() => {
    if (!activeWorkspaceId) return;
    const unsub = subscribeChannel(`private-workspace-${activeWorkspaceId}`, "workspace:changed", () => {
      loadMembers(true);
    });
    return unsub;
  }, [activeWorkspaceId, loadMembers]);

  async function changeRole(memberId, role) {
    const prev = members;
    setMembers((list) => list.map((m) => (m.id === memberId ? { ...m, role } : m)));
    try {
      const res = await fetch(`/api/members/${memberId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role }),
      });
      const text = await res.text();
      const data = text ? JSON.parse(text) : {};
      if (!res.ok) {
        setMembers(prev);
        setToast(data.error || "Failed to change role.");
      } else {
        setToast("Role updated.");
      }
    } catch {
      setMembers(prev);
      setToast("Failed to change role.");
    }
  }

  async function removeMember(member) {
    if (!window.confirm(`Remove ${member.user?.name || member.email} from this workspace?`)) return;
    setRemovingId(member.id);
    try {
      const res = await fetch(`/api/members/${member.id}`, { method: "DELETE" });
      const text = await res.text();
      const data = text ? JSON.parse(text) : {};
      if (res.ok) {
        setMembers((list) => list.filter((m) => m.id !== member.id));
        setToast("Member removed.");
      } else {
        setToast(data.error || "Failed to remove member.");
      }
    } catch {
      setToast("Failed to remove member.");
    }
    setRemovingId(null);
  }

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-brand border-t-transparent" />
      </div>
    );
  }

  const active = members.filter((m) => m.status === "active");
  const pending = members.filter((m) => m.status === "pending");

  const q = search.trim().toLowerCase();
  const filteredActive = q
    ? active.filter((m) => {
        const p = m.user || { email: m.email };
        return (p.name || "").toLowerCase().includes(q) || (p.email || "").toLowerCase().includes(q);
      })
    : active;
  const filteredPending = q ? pending.filter((m) => m.email?.toLowerCase().includes(q)) : pending;
  const showSearch = active.length + pending.length > 3;

  const totalSeats = active.length + 1;

  return (
    <div className="mx-auto max-w-4xl px-3.5 py-5 sm:px-6 sm:py-8">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-[20px] sm:text-[24px] font-bold tracking-tight text-ink">Team</h1>
          <p className="mt-0.5 sm:mt-1 text-[12px] sm:text-[13px] text-muted">
            {totalSeats} member{totalSeats === 1 ? "" : "s"}
            {pending.length > 0 && ` · ${pending.length} pending invite${pending.length === 1 ? "" : "s"}`}
          </p>
        </div>
        {canInvite && (
          <button
            onClick={() => setShowInvite(true)}
            className="flex h-9 items-center justify-center gap-1.5 rounded-lg bg-brand px-4 text-[13px] font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 shrink-0 self-start sm:self-auto"
          >
            <UserPlus size={15} />
            <span>Invite member</span>
          </button>
        )}
      </div>

      {/* Search */}
      {showSearch && (
        <div className="relative mt-4 sm:mt-6 w-full sm:max-w-xs">
          <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#B9BDC6]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search members..."
            className="h-9 w-full rounded-lg border border-line bg-card pl-8 pr-3 text-[13px] text-ink placeholder:text-faint focus:border-brand focus:outline-none transition-colors"
          />
        </div>
      )}

      {/* Members - Desktop Table */}
      <div className="mt-4 hidden sm:block overflow-x-auto rounded-xl border border-line bg-card">
        <table className="w-full">
          <thead>
            <tr className="border-b border-line bg-surface/50">
              <th className="rounded-tl-xl px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-muted">Member</th>
              <th className="px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-muted">Role</th>
              <th className="px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-muted">Joined</th>
              <th className="w-12 rounded-tr-xl px-4 py-2.5" />
            </tr>
          </thead>
          <tbody>
            {/* Owner */}
            {owner && (
              <tr className="border-b border-line">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <Avatar name={owner.name} email={owner.email} bg="#0a0a0a" />
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-medium text-ink">{owner.name}</p>
                      <p className="truncate text-[12px] text-muted">{owner.email}</p>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3"><RolePill role="owner" /></td>
                <td className="px-4 py-3 text-[12px] text-muted">—</td>
                <td className="px-4 py-3" />
              </tr>
            )}

            {/* Active members */}
            {filteredActive.map((m, i) => {
              const person = m.user || { email: m.email };
              const canModify = canManage && (isOwner || m.role !== "admin");
              return (
                <tr key={m.id} className={`transition-colors hover:bg-surface/40 ${i === filteredActive.length - 1 && !owner ? "rounded-b-xl" : "border-b border-line"}`}>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <Avatar name={person.name} email={person.email} bg="#2563EB" />
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-medium text-ink">{person.name || person.email}</p>
                        <p className="truncate text-[12px] text-muted">{person.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    {canManage ? (
                      <RoleDropdown value={m.role} onChange={(role) => changeRole(m.id, role)} disabled={!canModify} />
                    ) : (
                      <RolePill role={m.role} />
                    )}
                  </td>
                  <td className="px-4 py-3 text-[12px] text-muted">{joinedLabel(m.createdAt)}</td>
                  <td className="px-4 py-3 text-right">
                    {canModify && (
                      <button
                        onClick={() => removeMember(m)}
                        disabled={removingId === m.id}
                        title="Remove from workspace"
                        className="flex h-7 w-7 items-center justify-center rounded-md text-muted transition-colors hover:bg-red-50 hover:text-red-500 disabled:opacity-40"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}

            {filteredActive.length === 0 && !owner && (
              <tr>
                <td colSpan={4} className="p-8 text-center text-[13px] text-muted">
                  No members found matching &quot;{search}&quot;.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Members - Mobile Cards */}
      <div className="mt-3 sm:hidden divide-y divide-line rounded-xl border border-line bg-card overflow-hidden">
        {/* Owner */}
        {owner && (
          <div className="p-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <Avatar name={owner.name} email={owner.email} size={36} bg="#0a0a0a" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="truncate text-[13px] font-semibold text-ink">{owner.name}</p>
                  <RolePill role="owner" />
                </div>
                <p className="truncate text-[12px] text-muted">{owner.email}</p>
              </div>
            </div>
          </div>
        )}

        {/* Active members */}
        {filteredActive.map((m) => {
          const person = m.user || { email: m.email };
          const canModify = canManage && (isOwner || m.role !== "admin");
          return (
            <div key={m.id} className="p-3.5 flex items-center justify-between gap-3 transition-colors hover:bg-surface/30">
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <Avatar name={person.name} email={person.email} size={36} bg="#2563EB" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-medium text-ink">{person.name || person.email}</p>
                  <p className="truncate text-[12px] text-muted">{person.email}</p>
                  {m.createdAt && (
                    <p className="mt-0.5 text-[11px] text-muted">Joined {joinedLabel(m.createdAt)}</p>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {canManage ? (
                  <RoleDropdown value={m.role} onChange={(role) => changeRole(m.id, role)} disabled={!canModify} />
                ) : (
                  <RolePill role={m.role} />
                )}
                {canModify && (
                  <button
                    onClick={() => removeMember(m)}
                    disabled={removingId === m.id}
                    title="Remove from workspace"
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-muted transition-colors hover:bg-red-50 hover:text-red-500 disabled:opacity-40"
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            </div>
          );
        })}

        {filteredActive.length === 0 && !owner && (
          <div className="p-6 text-center text-[13px] text-muted">
            No members found matching &quot;{search}&quot;.
          </div>
        )}
      </div>

      {/* Pending invites */}
      {pending.length > 0 && (
        <>
          <div className="mt-6 sm:mt-8 flex items-center gap-2">
            <Clock size={14} className="text-muted" />
            <h2 className="text-[13px] font-semibold text-ink">Pending invites</h2>
            <span className="rounded-full bg-surface px-1.5 py-0.5 text-[10px] font-semibold text-muted">{pending.length}</span>
          </div>

          {/* Pending - Desktop Table */}
          <div className="mt-3 hidden sm:block overflow-x-auto rounded-xl border border-line bg-card">
            <table className="w-full">
              <thead>
                <tr className="border-b border-line bg-surface/50">
                  <th className="rounded-tl-xl px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-muted">Email</th>
                  <th className="px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-muted">Role</th>
                  <th className="px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-muted">Status</th>
                  <th className="w-12 rounded-tr-xl px-4 py-2.5" />
                </tr>
              </thead>
              <tbody>
                {filteredPending.map((m) => (
                  <tr key={m.id} className="border-b border-line transition-colors hover:bg-surface/40">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-surface text-muted">
                          <Mail size={14} />
                        </span>
                        <p className="truncate text-[13px] font-medium text-ink">{m.email}</p>
                      </div>
                    </td>
                    <td className="px-4 py-3"><RolePill role={m.role} /></td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1.5 text-[12px] text-amber-700">
                        <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                        Invite sent
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {canManage && (isOwner || m.role !== "admin") && (
                        <button
                          onClick={() => removeMember(m)}
                          disabled={removingId === m.id}
                          title="Revoke invite"
                          className="flex h-7 w-7 items-center justify-center rounded-md text-muted transition-colors hover:bg-red-50 hover:text-red-500 disabled:opacity-40"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pending - Mobile Cards */}
          <div className="mt-3 sm:hidden divide-y divide-line rounded-xl border border-line bg-card overflow-hidden">
            {filteredPending.map((m) => (
              <div key={m.id} className="p-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-surface text-muted">
                    <Mail size={15} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-medium text-ink">{m.email}</p>
                    <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-amber-600 dark:text-amber-400">
                      <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                      <span>Invite sent</span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <RolePill role={m.role} />
                  {canManage && (isOwner || m.role !== "admin") && (
                    <button
                      onClick={() => removeMember(m)}
                      disabled={removingId === m.id}
                      title="Revoke invite"
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-muted transition-colors hover:bg-red-50 hover:text-red-500 disabled:opacity-40"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Role legend */}
      <div className="mt-6 sm:mt-8 rounded-xl border border-line bg-surface p-3.5 sm:p-4">
        <p className="text-[12px] font-semibold uppercase tracking-wide text-muted">Roles</p>
        <div className="mt-2.5 grid gap-2 sm:grid-cols-3">
          {ROLE_OPTIONS.map((opt) => (
            <div key={opt.value} className="flex items-start gap-2.5">
              <opt.icon size={14} className="mt-0.5 flex-shrink-0 text-muted" />
              <p className="text-[12px] leading-5 text-muted">
                <span className="font-semibold text-ink">{opt.label}:</span> {opt.desc}
              </p>
            </div>
          ))}
        </div>
      </div>

      <InviteModal
        open={showInvite}
        onClose={() => { setShowInvite(false); loadMembers(); }}
        workspaceId={activeWorkspaceId}
        workspaceName={activeWorkspace?.name}
        myRole={myRole}
      />

      <ToastContainer toast={toast} onDone={() => setToast(null)} />
    </div>
  );
}
