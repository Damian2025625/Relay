"use client";

import { useEffect, useState, useCallback } from "react";
import { Loader2, Link2, Unlink, ChevronDown, Check } from "lucide-react";

function GithubIcon({ size = 16, className = "" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
    </svg>
  );
}

export default function GitHubConnect({ workspaceId, canManage }) {
  const [connected, setConnected] = useState(false);
  const [repoOwner, setRepoOwner] = useState("");
  const [repoName, setRepoName] = useState("");
  const [token, setToken] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [repos, setRepos] = useState([]);
  const [repoQuery, setRepoQuery] = useState("");
  const [repoDropdownOpen, setRepoDropdownOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const loadConnection = useCallback(async () => {
    if (!workspaceId) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/github/connection?workspaceId=${workspaceId}`);
      if (res.ok) {
        const data = await res.json();
        setConnected(data.connected);
        setRepoOwner(data.repoOwner || "");
        setRepoName(data.repoName || "");
        if (data.connected) setShowForm(false);
      }
    } catch {}
    setLoading(false);
  }, [workspaceId]);

  useEffect(() => { loadConnection(); }, [loadConnection]);

  useEffect(() => {
    if (!showForm || connected) return;
    if (token.trim().length < 10) { setRepos([]); return; }
    const t = setTimeout(() => loadRepos(token.trim()), 400);
    return () => clearTimeout(t);
  }, [token, showForm, connected]);

  async function loadRepos(tok) {
    const useTok = tok || token.trim();
    if (!useTok) return;
    try {
      const res = await fetch(`/api/github/repos?token=${encodeURIComponent(useTok)}`);
      const text = await res.text();
      const data = text ? JSON.parse(text) : {};
      if (res.ok) {
        setRepos(data.repos || []);
        setError("");
      } else {
        setRepos([]);
        setError(data.error || "Failed to load repos.");
      }
    } catch {
      setRepos([]);
      setError("Failed to load repos.");
    }
  }

  async function connect() {
    if (!token.trim() || !repoOwner || !repoName || saving) return;
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/github/connection", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workspaceId, token: token.trim(), repoOwner, repoName }),
      });
      const text = await res.text();
      const data = text ? JSON.parse(text) : {};
      if (res.ok) {
        setConnected(true);
        setShowForm(false);
        setToken("");
      } else {
        setError(data.error || "Failed to connect.");
      }
    } catch {
      setError("Something went wrong.");
    }
    setSaving(false);
  }

  async function disconnect() {
    if (!window.confirm("Disconnect GitHub? Existing synced tasks will remain but new issues won't sync.")) return;
    try {
      await fetch(`/api/github/connection?workspaceId=${workspaceId}`, { method: "DELETE" });
      setConnected(false);
      setRepoOwner("");
      setRepoName("");
    } catch {}
  }

  const filteredRepos = repos.filter((r) =>
    r.fullName.toLowerCase().includes(repoQuery.toLowerCase())
  );

  if (loading) {
    return (
      <div className="flex items-center gap-2 py-4 text-[13px] text-muted">
        <Loader2 size={14} className="animate-spin" />
        Loading...
      </div>
    );
  }

  return (
    <div className="mt-5">
      {!connected && !showForm && (
        <button
          onClick={() => { setShowForm(true); setToken(""); setRepos([]); setError(""); }}
          disabled={!canManage}
          className="flex items-center gap-2 rounded-lg border border-line px-4 py-2.5 text-[13px] font-medium text-ink transition-colors hover:bg-surface disabled:opacity-50"
        >
          <GithubIcon size={16} />
          Connect GitHub
        </button>
      )}

      {!connected && showForm && (
        <div className="rounded-xl border border-line p-4">
          <div>
            <label className="mb-1.5 block text-[12px] font-semibold uppercase tracking-wider text-muted">
              Personal Access Token
            </label>
            <input
              type="password"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="ghp_..."
              className="w-full rounded-lg border border-line px-3 py-2 text-[13px] text-ink placeholder:text-faint focus:border-brand focus:outline-none"
            />
            <p className="mt-1 text-[11px] text-muted">
              Create at GitHub → Settings → Developer settings → Personal access tokens. Scope: <code>repo</code>.
            </p>
          </div>

          <div className="mt-4 relative">
            <label className="mb-1.5 block text-[12px] font-semibold uppercase tracking-wider text-muted">
              Repository
            </label>
            <button
              onClick={() => setRepoDropdownOpen(!repoDropdownOpen)}
              className="flex w-full items-center justify-between rounded-lg border border-line px-3 py-2 text-left text-[13px] text-ink transition-colors hover:bg-surface"
            >
              <span className={repoOwner ? "text-ink" : "text-[#B9BDC6]"}>
                {repoOwner ? `${repoOwner}/${repoName}` : "Select a repository..."}
              </span>
              <ChevronDown size={14} className={`text-muted transition-transform ${repoDropdownOpen ? "rotate-180" : ""}`} />
            </button>
            {repoDropdownOpen && (
              <div className="absolute left-0 right-0 top-full z-30 mt-1 overflow-hidden rounded-xl border border-line bg-card shadow-xl">
                <input
                  type="text"
                  value={repoQuery}
                  onChange={(e) => setRepoQuery(e.target.value)}
                  placeholder="Search repos..."
                  autoFocus
                  className="w-full border-b border-line px-3 py-2 text-[13px] text-ink placeholder:text-faint focus:outline-none"
                />
                <div className="max-h-48 overflow-y-auto">
                  {filteredRepos.length === 0 ? (
                    <p className="px-3 py-3 text-[12px] text-muted">
                      {repos.length === 0 ? "No repos found. Check your token permissions." : "No matches."}
                    </p>
                  ) : (
                    filteredRepos.map((r) => (
                      <button
                        key={r.id}
                        onClick={() => { setRepoOwner(r.owner); setRepoName(r.name); setRepoDropdownOpen(false); setRepoQuery(""); }}
                        className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] text-ink transition-colors hover:bg-surface"
                      >
                        {r.private && <span className="text-[10px] text-muted">🔒</span>}
                        {r.fullName}
                        {r.owner === repoOwner && r.name === repoName && <Check size={14} className="ml-auto text-brand" />}
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {error && <p className="mt-3 text-[12px] text-red-600">{error}</p>}

          <div className="mt-4 flex gap-2">
            <button
              onClick={connect}
              disabled={saving || !token.trim() || !repoOwner}
              className="flex items-center gap-1.5 rounded-lg bg-brand px-4 py-2 text-[13px] font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-40"
            >
              {saving ? <Loader2 size={14} className="animate-spin" /> : <Link2 size={14} />}
              Connect
            </button>
            <button
              onClick={() => { setShowForm(false); setError(""); }}
              className="rounded-lg px-4 py-2 text-[13px] font-medium text-muted transition-colors hover:bg-surface hover:text-ink"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {connected && (
        <div className="flex items-center justify-between rounded-xl border border-line p-4">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#24292f] text-white">
              <GithubIcon size={18} />
            </span>
            <div>
              <p className="text-[13px] font-semibold text-ink">
                {repoOwner}/{repoName}
              </p>
              <p className="text-[12px] text-muted">Connected · issues & PRs will sync to configured columns</p>
            </div>
          </div>
          {canManage && (
            <button
              onClick={disconnect}
              className="flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-[12px] font-medium text-muted transition-colors hover:bg-red-50 hover:text-red-600"
            >
              <Unlink size={13} />
              Disconnect
            </button>
          )}
        </div>
      )}
    </div>
  );
}
