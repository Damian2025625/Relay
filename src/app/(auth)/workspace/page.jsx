"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, Plus, X } from "lucide-react";

export default function WorkspacePage() {
  const router = useRouter();
  const [workspaceName, setWorkspaceName] = useState("");
  const [yourName, setYourName] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [invites, setInvites] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const initial = workspaceName.trim().charAt(0).toUpperCase() || "A";

  function addInvite() {
    const email = inviteEmail.trim();
    if (!email) return;
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      setError("Please enter a valid email address.");
      return;
    }
    if (invites.includes(email)) {
      setError("That teammate is already added.");
      return;
    }
    setInvites([...invites, email]);
    setInviteEmail("");
    setError("");
  }

  function removeInvite(email) {
    setInvites(invites.filter((e) => e !== email));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!workspaceName.trim()) {
      setError("Please enter a workspace name.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/workspace", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: workspaceName, invites }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Something went wrong.");
        setLoading(false);
        return;
      }
      router.push("/dashboard");
    } catch {
      setError("Something went wrong. Please try again.");
      setLoading(false);
    }
  }

  return (
    <>
      {/* Mobile logo */}
      <div className="mb-10 lg:hidden">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/images/logo-full-black.png" alt="Relay" className="h-6 w-auto" />
      </div>

      <h1 className="text-[24px] font-bold tracking-[-0.01em] text-ink">
        Name your workspace
      </h1>
      <p className="mt-1.5 text-[14px] text-muted">
        This is where your team&apos;s work will live.
      </p>

      {/* Workspace avatar */}
      <div className="mt-8 flex justify-center">
        <button
          type="button"
          className="relative flex h-24 w-24 items-center justify-center rounded-2xl bg-brand text-[40px] font-bold text-white transition-colors hover:bg-blue-700"
        >
          {initial}
          <span className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-brand">
            <Camera size={13} className="text-white" />
          </span>
        </button>
      </div>

      <form className="mt-8 flex flex-col gap-4" onSubmit={handleSubmit}>
        {/* Workspace name */}
        <div>
          <label htmlFor="workspace" className="block text-[13px] font-semibold text-ink">
            Workspace name
          </label>
          <input
            id="workspace"
            type="text"
            placeholder="Acme Inc."
            value={workspaceName}
            onChange={(e) => setWorkspaceName(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-line bg-card px-3.5 py-2.5 text-[14px] text-ink placeholder:text-[#C4C4C4] transition-colors focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand"
          />
        </div>

        {/* Your name */}
        <div>
          <label htmlFor="yourname" className="block text-[13px] font-semibold text-ink">
            Your name
          </label>
          <input
            id="yourname"
            type="text"
            placeholder="Alex Johnson"
            value={yourName}
            onChange={(e) => setYourName(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-line bg-card px-3.5 py-2.5 text-[14px] text-ink placeholder:text-[#C4C4C4] transition-colors focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand"
          />
        </div>

        {/* Invite teammates */}
        <div>
          <div className="flex items-center justify-between">
            <label htmlFor="invite" className="block text-[13px] font-semibold text-ink">
              Invite teammates
            </label>
            <span className="text-[13px] text-muted">Optional</span>
          </div>
          <div className="relative mt-1.5">
            <input
              id="invite"
              type="email"
              placeholder="Add teammates by email..."
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addInvite(); } }}
              className="w-full rounded-lg border border-line bg-card py-2.5 pl-3.5 pr-16 text-[14px] text-ink placeholder:text-[#C4C4C4] transition-colors focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand"
            />
            <button
              type="button"
              onClick={addInvite}
              className="absolute right-1 top-1/2 -translate-y-1/2 flex items-center gap-1 rounded-md px-3 py-1.5 text-[13px] font-semibold text-brand transition-colors hover:bg-blue-50"
            >
              <Plus size={14} />
              Add
            </button>
          </div>

          {/* Invite chips */}
          {invites.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {invites.map((email) => (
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
                    onClick={() => removeInvite(email)}
                    className="text-muted transition-colors hover:text-ink"
                  >
                    <X size={13} />
                  </button>
                </span>
              ))}
            </div>
          )}

          {invites.length > 0 && (
            <p className="mt-2 text-[13px] text-muted">They&apos;ll get an invite instantly.</p>
          )}
        </div>

        {error && (
          <p className="text-[13px] text-red-500">{error}</p>
        )}

        {/* Continue */}
        <button
          type="submit"
          disabled={loading}
          className="mt-2 w-full rounded-lg bg-brand py-3 text-[14px] font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
        >
          {loading ? "Creating..." : "Continue"}
        </button>
      </form>
    </>
  );
}
