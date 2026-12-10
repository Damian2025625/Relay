"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { Loader2, Unlink, ChevronDown, Check, RefreshCw } from "lucide-react";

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
  const [boardId, setBoardId] = useState("");
  const [boards, setBoards] = useState([]);
  const [repos, setRepos] = useState([]);
  const [reposLoading, setReposLoading] = useState(false);
  const [repoQuery, setRepoQuery] = useState("");
  const [repoDropdownOpen, setRepoDropdownOpen] = useState(false);
  const [boardDropdownOpen, setBoardDropdownOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);
  const [error, setError] = useState("");
  const [savedMsg, setSavedMsg] = useState("");

  const repoMenuRef = useRef(null);
  const boardMenuRef = useRef(null);

  const loadConnection = useCallback(async () => {
    if (!workspaceId) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/github/connection?workspaceId=${workspaceId}`);
      if (res.ok) {
        const data = await res.json();
        setConnected(Boolean(data.connected));
        setRepoOwner(data.repoOwner || "");
        setRepoName(data.repoName || "");
        setBoardId(data.boardId || "");
        setBoards(data.boards || []);
      }
    } catch {}
    setLoading(false);
  }, [workspaceId]);

  useEffect(() => { loadConnection(); }, [loadConnection]);

  useEffect(() => {
    function onClickOutside(e) {
      if (repoMenuRef.current && !repoMenuRef.current.contains(e.target)) {
        setRepoDropdownOpen(false);
      }
      if (boardMenuRef.current && !boardMenuRef.current.contains(e.target)) {
        setBoardDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  async function loadRepos() {
    if (!workspaceId || reposLoading) return;
    setReposLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/github/repos?workspaceId=${workspaceId}`);
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setRepos(data.repos || []);
      } else {
        setError(data.error || "Failed to load repositories.");
      }
    } catch {
      setError("Failed to load repositories.");
    }
    setReposLoading(false);
  }

  async function updateSettings(nextOwner, nextName, nextBoardId) {
    if (!nextOwner || !nextName || saving) return;
    setSaving(true);
    setError("");
    setSavedMsg("");
    try {
      const res = await fetch("/api/github/connection", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceId,
          repoOwner: nextOwner,
          repoName: nextName,
          boardId: nextBoardId || null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setRepoOwner(data.repoOwner);
        setRepoName(data.repoName);
        setBoardId(data.boardId || "");
        setSavedMsg("Settings saved");
        setTimeout(() => setSavedMsg(""), 2500);
      } else {
        setError(data.error || "Failed to save settings.");
      }
    } catch {
      setError("Failed to save settings.");
    }
    setSaving(false);
  }

  async function disconnect() {
    setDisconnecting(true);
    try {
      await fetch(`/api/github/connection?workspaceId=${workspaceId}`, { method: "DELETE" });
      setConnected(false);
      setRepoOwner("");
      setRepoName("");
      setBoardId("");
      setRepos([]);
      setConfirmDisconnect(false);
    } catch {}
    setDisconnecting(false);
  }

  const filteredRepos = repos.filter((r) =>
    r.fullName.toLowerCase().includes(repoQuery.toLowerCase())
  );

  const selectedBoard = boards.find((b) => b.id === boardId) || boards[0] || null;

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
      {!connected && (
        <div>
          <a
            href={canManage ? `/api/github/oauth?workspaceId=${workspaceId}` : undefined}
            aria-disabled={!canManage}
            className={`inline-flex items-center gap-2 rounded-lg bg-[#24292f] px-4 py-2.5 text-[13px] font-medium text-white transition-opacity hover:opacity-90 ${
              !canManage ? "pointer-events-none opacity-50" : ""
            }`}
          >
            <GithubIcon size={16} />
            Connect with GitHub
          </a>
          <p className="mt-2 text-[12px] text-muted">
            Authorize with GitHub OAuth. Open issues and pull requests will automatically appear in a dedicated GitHub Inbox column on your chosen board.
          </p>
        </div>
      )}

      {connected && (
        <div className="rounded-xl border border-line p-4 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#24292f] text-white">
                <GithubIcon size={18} />
              </span>
              <div className="min-w-0">
                <p className="truncate text-[13px] font-semibold text-ink">
                  {repoOwner && repoName ? `${repoOwner}/${repoName}` : "GitHub Connected"}
                </p>
                <p className="text-[12px] text-muted">
                  Connected via OAuth · GitHub column appears automatically when issues are open
                </p>
              </div>
            </div>
            {canManage && (
              <button
                type="button"
                onClick={() => setConfirmDisconnect(true)}
                className="flex shrink-0 items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-[12px] font-medium text-muted transition-colors hover:bg-red-50 hover:text-red-600"
              >
                <Unlink size={13} />
                Disconnect
              </button>
            )}
          </div>

          {canManage && (
            <div className="grid gap-3 pt-2 border-t border-line sm:grid-cols-2">
              {/* Repository selector */}
              <div className="relative" ref={repoMenuRef}>
                <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-muted">
                  Repository
                </label>
                <button
                  type="button"
                  onClick={() => {
                    const next = !repoDropdownOpen;
                    setRepoDropdownOpen(next);
                    if (next && repos.length === 0) loadRepos();
                  }}
                  className="flex w-full items-center justify-between rounded-lg border border-line bg-card px-3 py-2 text-left text-[13px] text-ink transition-colors hover:bg-surface"
                >
                  <span className="truncate">
                    {repoOwner && repoName ? `${repoOwner}/${repoName}` : "Select a repository..."}
                  </span>
                  <ChevronDown size={14} className={`shrink-0 text-muted transition-transform ${repoDropdownOpen ? "rotate-180" : ""}`} />
                </button>
                {repoDropdownOpen && (
                  <div className="absolute left-0 right-0 top-full z-30 mt-1 overflow-hidden rounded-xl border border-line bg-card shadow-xl">
                    <div className="flex items-center border-b border-line pr-2">
                      <input
                        type="text"
                        value={repoQuery}
                        onChange={(e) => setRepoQuery(e.target.value)}
                        placeholder="Search repos..."
                        autoFocus
                        className="w-full bg-transparent px-3 py-2 text-[13px] text-ink placeholder:text-faint focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={loadRepos}
                        title="Refresh repositories"
                        className="rounded p-1 text-muted hover:bg-surface hover:text-ink"
                      >
                        <RefreshCw size={12} className={reposLoading ? "animate-spin" : ""} />
                      </button>
                    </div>
                    <div className="max-h-48 overflow-y-auto">
                      {reposLoading ? (
                        <div className="flex items-center gap-2 px-3 py-3 text-[12px] text-muted">
                          <Loader2 size={12} className="animate-spin" />
                          Loading repositories...
                        </div>
                      ) : filteredRepos.length === 0 ? (
                        <p className="px-3 py-3 text-[12px] text-muted">No repositories found.</p>
                      ) : (
                        filteredRepos.map((r) => (
                          <button
                            key={r.id}
                            type="button"
                            onClick={() => {
                              setRepoDropdownOpen(false);
                              setRepoQuery("");
                              updateSettings(r.owner, r.name, boardId);
                            }}
                            className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] text-ink transition-colors hover:bg-surface"
                          >
                            {r.private && <span className="text-[10px] text-muted">🔒</span>}
                            <span className="truncate">{r.fullName}</span>
                            {r.owner === repoOwner && r.name === repoName && (
                              <Check size={14} className="ml-auto shrink-0 text-brand" />
                            )}
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Target Board selector */}
              <div className="relative" ref={boardMenuRef}>
                <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-muted">
                  Target Board
                </label>
                <button
                  type="button"
                  onClick={() => setBoardDropdownOpen(!boardDropdownOpen)}
                  className="flex w-full items-center justify-between rounded-lg border border-line bg-card px-3 py-2 text-left text-[13px] text-ink transition-colors hover:bg-surface"
                >
                  <span className="truncate">
                    {selectedBoard ? selectedBoard.name : "No boards available"}
                  </span>
                  <ChevronDown size={14} className={`shrink-0 text-muted transition-transform ${boardDropdownOpen ? "rotate-180" : ""}`} />
                </button>
                {boardDropdownOpen && (
                  <div className="absolute left-0 right-0 top-full z-30 mt-1 max-h-48 overflow-y-auto rounded-xl border border-line bg-card py-1 shadow-xl">
                    {boards.length === 0 ? (
                      <p className="px-3 py-2 text-[12px] text-muted">No boards in this workspace.</p>
                    ) : (
                      boards.map((b) => (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => {
                            setBoardDropdownOpen(false);
                            updateSettings(repoOwner, repoName, b.id);
                          }}
                          className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] text-ink transition-colors hover:bg-surface"
                        >
                          <span className="truncate">{b.name}</span>
                          {b.id === (selectedBoard?.id || "") && (
                            <Check size={14} className="ml-auto shrink-0 text-brand" />
                          )}
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {(error || savedMsg || saving) && (
            <div className="flex items-center gap-2 text-[12px]">
              {saving && (
                <span className="flex items-center gap-1.5 text-muted">
                  <Loader2 size={12} className="animate-spin" />
                  Saving...
                </span>
              )}
              {error && <span className="text-red-600">{error}</span>}
              {savedMsg && <span className="text-green-600 font-medium">{savedMsg}</span>}
            </div>
          )}
        </div>
      )}

      {/* Disconnect confirmation modal */}
      {confirmDisconnect && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-sm rounded-xl border border-line bg-card p-5 shadow-2xl animate-in fade-in zoom-in-95 duration-150">
            <h3 className="text-[15px] font-semibold text-ink">Disconnect GitHub?</h3>
            <p className="mt-2 text-[13px] leading-relaxed text-muted">
              Existing synced tasks will remain on your board, but new issues and pull requests will no longer sync automatically.
            </p>
            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmDisconnect(false)}
                disabled={disconnecting}
                className="rounded-lg border border-line px-3.5 py-1.5 text-[13px] font-medium text-ink transition-colors hover:bg-surface disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={disconnect}
                disabled={disconnecting}
                className="flex items-center gap-1.5 rounded-lg bg-red-600 px-3.5 py-1.5 text-[13px] font-semibold text-white transition-colors hover:bg-red-700 disabled:opacity-50"
              >
                {disconnecting ? <Loader2 size={13} className="animate-spin" /> : <Unlink size={13} />}
                Disconnect
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
