"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { Loader2, Unlink, ChevronDown, Check, RefreshCw } from "lucide-react";
import { CustomDropdown } from "@/components/dashboard/NewTaskModal";
import { Skeleton } from "@/components/Skeleton";

function LinearIcon({ size = 16, className = "" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" fill="currentColor" className={className}>
      <path d="M1.22541 61.5228c-.2225-.9485.90748-1.5459 1.59638-.857L39.3342 97.1782c.6889.6889.0915 1.8189-.857 1.5964C20.0515 94.4522 5.54779 79.9485 1.22541 61.5228ZM.00189135 46.8891c-.01764375.2833.08887215.5599.28957165.7606L52.3503 99.7085c.2007.2007.4773.3075.7606.2896 2.3692-.1476 4.6938-.46 6.9624-.9259.7645-.157 1.0301-1.0963.4782-1.6481L2.57595 39.4485c-.55186-.5519-1.49117-.2863-1.648174.4782-.465915 2.2686-.77832 4.5932-.92588465 6.9624ZM4.21093 29.7054c-.16649.3738-.08169.8106.20765 1.1l64.77602 64.776c.2894.2894.7262.3742 1.1.2077 1.7861-.7956 3.5171-1.6927 5.1855-2.684.5521-.328.6373-1.0867.1832-1.5407L8.43566 24.3367c-.45409-.4541-1.21271-.3689-1.54074.1832-.99132 1.6684-1.88843 3.3994-2.68399 5.1855ZM12.6587 18.074c-.3701-.3701-.393-.9637-.0443-1.3541C21.7795 6.45931 35.1114 0 49.9519 0 77.5927 0 100 22.4073 100 50.0481c0 14.8405-6.4593 28.1724-16.7199 37.3375-.3903.3487-.984.3258-1.3542-.0443L12.6587 18.074Z" />
    </svg>
  );
}

