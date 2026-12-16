"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Hash,
  Send,
  Paperclip,
  X,
  FileText,
  Download,
  Search,
  MessageSquare,
  ArrowLeft,
  Link2,
  CheckSquare,
  Users,
} from "lucide-react";
import { useDashboard } from "../context";
import { subscribeChannel } from "@/lib/realtime-client";
import { Skeleton } from "@/components/Skeleton";

function formatTime(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function formatDateDivider(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
  return d.toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" });
}

function formatBytes(bytes) {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/* Display name for a channel. The default group channel is stored as "general"
   internally (so existing workspaces keep a single channel), but we show it as
   "General chat". Named channels show their plain name without a "#" prefix. */
function channelLabel(channel) {
  if (!channel) return "";
  if (channel.type !== "group") return channel.name || "Teammate";
  const name = (channel.name || "").trim();
  if (!name || name.toLowerCase() === "general") return "General chat";
  return name;
}

function UserAvatar({ person, size = "md" }) {
  const [imgErr, setImgErr] = useState(false);
  const dims = size === "sm" ? "w-7 h-7 text-[11px]" : size === "lg" ? "w-10 h-10 text-sm" : "w-8 h-8 text-xs";
  const initials = (person?.name || person?.email || "?")
    .split(/[\s@]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase())
    .join("");

  const avatarSrc = person?.avatar
    ? person.avatar.startsWith("http") || person.avatar.startsWith("data:")
      ? person.avatar
      : `/api/account/avatar?userId=${person.id}`
    : null;

  if (avatarSrc && !imgErr) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={avatarSrc}
        alt={person?.name || person?.email || "User"}
        onError={() => setImgErr(true)}
        className={`${dims} rounded-full object-cover shrink-0 border border-line bg-surface`}
      />
    );
  }

  return (
    <div
      className={`${dims} rounded-full shrink-0 bg-brand/15 text-brand font-semibold flex items-center justify-center border border-brand/20`}
    >
      {initials || "?"}
    </div>
  );
}

