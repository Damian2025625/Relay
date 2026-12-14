"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { UserPlus, X, Loader2, Plus, Check, Mail, ChevronDown, Shield, Pencil, Eye } from "lucide-react";
import { invitableRoles } from "@/lib/invite-roles";

const ROLE_OPTIONS = [
  { value: "admin", label: "Admin", icon: Shield, desc: "Manage projects, columns and members" },
  { value: "editor", label: "Editor", icon: Pencil, desc: "Create and work on tasks" },
  { value: "viewer", label: "Viewer", icon: Eye, desc: "Read-only access" },
];

export default function InviteModal({ open, onClose, workspaceId, workspaceName, myRole }) {
  const allowedRoles = invitableRoles(myRole);
  const roleOptions = ROLE_OPTIONS.filter((o) => allowedRoles.includes(o.value));
  const [emails, setEmails] = useState([]);
  const [input, setInput] = useState("");
  const [role, setRole] = useState("editor");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [results, setResults] = useState(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    (async () => {
      await Promise.resolve(); // yield so setState is not synchronous within the effect
      if (cancelled) return;
      setEmails([]);
      setInput("");
      setRole(allowedRoles.includes("editor") ? "editor" : allowedRoles[0] || "viewer");
      setSending(false);
      setError("");
      setResults(null);
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  function addEmail() {
    const email = input.trim().toLowerCase();
    if (!email) return;
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      setError("Please enter a valid email address.");
      return;
    }
    if (emails.includes(email)) {
      setError("That email is already added.");
      return;
    }
    setEmails([...emails, email]);
    setInput("");
    setError("");
    inputRef.current?.focus();
  }

  function removeEmail(email) {
    setEmails(emails.filter((e) => e !== email));
  }

  async function sendInvites() {
    if (!emails.length || sending) return;
    setSending(true);
    setError("");
    try {
      const res = await fetch("/api/invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workspaceId, emails, role }),
      });
      const text = await res.text();
      const data = text ? JSON.parse(text) : {};
      if (res.ok) {
        setResults(data.results || []);
      } else {
        setError(data.error || "Failed to send invites.");
      }
    } catch {
      setError("Something went wrong. Please try again.");
    }
    setSending(false);
  }

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 sm:p-6 overflow-y-auto"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="relative flex w-full max-w-[460px] max-h-[calc(100dvh-2rem)] sm:max-h-[calc(100dvh-3rem)] flex-col rounded-2xl border border-line bg-card shadow-[0_24px_48px_-12px_rgba(0,0,0,0.18)] my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="relative z-20 flex-shrink-0 rounded-t-2xl border-b border-line bg-gradient-to-b from-[#F8FAFF] to-white dark:from-[#080808] dark:to-black px-6 pt-6 pb-5">
              <button
                onClick={onClose}
                className="absolute right-4 top-4 flex h-7 w-7 items-center justify-center rounded-md text-muted transition-colors hover:bg-surface hover:text-ink"
              >
                <X size={16} />
              </button>
              <div className="flex items-center gap-3.5">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-brand text-white shadow-[0_4px_12px_rgba(37,99,235,0.3)]">
                  <UserPlus size={20} strokeWidth={2.2} />
                </span>
                <div>
                  <h2 className="text-[18px] font-bold tracking-[-0.01em] text-ink">Invite members</h2>
                  <p className="mt-0.5 text-[13px] text-muted">
                    {workspaceName ? `Add teammates to ${workspaceName}.` : "Add teammates to this workspace."}
                  </p>
                </div>
              </div>
            </div>

            {/* Body */}
            <div className="relative z-10 flex-1 overflow-y-auto px-6 py-5">
              {results ? (
                <div className="flex flex-col gap-2">
                  {results.map((r) => (
                    <div key={r.email} className="flex items-center justify-between rounded-lg border border-line bg-surface px-3.5 py-2.5">
                      <span className="flex items-center gap-2.5 text-[13px] text-ink">
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand text-[10px] font-bold text-white">
                          {r.email.charAt(0).toUpperCase()}
                        </span>
                        {r.email}
                      </span>
                      {r.status === "invited" ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-green-50 px-2 py-0.5 text-[11px] font-medium text-green-700">
                          <Check size={11} />
                          Invited
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700">
                          Already invited
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <>
                  <label htmlFor="invite-email" className="block text-[12px] font-semibold uppercase tracking-wide text-muted">
                    Email addresses
                  </label>
                  <div className="mt-2 flex gap-2">
                    <input
                      ref={inputRef}
                      id="invite-email"
                      type="email"
                      placeholder="teammate@company.com"
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addEmail(); } }}
                      className="flex-1 rounded-lg border border-input bg-card px-3.5 py-2.5 text-[14px] text-ink placeholder:text-faint focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/10"
                    />
                    <button
                      type="button"
                      onClick={addEmail}
                      disabled={!input.trim()}
                      className="flex items-center gap-1.5 rounded-lg border border-line bg-card px-3.5 py-2.5 text-[13px] font-medium text-ink transition-colors hover:bg-surface disabled:opacity-40"
                    >
                      <Plus size={14} />
                      Add
                    </button>
                  </div>

                  {emails.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {emails.map((email) => (
                        <span
                          key={email}
                          className="inline-flex items-center gap-2 rounded-full border border-line bg-surface py-1 pl-1 pr-3 text-[13px] text-ink"
                        >
                          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand text-[11px] font-semibold text-white">
                            {email.charAt(0).toUpperCase()}
                          </span>
                          {email}
                          <button
                            type="button"
                            onClick={() => removeEmail(email)}
                            className="flex h-4 w-4 items-center justify-center rounded text-muted transition-colors hover:bg-[#E5E7EB] dark:hover:bg-[#1a1a1a] hover:text-ink"
                          >
                            <X size={11} />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}

                  {error && (
                    <p className="mt-3 text-[12px] font-medium text-red-500">{error}</p>
                  )}

                  <label className="mt-5 block text-[12px] font-semibold uppercase tracking-wide text-muted">
                    Role
                  </label>
                  <div className={`mt-2 grid gap-2 ${roleOptions.length === 3 ? "grid-cols-3" : roleOptions.length === 2 ? "grid-cols-2" : "grid-cols-1"}`}>
                    {roleOptions.map((opt) => {
                      const Icon = opt.icon;
                      const active = role === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setRole(opt.value)}
                          className={`flex flex-col items-center gap-1.5 rounded-lg border px-2 py-2.5 transition-colors ${
                            active
                              ? "border-brand bg-brand/5 text-brand"
                              : "border-input bg-card text-muted hover:border-[#B9BDC6] hover:text-ink"
                          }`}
                        >
                          <Icon size={16} />
                          <span className="text-[12px] font-semibold">{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                  <p className="mt-1.5 text-[12px] text-muted">
                    {ROLE_OPTIONS.find((o) => o.value === role)?.desc}
                  </p>

                  <p className="mt-4 flex items-center gap-1.5 text-[12px] text-muted">
                    <Mail size={12} />
                    They&apos;ll receive an email with an accept link.
                  </p>
                </>
              )}
            </div>

            {/* Footer */}
            <div className="relative z-20 flex-shrink-0 flex items-center justify-end gap-2.5 rounded-b-2xl border-t border-line bg-surface px-6 py-4">
              {results ? (
                <button
                  onClick={onClose}
                  className="rounded-lg bg-brand px-5 py-2 text-[13px] font-semibold text-white shadow-sm transition-all hover:bg-blue-700"
                >
                  Done
                </button>
              ) : (
                <>
                  <button
                    onClick={onClose}
                    className="rounded-lg px-4 py-2 text-[13px] font-medium text-muted transition-colors hover:bg-card hover:text-ink"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={sendInvites}
                    disabled={!emails.length || sending}
                    className="flex items-center gap-2 rounded-lg bg-brand px-5 py-2 text-[13px] font-semibold text-white shadow-sm transition-all hover:bg-blue-700 disabled:opacity-40 disabled:shadow-none"
                  >
                    {sending ? (
                      <>
                        <Loader2 size={15} className="animate-spin" />
                        Sending...
                      </>
                    ) : (
                      <>
                        <Mail size={15} />
                        Send {emails.length} invite{emails.length !== 1 ? "s" : ""}
                      </>
                    )}
                  </button>
                </>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