export default function LinearConnect({ workspaceId, canManage }) {
  const [connected, setConnected] = useState(false);
  const [teamId, setTeamId] = useState("");
  const [teamName, setTeamName] = useState("");
  const [boardId, setBoardId] = useState("");
  const [boards, setBoards] = useState([]);
  const [teams, setTeams] = useState([]);
  const [teamsLoading, setTeamsLoading] = useState(false);
  const [teamDropdownOpen, setTeamDropdownOpen] = useState(false);
  const [boardDropdownOpen, setBoardDropdownOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);
  const [error, setError] = useState("");
  const [savedMsg, setSavedMsg] = useState("");

  const teamMenuRef = useRef(null);
  const boardMenuRef = useRef(null);

  const loadConnection = useCallback(async () => {
    if (!workspaceId) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/linear/connection?workspaceId=${workspaceId}`);
      if (res.ok) {
        const data = await res.json();
        setConnected(Boolean(data.connected));
        setTeamId(data.teamId || "");
        setTeamName(data.teamName || "");
        setBoardId(data.boardId || "");
        setBoards(data.boards || []);
      }
    } catch {}
    setLoading(false);
  }, [workspaceId]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await Promise.resolve(); // yield so setState is not synchronous within the effect
      if (cancelled) return;
      loadConnection();
    })();
    return () => { cancelled = true; };
  }, [loadConnection]);

  useEffect(() => {
    function onClickOutside(e) {
      if (teamMenuRef.current && !teamMenuRef.current.contains(e.target)) setTeamDropdownOpen(false);
      if (boardMenuRef.current && !boardMenuRef.current.contains(e.target)) setBoardDropdownOpen(false);
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  async function loadTeams() {
    if (!workspaceId || teamsLoading) return;
    setTeamsLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/linear/teams?workspaceId=${workspaceId}`);
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setTeams(data.teams || []);
      } else {
        setError(data.error || "Failed to load Linear teams.");
      }
    } catch {
      setError("Failed to load Linear teams.");
    }
    setTeamsLoading(false);
  }

  async function updateSettings(nextTeamId, nextTeamName, nextBoardId) {
    if (!nextTeamId || saving) return;
    setSaving(true);
    setError("");
    setSavedMsg("");
    try {
      const res = await fetch("/api/linear/connection", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceId,
          teamId: nextTeamId,
          teamName: nextTeamName,
          boardId: nextBoardId || null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setTeamId(data.teamId);
        setTeamName(data.teamName);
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
      const res = await fetch(`/api/linear/connection?workspaceId=${workspaceId}`, { method: "DELETE" });
      if (res.ok) {
        setConnected(false);
        setTeamId("");
        setTeamName("");
        setBoardId("");
        setTeams([]);
        setConfirmDisconnect(false);
      }
    } catch {}
    setDisconnecting(false);
  }

  const selectedBoard = boards.find((b) => b.id === boardId) || boards[0] || null;

  if (loading) {
    return (
      <div className="mt-5 space-y-2">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="flex items-center gap-3 rounded-xl border border-line bg-card px-4 py-3.5">
            <Skeleton className="h-8 w-8 shrink-0 rounded-lg" />
            <div className="min-w-0 flex-1 space-y-1.5">
              <Skeleton className="h-3.5 w-36" />
              <Skeleton className="h-3 w-52" />
            </div>
            <Skeleton className="h-8 w-20 shrink-0 rounded-lg" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="mt-5">
      {!connected && (
        <div>
          <a
            href={canManage ? `/api/linear/oauth?workspaceId=${workspaceId}` : undefined}
            aria-disabled={!canManage}
            className={`inline-flex items-center gap-2 rounded-lg bg-[#5E6AD2] px-4 py-2.5 text-[13px] font-medium text-white transition-opacity hover:opacity-90 ${
              !canManage ? "pointer-events-none opacity-50" : ""
            }`}
          >
            <LinearIcon size={15} />
            Connect with Linear
          </a>
          <p className="mt-2 text-[12px] text-muted">
            Authorize with Linear OAuth. Open issues from your selected team will automatically appear in a dedicated Linear Inbox column on your chosen board.
          </p>
        </div>
      )}

      {connected && (
        <div className="rounded-xl border border-line p-4 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#5E6AD2] text-white">
                <LinearIcon size={17} />
              </span>
              <div className="min-w-0">
                <p className="truncate text-[13px] font-semibold text-ink">
                  {teamName || "Linear Connected"}
                </p>
                <p className="text-[12px] text-muted">
                  Connected via OAuth · Linear column appears automatically when issues are open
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
              {/* Team selector */}
              <CustomDropdown
                value={teamId}
                onChange={(id) => {
                  setTeamId(id);
                  const team = teams.find((t) => t.id === id);
                  setTeamName(team ? team.name : "");
                  if (id) {
                    setTeamDropdownOpen(false);
                    updateSettings(id, teamName, boardId);
                  }
                }}
                placeholder="Select a team..."
                options={teams.map((t) => ({ id: t.id, label: `${t.key} - ${t.name}` }))}
              />

              {/* Target Board selector */}
              <CustomDropdown
                value={boardId}
                onChange={(id) => {
                  setBoardId(id);
                  if (id) {
                    setBoardDropdownOpen(false);
                    updateSettings(teamId, teamName, id);
                  }
                }}
                placeholder="Select a board..."
                options={boards.map((b) => ({ id: b.id, label: b.name }))}
              />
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
              {savedMsg && <span className="font-medium text-green-600">{savedMsg}</span>}
            </div>
          )}
        </div>
      )}

      {/* Disconnect confirmation modal */}
      {confirmDisconnect && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-sm rounded-xl border border-line bg-card p-5 shadow-2xl animate-in fade-in zoom-in-95 duration-150">
            <h3 className="text-[15px] font-semibold text-ink">Disconnect Linear?</h3>
            <p className="mt-2 text-[13px] leading-relaxed text-muted">
              Existing synced tasks will remain on your board, but new Linear issues will no longer sync automatically.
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