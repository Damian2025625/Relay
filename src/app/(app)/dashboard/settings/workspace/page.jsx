"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Loader2, Save, Users, Trash2, ExternalLink, Shield } from "lucide-react";
import { useDashboard } from "../../context";
import SettingsShell from "@/components/dashboard/SettingsShell";
import { CustomDropdown } from "@/components/dashboard/NewTaskModal";
import { ToastContainer } from "@/components/dashboard/Toast";
import GitHubConnect from "@/components/dashboard/GitHubConnect";
import LinearConnect from "@/components/dashboard/LinearConnect";

export default function WorkspaceSettingsPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [toast, setToast] = useState(null);

  useEffect(() => {
    (async () => {
      await Promise.resolve(); // yield so setState is not synchronous within the effect
      const github = searchParams.get("github");
      if (github === "connected") setToast("GitHub connected.");
      else if (github === "denied") setToast({ message: "GitHub was not connected.", type: "error" });
      else if (github === "error") setToast({ message: "GitHub could not be connected.", type: "error" });
    })();
  }, [searchParams, setToast]);

  useEffect(() => {
    (async () => {
      await Promise.resolve(); // yield so setState is not synchronous within the effect
      const linear = searchParams.get("linear");
      if (linear === "connected") setToast("Linear connected.");
      else if (linear === "denied") setToast({ message: "Linear was not connected.", type: "error" });
      else if (linear === "error") setToast({ message: "Linear could not be connected.", type: "error" });
    })();
  }, [searchParams, setToast]);

  const { workspaces, activeWorkspaceId, setActiveWorkspaceId, loadWorkspaces } = useDashboard();
  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId) || workspaces[0] || null;
  const role = activeWorkspace?.role;
  const canManage = role === "owner" || role === "admin";
  const isOwner = role === "owner";

  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    (async () => {
      await Promise.resolve(); // yield so setState is not synchronous within the effect
      if (activeWorkspace?.name) setName(activeWorkspace.name);
    })();
  }, [activeWorkspace?.name, activeWorkspace?.id]);

  async function save() {
    if (!activeWorkspace || !name.trim() || saving) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/workspace/${activeWorkspace.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim() }),
      });
      const text = await res.text();
      const data = text ? JSON.parse(text) : {};
      if (res.ok) {
        setToast("Workspace renamed");
        await loadWorkspaces();
      } else {
        setToast({ message: data.error || "Failed to save.", type: "error" });
      }
    } catch {
      setToast({ message: "Something went wrong.", type: "error" });
    }
    setSaving(false);
  }

  async function deleteWorkspace() {
    if (!activeWorkspace || deleting) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/workspace/${activeWorkspace.id}`, { method: "DELETE" });
      if (res.ok) {
        setToast("Workspace deleted");
        setDeleteConfirm(false);
        // Reset to another workspace if one exists
        const remaining = workspaces.filter((w) => w.id !== activeWorkspace.id);
        setActiveWorkspaceId(remaining[0]?.id || null);
        await loadWorkspaces();
        if (remaining.length === 0) {
          router.push("/workspace");
        }
      } else {
        const text = await res.text();
        const data = text ? JSON.parse(text) : {};
        setToast({ message: data.error || "Failed to delete.", type: "error" });
      }
    } catch {
      setToast({ message: "Something went wrong.", type: "error" });
    }
    setDeleting(false);
  }

  // Switcher when the user has multiple workspaces
  const switcher = useCallback((id) => {
    setActiveWorkspaceId(id);
  }, [setActiveWorkspaceId]);

  if (!activeWorkspace) {
    return (
      <SettingsShell subtitle="Workspace preferences.">
        <p className="py-20 text-center text-[14px] text-muted">No workspace selected.</p>
      </SettingsShell>
    );
  }

  return (
    <SettingsShell subtitle="Name, members and danger zone for this workspace.">
      {/* Workspace switcher */}
      {workspaces.length > 1 && (
        <section className="rounded-2xl border border-line bg-card p-6">
          <label className="mb-1.5 block text-[12px] font-semibold uppercase tracking-wider text-muted">
            Editing workspace
          </label>
          <CustomDropdown
            value={activeWorkspace.id}
            onChange={switcher}
            placeholder="Select a workspace"
            options={workspaces.map((w) => ({
              id: w.id,
              label: `${w.name} (${w.role})`,
            }))}
          />
        </section>
      )}

      {/* General */}
      <section className={`mt-6 rounded-2xl border border-line bg-card p-6 ${workspaces.length > 1 ? "" : "mt-0"}`}>
        <h2 className="text-[15px] font-bold text-ink">General</h2>
        <p className="mt-0.5 text-[13px] text-muted">Shown to everyone in this workspace.</p>

        <div className="mt-5">
          <label className="mb-1.5 block text-[12px] font-semibold uppercase tracking-wider text-muted">
            Workspace name
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") save(); }}
            disabled={!canManage}
            maxLength={60}
            className="w-full rounded-lg border border-line bg-card px-3 py-2.5 text-[14px] text-ink focus:border-brand focus:outline-none disabled:opacity-50"
            placeholder="Workspace name"
          />
          {!canManage && (
            <p className="mt-1.5 text-[12px] text-muted">Only owners and admins can rename the workspace.</p>
          )}
        </div>

        <div className="mt-5 flex items-center justify-between rounded-xl border border-line p-4">
          <div>
            <p className="flex items-center gap-1.5 text-[13px] font-semibold text-ink">
              <Shield size={13} className="text-muted" />
              Your role
            </p>
            <p className="mt-0.5 text-[12px] text-muted capitalize">
              {role} · {isOwner ? "Full control including delete" : canManage ? "Can manage members and boards" : "Member access"}
            </p>
          </div>
          <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold capitalize ${
            isOwner ? "bg-ink text-white dark:text-black" : canManage ? "bg-brand/10 text-brand" : "bg-surface text-muted"
          }`}>
            {role}
          </span>
        </div>

        {canManage && (
          <div className="mt-4 flex justify-end">
            <button
              onClick={save}
              disabled={saving || !name.trim() || name.trim() === activeWorkspace.name}
              className="inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2 text-[13px] font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-40"
            >
              {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
              Save changes
            </button>
          </div>
        )}
      </section>

      {/* Members */}
      <section className="mt-6 rounded-2xl border border-line bg-card p-6">
        <h2 className="text-[15px] font-bold text-ink">Members</h2>
        <p className="mt-0.5 text-[13px] text-muted">
          Invite people and change their roles from the Teams page.
        </p>
        <div className="mt-4 flex items-center justify-between rounded-xl border border-line p-4">
          <div>
            <p className="flex items-center gap-1.5 text-[13px] font-semibold text-ink">
              <Users size={13} className="text-muted" />
              Workspace members
            </p>
            <p className="mt-0.5 text-[12px] text-muted">
              {workspaces.find((w) => w.id === activeWorkspace.id)?.boards?.length || 0} board(s) in this workspace
            </p>
          </div>
          <button
            onClick={() => router.push("/dashboard/teams")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-[12px] font-medium text-ink transition-colors hover:bg-surface"
          >
            Manage members
            <ExternalLink size={12} />
          </button>
        </div>
      </section>

      {/* GitHub */}
      {canManage && (
        <section className="mt-6 rounded-2xl border border-line bg-card p-6">
          <h2 className="flex items-center gap-2 text-[15px] font-bold text-ink">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" /></svg>
            GitHub
          </h2>
          <p className="mt-0.5 text-[13px] text-muted">
            Connect a repository to auto-sync issues and pull requests into board columns.
          </p>
          <GitHubConnect workspaceId={activeWorkspace.id} canManage={canManage} />
        </section>
      )}

      {/* Linear */}
      {canManage && (
        <section className="mt-6 rounded-2xl border border-line bg-card p-6">
          <h2 className="flex items-center gap-2 text-[15px] font-bold text-ink">
            <svg width="16" height="16" viewBox="0 0 100 100" fill="currentColor" className="text-[#5E6AD2]"><path d="M1.22541 61.5228c-.2225-.9485.90748-1.5459 1.59638-.857L39.3342 97.1782c.6889.6889.0915 1.8189-.857 1.5964C20.0515 94.4522 5.54779 79.9485 1.22541 61.5228ZM.00189135 46.8891c-.01764375.2833.08887215.5599.28957165.7606L52.3503 99.7085c.2007.2007.4773.3075.7606.2896 2.3692-.1476 4.6938-.46 6.9624-.9259.7645-.157 1.0301-1.0963.4782-1.6481L2.57595 39.4485c-.55186-.5519-1.49117-.2863-1.648174.4782-.465915 2.2686-.77832 4.5932-.92588465 6.9624ZM4.21093 29.7054c-.16649.3738-.08169.8106.20765 1.1l64.77602 64.776c.2894.2894.7262.3742 1.1.2077 1.7861-.7956 3.5171-1.6927 5.1855-2.684.5521-.328.6373-1.0867.1832-1.5407L8.43566 24.3367c-.45409-.4541-1.21271-.3689-1.54074.1832-.99132 1.6684-1.88843 3.3994-2.68399 5.1855ZM12.6587 18.074c-.3701-.3701-.393-.9637-.0443-1.3541C21.7795 6.45931 35.1114 0 49.9519 0 77.5927 0 100 22.4073 100 50.0481c0 14.8405-6.4593 28.1724-16.7199 37.3375-.3903.3487-.984.3258-1.3542-.0443L12.6587 18.074Z" /></svg>
            Linear
          </h2>
          <p className="mt-0.5 text-[13px] text-muted">
            Connect a Linear team to auto-sync issues into a dedicated Linear Inbox column.
          </p>
          <LinearConnect workspaceId={activeWorkspace.id} canManage={canManage} />
        </section>
      )}

      {/* Danger zone */}
      {isOwner && (
        <section className="mt-6 rounded-2xl border border-red-200 bg-card p-6">
          <h2 className="text-[15px] font-bold text-red-600">Danger zone</h2>
          <p className="mt-0.5 text-[13px] text-muted">
            Deleting a workspace removes all of its boards, tasks and members.
          </p>
          <div className="mt-4 flex items-center justify-between rounded-xl border border-red-200 p-4">
            <div>
              <p className="text-[13px] font-semibold text-ink">Delete workspace</p>
              <p className="mt-0.5 text-[12px] text-muted">
                This cannot be undone. Members will lose access immediately.
              </p>
            </div>
            <button
              onClick={() => setDeleteConfirm(true)}
              disabled={busy || deleting}
              className="inline-flex flex-shrink-0 items-center gap-1.5 rounded-lg border border-red-200 px-3 py-1.5 text-[12px] font-medium text-red-600 transition-colors hover:bg-red-50 disabled:opacity-50"
            >
              <Trash2 size={13} />
              Delete
            </button>
          </div>
        </section>
      )}

      {/* Delete confirm */}
      <AnimatePresence>
        {deleteConfirm && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40"
            onClick={() => { if (!deleting) setDeleteConfirm(false); }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 8 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="w-full max-w-[420px] rounded-2xl bg-card p-8 shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <h2 className="text-[18px] font-bold text-ink">Delete workspace?</h2>
              <p className="mt-2 text-[14px] text-muted">
                This will permanently delete <span className="font-semibold text-ink">&quot;{activeWorkspace.name}&quot;</span>,
                all of its boards, tasks and members. This cannot be undone.
              </p>
              <div className="mt-6 flex gap-3">
                <button
                  onClick={() => setDeleteConfirm(false)}
                  disabled={deleting}
                  className="flex-1 rounded-lg border border-line py-2.5 text-[14px] font-medium text-ink hover:bg-surface disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  onClick={deleteWorkspace}
                  disabled={deleting}
                  className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-red-500 py-2.5 text-[14px] font-semibold text-white hover:bg-red-600 disabled:opacity-50"
                >
                  {deleting ? (<><Loader2 size={15} className="animate-spin" /> Deleting...</>) : "Delete workspace"}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <ToastContainer toast={toast} onDone={() => setToast(null)} />
    </SettingsShell>
  );
}