export default function ChatPage() {
  const dashboard = useDashboard();
  const user = dashboard?.user;
  const activeWorkspace = dashboard?.activeWorkspace;
  const workspaceId = activeWorkspace?.id || dashboard?.activeWorkspaceId;

  const [channels, setChannels] = useState([]);
  const [members, setMembers] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [selectedChannelId, setSelectedChannelId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loadingChannels, setLoadingChannels] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [mobileShowThread, setMobileShowThread] = useState(false);

  const [search, setSearch] = useState("");
  const [draft, setDraft] = useState("");
  const [attachment, setAttachment] = useState(null);
  const [linkedTask, setLinkedTask] = useState(null);
  const [showTaskPicker, setShowTaskPicker] = useState(false);
  const [taskSearch, setTaskSearch] = useState("");
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const fileInputRef = useRef(null);
  const messagesEndRef = useRef(null);
  const selectedChannelIdRef = useRef(selectedChannelId);

  // Keep the ref in sync from an effect (not during render) so the Pusher
  // handler below can read the current channel without re-subscribing.
  useEffect(() => {
    selectedChannelIdRef.current = selectedChannelId;
  }, [selectedChannelId]);

  const loadChannels = useCallback(async () => {
    if (!workspaceId) return;
    setLoadingChannels(true);
    try {
      const res = await fetch(`/api/chat/channels?workspaceId=${encodeURIComponent(workspaceId)}`);
      if (!res.ok) throw new Error("Failed to load chat channels");
      const data = await res.json();
      setChannels(data.channels || []);
      setMembers(data.members || []);
      setTasks(data.tasks || []);
      setSelectedChannelId((prev) => {
        if (prev && (data.channels || []).some((c) => c.id === prev)) return prev;
        return data.channels?.[0]?.id || null;
      });
    } catch (err) {
      setErrorMsg(err?.message || "Failed to load chat");
    } finally {
      setLoadingChannels(false);
    }
  }, [workspaceId]);

  // Reset the chat when the workspace changes, then load its channels.
  // The `await` yields a tick first so these updates are not applied
  // synchronously during the effect (react-hooks/set-state-in-effect).
  useEffect(() => {
    let cancelled = false;
    (async () => {
      await Promise.resolve();
      if (cancelled) return;
      setSelectedChannelId(null);
      setMessages([]);
      setMobileShowThread(false);
      if (!workspaceId) {
        setLoadingChannels(false);
        return;
      }
      setLoadingChannels(true);
      await loadChannels();
    })();
    return () => {
      cancelled = true;
    };
  }, [loadChannels, workspaceId]);

  const loadMessages = useCallback(async (channelId) => {
    if (!channelId) return;
    setLoadingMessages(true);
    setErrorMsg("");
    try {
      const res = await fetch(`/api/chat/channels/${channelId}/messages`);
      if (!res.ok) throw new Error("Failed to load messages");
      const data = await res.json();
      setMessages(data.messages || []);
      setChannels((prev) =>
        prev.map((c) => (c.id === channelId ? { ...c, unreadCount: 0 } : c))
      );
    } catch (err) {
      setErrorMsg(err?.message || "Failed to load messages");
    } finally {
      setLoadingMessages(false);
    }
  }, []);

  // Load messages whenever the selected channel changes. The `await` yields a
  // tick first so the loading state is not set synchronously during the effect.
  useEffect(() => {
    if (!selectedChannelId) return;
    let cancelled = false;
    (async () => {
      await Promise.resolve();
      if (!cancelled) await loadMessages(selectedChannelId);
    })();
    return () => {
      cancelled = true;
    };
  }, [selectedChannelId, loadMessages]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, selectedChannelId]);

  // Real-time Pusher subscriptions
  useEffect(() => {
    if (!workspaceId || !user?.id) return;

    const handleIncoming = (payload) => {
      const { channelId, message } = payload || {};
      if (!channelId || !message) return;

      const isCurrent = selectedChannelIdRef.current === channelId;
      if (isCurrent) {
        setMessages((prev) => {
          if (prev.some((m) => m.id === message.id)) return prev;
          return [...prev, message];
        });
        if (message.senderId !== user.id) {
          fetch(`/api/chat/channels/${channelId}/messages?limit=1`).catch(() => {});
        }
      }

      setChannels((prev) => {
        const exists = prev.some((c) => c.id === channelId);
        if (!exists) {
          loadChannels();
          return prev;
        }
        return prev.map((c) => {
          if (c.id !== channelId) return c;
          const incUnread = !isCurrent && message.senderId !== user.id ? 1 : 0;
          return {
            ...c,
            lastMessage: message,
            updatedAt: message.createdAt,
            unreadCount: (c.unreadCount || 0) + incUnread,
          };
        });
      });
    };

    const unsubWorkspace = subscribeChannel(
      `private-workspace-${workspaceId}`,
      "chat:message",
      handleIncoming
    );
    const unsubUser = subscribeChannel(
      `private-user-${user.id}`,
      "chat:message",
      handleIncoming
    );

    return () => {
      unsubWorkspace();
      unsubUser();
    };
  }, [workspaceId, user?.id, loadChannels]);

  const activeChannel = useMemo(
    () => channels.find((c) => c.id === selectedChannelId) || null,
    [channels, selectedChannelId]
  );

  const groupChannels = useMemo(
    () => channels.filter((c) => c.type === "group"),
    [channels]
  );

  const dmChannels = useMemo(
    () => channels.filter((c) => c.type === "dm"),
    [channels]
  );

  const otherMembersWithoutDm = useMemo(() => {
    const dmPeerIds = new Set(dmChannels.map((c) => c.peer?.id).filter(Boolean));
    return members.filter((m) => m.id !== user?.id && !dmPeerIds.has(m.id));
  }, [members, dmChannels, user?.id]);

  const q = search.trim().toLowerCase();
  const filteredDmChannels = useMemo(() => {
    if (!q) return dmChannels;
    return dmChannels.filter(
      (c) =>
        c.name?.toLowerCase().includes(q) ||
        c.peer?.email?.toLowerCase().includes(q)
    );
  }, [dmChannels, q]);

  const filteredNewMembers = useMemo(() => {
    if (!q) return otherMembersWithoutDm;
    return otherMembersWithoutDm.filter(
      (m) =>
        m.name?.toLowerCase().includes(q) ||
        m.email?.toLowerCase().includes(q)
    );
  }, [otherMembersWithoutDm, q]);

  const filteredTasks = useMemo(() => {
    const tq = taskSearch.trim().toLowerCase();
    if (!tq) return tasks.slice(0, 12);
    return tasks
      .filter(
        (t) =>
          t.title?.toLowerCase().includes(tq) ||
          t.boardName?.toLowerCase().includes(tq)
      )
      .slice(0, 12);
  }, [tasks, taskSearch]);

  const openOrCreateDm = async (targetUserId) => {
    if (!workspaceId || !targetUserId) return;
    setErrorMsg("");
    try {
      const res = await fetch("/api/chat/channels", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workspaceId, targetUserId }),
      });
      if (!res.ok) throw new Error("Could not start conversation");
      const data = await res.json();
      const ch = data.channel;
      if (ch) {
        setChannels((prev) => {
          if (prev.some((c) => c.id === ch.id)) return prev;
          return [...prev, ch];
        });
        setSelectedChannelId(ch.id);
        setMobileShowThread(true);
      }
    } catch (err) {
      setErrorMsg(err?.message || "Could not start direct message");
    }
  };

  const handleSend = async (e) => {
    if (e) e.preventDefault();
    if (!selectedChannelId || sending) return;
    if (!draft.trim() && !attachment && !linkedTask) return;

    setSending(true);
    setErrorMsg("");
    try {
      let res;
      if (attachment) {
        const fd = new FormData();
        fd.append("body", draft.trim());
        if (linkedTask?.id) fd.append("taskId", linkedTask.id);
        fd.append("file", attachment);
        res = await fetch(`/api/chat/channels/${selectedChannelId}/messages`, {
          method: "POST",
          body: fd,
        });
      } else {
        res = await fetch(`/api/chat/channels/${selectedChannelId}/messages`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            body: draft.trim(),
            taskId: linkedTask?.id || null,
          }),
        });
      }

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || "Failed to send message");
      }

      const { message } = await res.json();
      setMessages((prev) => {
        if (prev.some((m) => m.id === message.id)) return prev;
        return [...prev, message];
      });
      setChannels((prev) =>
        prev.map((c) =>
          c.id === selectedChannelId
            ? { ...c, lastMessage: message, updatedAt: message.createdAt }
            : c
        )
      );
      setDraft("");
      setAttachment(null);
      setLinkedTask(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch (err) {
      setErrorMsg(err?.message || "Failed to send message");
    } finally {
      setSending(false);
    }
  };

  if (!workspaceId) {
    return (
      <div className="flex-1 flex items-center justify-center p-8 text-center">
        <div>
          <MessageSquare className="w-10 h-10 text-muted mx-auto mb-3" />
          <p className="text-sm font-medium text-ink">No active workspace selected</p>
          <p className="text-xs text-muted mt-1">Select or create a workspace to start chatting with your team.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 h-full min-h-0 overflow-hidden bg-card">
      {/* Left Sidebar: Channels & Teammates */}
      <aside
        className={`${
          mobileShowThread ? "hidden md:flex" : "flex"
        } w-full md:w-72 lg:w-80 shrink-0 flex-col border-r border-line bg-surface/40 min-h-0`}
      >
        <div className="p-4 border-b border-line">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h1 className="text-base font-semibold text-ink">Team Chat</h1>
              <p className="text-xs text-muted truncate">{activeWorkspace?.name || "Workspace"}</p>
            </div>
            <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-brand/10 text-brand">
              <Users className="w-3 h-3" />
              {members.length}
            </span>
          </div>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search people or channels..."
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-line bg-card text-ink placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-brand/30"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-5">
          {/* Group Channels */}
          <div>
            <p className="px-2 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted">
              Channels
            </p>
            {loadingChannels && channels.length === 0 ? (
              <div className="space-y-1 px-2">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="flex items-center gap-2.5 rounded-lg px-1 py-2">
                    <Skeleton className="h-6 w-6 shrink-0 rounded-md" />
                    <Skeleton className="h-3 w-24" />
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-1">
                {groupChannels.map((ch) => {
                  const active = ch.id === selectedChannelId;
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => {
                        setSelectedChannelId(ch.id);
                        setMobileShowThread(true);
                      }}
                      className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left transition-colors ${
                        active
                          ? "bg-brand/12 text-brand font-medium"
                          : "text-ink hover:bg-surface"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                            active ? "bg-brand text-white" : "bg-surface text-muted border border-line"
                          }`}
                        >
                          <Hash className="w-3.5 h-3.5" />
                        </span>
                        <div className="min-w-0">
                          <div className="text-sm truncate">{channelLabel(ch)}</div>
                          <div className="text-[11px] text-muted truncate">
                            {ch.lastMessage
                              ? `${ch.lastMessage.sender?.name || "Someone"}: ${
                                  ch.lastMessage.body || ch.lastMessage.attachmentName || "Shared a task"
                                }`
                              : "Everyone in the workspace"}
                          </div>
                        </div>
                      </div>
                      {ch.unreadCount > 0 && (
                        <span className="px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-brand text-white shrink-0">
                          {ch.unreadCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Direct Messages */}
          <div>
            <p className="px-2 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted">
              Direct Messages
            </p>
            <div className="space-y-1">
              {filteredDmChannels.map((ch) => {
                const active = ch.id === selectedChannelId;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => {
                      setSelectedChannelId(ch.id);
                      setMobileShowThread(true);
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left transition-colors ${
                      active
                        ? "bg-brand/12 text-brand font-medium"
                        : "text-ink hover:bg-surface"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <UserAvatar person={ch.peer} size="sm" />
                      <div className="min-w-0">
                        <div className="text-sm truncate">{ch.name}</div>
                        <div className="text-[11px] text-muted truncate">
                          {ch.lastMessage
                            ? ch.lastMessage.body || ch.lastMessage.attachmentName || "Shared a task"
                            : ch.peer?.email || "Direct message"}
                        </div>
                      </div>
                    </div>
                    {ch.unreadCount > 0 && (
                      <span className="px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-brand text-white shrink-0">
                        {ch.unreadCount}
                      </span>
                    )}
                  </button>
                );
              })}

              {filteredNewMembers.map((member) => (
                <button
                  key={member.id}
                  type="button"
                  onClick={() => openOrCreateDm(member.id)}
                  className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left text-ink hover:bg-surface transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <UserAvatar person={member} size="sm" />
                    <div className="min-w-0">
                      <div className="text-sm truncate">{member.name || member.email}</div>
                      <div className="text-[11px] text-muted truncate">
                        Start direct message
                      </div>
                    </div>
                  </div>
                </button>
              ))}

              {filteredDmChannels.length === 0 && filteredNewMembers.length === 0 && !loadingChannels && (
                <div className="px-2 py-3 text-xs text-muted">
                  Invite teammates in{" "}
                  <Link href="/dashboard/teams" className="text-brand hover:underline">
                    Teams
                  </Link>{" "}
                  to message them privately.
                </div>
              )}
            </div>
          </div>
        </div>
      </aside>

      {/* Right Pane: Active Conversation */}
      <section
        className={`${
          mobileShowThread ? "flex" : "hidden md:flex"
        } flex-1 flex-col min-w-0 min-h-0 bg-card`}
      >
        {activeChannel ? (
          <>
            {/* Thread Header */}
            <header className="h-14 shrink-0 px-4 sm:px-6 border-b border-line flex items-center justify-between gap-3 bg-card">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setMobileShowThread(false)}
                  className="md:hidden p-1.5 -ml-1.5 rounded-lg text-muted hover:text-ink hover:bg-surface"
                  aria-label="Back to channels"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                {activeChannel.type === "group" ? (
                  <span className="w-8 h-8 rounded-lg bg-brand/12 text-brand flex items-center justify-center shrink-0">
                    <Hash className="w-4 h-4" />
                  </span>
                ) : (
                  <UserAvatar person={activeChannel.peer} size="md" />
                )}
                <div className="min-w-0">
                  <h2 className="text-sm font-semibold text-ink truncate">
                    {activeChannel.type === "group"
                      ? channelLabel(activeChannel)
                      : activeChannel.name}
                  </h2>
                  <p className="text-[11px] text-muted truncate">
                    {activeChannel.type === "group"
                      ? `All ${members.length} workspace members`
                      : activeChannel.peer?.email || "Private direct message"}
                  </p>
                </div>
              </div>
            </header>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
              {loadingMessages ? (
                <div className="space-y-5 pt-2">
                  {[70, 55, 62, 48].map((w, i) => (
                    <div key={i} className="flex items-start gap-3">
                      <Skeleton className="h-8 w-8 shrink-0 rounded-full" />
                      <div className="min-w-0 flex-1 space-y-2">
                        <Skeleton className="h-3 w-28" />
                        <Skeleton className="h-3.5" style={{ width: `${w}%` }} />
                        {i === 1 && <Skeleton className="h-3.5 w-1/2" />}
                      </div>
                    </div>
                  ))}
                </div>
              ) : messages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-12">
                  <div className="w-12 h-12 rounded-2xl bg-brand/10 text-brand flex items-center justify-center mb-3">
                    {activeChannel.type === "group" ? (
                      <Hash className="w-6 h-6" />
                    ) : (
                      <MessageSquare className="w-6 h-6" />
                    )}
                  </div>
                  <p className="text-sm font-medium text-ink">
                    {activeChannel.type === "group"
                      ? `Welcome to ${channelLabel(activeChannel)}`
                      : `Start a private conversation with ${activeChannel.name}`}
                  </p>
                  <p className="text-xs text-muted mt-1 max-w-sm">
                    Send messages, share files, or link tasks from your workspace boards in real time.
                  </p>
                </div>
              ) : (
                messages.map((msg, idx) => {
                  const prev = messages[idx - 1];
                  const showDateDivider =
                    !prev ||
                    new Date(prev.createdAt).toDateString() !==
                      new Date(msg.createdAt).toDateString();
                  const isMine = msg.senderId === user?.id;
                  const isImage = msg.attachmentMime?.startsWith("image/");

                  return (
                    <React.Fragment key={msg.id}>
                      {showDateDivider && (
                        <div className="flex items-center gap-3 my-2">
                          <div className="flex-1 h-px bg-line" />
                          <span className="text-[11px] font-medium text-muted">
                            {formatDateDivider(msg.createdAt)}
                          </span>
                          <div className="flex-1 h-px bg-line" />
                        </div>
                      )}
                      <div
                        className={`flex items-start gap-3 ${
                          isMine ? "flex-row-reverse" : ""
                        }`}
                      >
                        <UserAvatar person={msg.sender} size="md" />
                        <div
                          className={`flex flex-col max-w-[78%] sm:max-w-[68%] ${
                            isMine ? "items-end" : "items-start"
                          }`}
                        >
                          <div className="flex items-baseline gap-2 mb-1">
                            <span className="text-xs font-medium text-ink">
                              {isMine ? "You" : msg.sender?.name || msg.sender?.email}
                            </span>
                            <span className="text-[10px] text-muted">
                              {formatTime(msg.createdAt)}
                            </span>
                          </div>
                          <div
                            className={`rounded-2xl px-3.5 py-2.5 text-sm space-y-2 ${
                              isMine
                                ? "bg-brand text-white rounded-tr-sm"
                                : "bg-surface text-ink border border-line rounded-tl-sm"
                            }`}
                          >
                            {msg.body && (
                              <p className="whitespace-pre-wrap break-words leading-relaxed">
                                {msg.body}
                              </p>
                            )}

                            {msg.taskId && msg.taskTitle && (
                              <Link
                                href={`/dashboard/tasks`}
                                className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                                  isMine
                                    ? "bg-white/15 hover:bg-white/25 text-white"
                                    : "bg-card hover:bg-card/80 text-ink border border-line"
                                }`}
                              >
                                <CheckSquare className="w-3.5 h-3.5 shrink-0" />
                                <span className="truncate">{msg.taskTitle}</span>
                              </Link>
                            )}

                            {msg.attachmentKey && (
                              <div className="space-y-1.5">
                                {isImage && (
                                  <a
                                    href={`/api/chat/attachments/${msg.id}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="block overflow-hidden rounded-lg border border-black/10"
                                  >
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img
                                      src={`/api/chat/attachments/${msg.id}`}
                                      alt={msg.attachmentName || "Attachment"}
                                      className="max-h-56 w-auto object-contain bg-black/5"
                                    />
                                  </a>
                                )}
                                <a
                                  href={`/api/chat/attachments/${msg.id}?download=1`}
                                  className={`flex items-center justify-between gap-3 px-2.5 py-1.5 rounded-lg text-xs transition-colors ${
                                    isMine
                                      ? "bg-white/15 hover:bg-white/25 text-white"
                                      : "bg-card hover:bg-card/80 text-ink border border-line"
                                  }`}
                                >
                                  <div className="flex items-center gap-2 min-w-0">
                                    <FileText className="w-3.5 h-3.5 shrink-0" />
                                    <span className="truncate">{msg.attachmentName}</span>
                                    {msg.attachmentSize ? (
                                      <span className="opacity-75 shrink-0">
                                        ({formatBytes(msg.attachmentSize)})
                                      </span>
                                    ) : null}
                                  </div>
                                  <Download className="w-3.5 h-3.5 shrink-0" />
                                </a>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </React.Fragment>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Composer */}
            <form
              onSubmit={handleSend}
              className="shrink-0 border-t border-line p-3 sm:p-4 bg-card space-y-2"
            >
              {errorMsg && (
                <div className="text-xs text-red-500 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-1.5 flex items-center justify-between">
                  <span>{errorMsg}</span>
                  <button type="button" onClick={() => setErrorMsg("")}>
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {(attachment || linkedTask) && (
                <div className="flex flex-wrap gap-2">
                  {attachment && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs bg-surface border border-line text-ink">
                      <Paperclip className="w-3 h-3 text-muted" />
                      <span className="truncate max-w-[180px]">{attachment.name}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setAttachment(null);
                          if (fileInputRef.current) fileInputRef.current.value = "";
                        }}
                        className="text-muted hover:text-ink"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  )}
                  {linkedTask && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs bg-brand/10 border border-brand/20 text-brand">
                      <CheckSquare className="w-3 h-3" />
                      <span className="truncate max-w-[200px]">{linkedTask.title}</span>
                      <button
                        type="button"
                        onClick={() => setLinkedTask(null)}
                        className="hover:opacity-75"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  )}
                </div>
              )}

              <div className="relative flex items-end gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) setAttachment(f);
                  }}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="p-2.5 rounded-xl border border-line bg-surface hover:bg-surface/80 text-muted hover:text-ink transition-colors shrink-0"
                  title="Attach file"
                >
                  <Paperclip className="w-4 h-4" />
                </button>

                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowTaskPicker((v) => !v)}
                    className={`p-2.5 rounded-xl border border-line transition-colors shrink-0 ${
                      showTaskPicker
                        ? "bg-brand/10 text-brand border-brand/30"
                        : "bg-surface hover:bg-surface/80 text-muted hover:text-ink"
                    }`}
                    title="Link a task"
                  >
                    <Link2 className="w-4 h-4" />
                  </button>

                  {showTaskPicker && (
                    <div className="absolute bottom-12 left-0 z-30 w-72 rounded-xl border border-line bg-card shadow-xl p-2 space-y-2">
                      <input
                        type="text"
                        value={taskSearch}
                        onChange={(e) => setTaskSearch(e.target.value)}
                        placeholder="Search workspace tasks..."
                        className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-line bg-surface text-ink placeholder:text-muted focus:outline-none"
                        autoFocus
                      />
                      <div className="max-h-48 overflow-y-auto space-y-1">
                        {filteredTasks.length === 0 ? (
                          <div className="text-xs text-muted px-2 py-3 text-center">
                            No matching tasks
                          </div>
                        ) : (
                          filteredTasks.map((t) => (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => {
                                setLinkedTask(t);
                                setShowTaskPicker(false);
                                setTaskSearch("");
                              }}
                              className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-surface transition-colors"
                            >
                              <div className="text-xs font-medium text-ink truncate">
                                {t.title}
                              </div>
                              <div className="text-[10px] text-muted truncate">
                                {t.boardName}
                              </div>
                            </button>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <textarea
                  rows={1}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      handleSend();
                    }
                  }}
                  placeholder={`Message ${channelLabel(activeChannel)}...`}
                  className="flex-1 resize-none rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-brand/30 max-h-32"
                />

                <button
                  type="submit"
                  disabled={sending || (!draft.trim() && !attachment && !linkedTask)}
                  className="p-2.5 rounded-xl bg-brand text-white hover:opacity-90 disabled:opacity-40 transition-opacity shrink-0"
                  title="Send message"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
            </form>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-sm text-muted">
            Select a channel or teammate to start chatting
          </div>
        )}
      </section>
    </div>
  );
}
