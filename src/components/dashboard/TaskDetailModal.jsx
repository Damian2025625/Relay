"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X, Check, Plus, Trash2, Calendar, ListChecks, Tag, Pencil, ChevronDown,
  MessageSquare, Paperclip, Upload, Link2, Copy, FolderInput, Flag, Clock,
  History, FlagTriangleRight, CircleDot, Download, Ban, Eye, EyeOff,
  ClipboardCheck, CheckCircle2, XCircle, FileText, AlignLeft, AlertTriangle,
  Repeat, ExternalLink, Loader2, Timer, Sparkles, Zap,
} from "lucide-react";
import DatePicker from "./DatePicker";
import FigmaIcon from "./FigmaIcon";
import { CustomDropdown } from "./NewTaskModal";
import TimeTracker, { formatMinutes } from "./TimeTracker";
import TaskCustomFields from "./TaskCustomFields";

function isTaskOverdue(dueDate) {
  if (!dueDate) return false;
  const t = new Date();
  const y = t.getFullYear();
  const m = String(t.getMonth() + 1).padStart(2, "0");
  const d = String(t.getDate()).padStart(2, "0");
  return String(dueDate).slice(0, 10) < `${y}-${m}-${d}`;
}
import Markdown from "./Markdown";
import FilePreviewModal from "./FilePreviewModal";
import { PRIORITIES, getPriority } from "@/lib/priority";
import { REPEAT_OPTIONS, repeatLabel } from "@/lib/repeat-options";

const REACTION_EMOJIS = ["👍", "👎", "❤️", "🎉", "🔥", "👀", "🚀", "😂", "😮", "😢", "🙏", "👏", "✅", "❌", "💡", "⭐"];

function toInputDate(iso) {
  if (!iso) return "";
  if (typeof iso === "string" && iso.length >= 10 && iso.includes("-")) {
    return iso.slice(0, 10);
  }
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function formatBadgeDate(iso) {
  if (!iso) return "";
  const s = String(iso).slice(0, 10);
  const parts = s.split("-").map(Number);
  if (parts.length === 3 && parts[0] && parts[1] && parts[2]) {
    return new Date(parts[0], parts[1] - 1, parts[2]).toLocaleDateString("en-US", { month: "short", day: "numeric" });
  }
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function formatBytes(n) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

function timeAgo(iso) {
  const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

function MentionText({ body, members }) {
  if (!body) return null;
  const names = members
    .map((m) => m.name || m.email)
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);
  if (names.length === 0) return body;
  const escaped = names.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const re = new RegExp(`@(${escaped.join("|")})`, "g");
  const parts = [];
  let last = 0;
  let match;
  while ((match = re.exec(body)) !== null) {
    if (match.index > last) parts.push(body.slice(last, match.index));
    parts.push(
      <span key={match.index} className="rounded bg-brand/10 px-1 py-0.5 font-medium text-brand">
        @{match[1]}
      </span>
    );
    last = match.index + match[0].length;
  }
  if (last < body.length) parts.push(body.slice(last));
  return parts;
}

function AssigneeMenu({ members, value, onSelect, onClose }) {
  const ref = useRef(null);

  useEffect(() => {
    function onDown(e) {
      if (ref.current && !ref.current.contains(e.target)) onClose();
    }
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [onClose]);

  function getInitial(m) {
    return m.name?.charAt(0)?.toUpperCase() || m.email?.charAt(0)?.toUpperCase() || "?";
  }

  return (
    <div
      ref={ref}
      className="absolute left-0 top-full z-40 mt-1.5 max-h-[240px] w-[280px] max-w-[calc(100vw-3rem)] overflow-y-auto rounded-lg border border-line bg-card py-1 shadow-lg"
    >
      <button
        onClick={() => onSelect("")}
        className="flex w-full items-center justify-between px-3 py-2 text-left text-[13px] text-muted transition-colors hover:bg-surface"
      >
        <span>Unassigned</span>
        {!value && <Check size={14} className="text-brand" />}
      </button>
      <div className="my-1 border-t border-line" />
      {members.map((m) => (
        <button
          key={m.id}
          onClick={() => onSelect(m.id)}
          className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-[13px] text-ink transition-colors hover:bg-surface"
        >
          <span className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-brand text-[10px] font-bold text-white">
              {getInitial(m)}
            </span>
            <span className="truncate">{m.name || m.email}</span>
          </span>
          {m.id === value && <Check size={14} className="flex-shrink-0 text-brand" />}
        </button>
      ))}
    </div>
  );
}

function PriorityPicker({ value, onChange, compact }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const p = getPriority(value);

  useEffect(() => {
    function onDown(e) {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium transition-colors ${p.color
            ? "border-transparent"
            : "border-line bg-card text-muted hover:text-ink"
          }`}
        style={p.color ? { backgroundColor: `${p.color}15`, color: p.color } : undefined}
      >
        <Flag size={11} />
        {p.label}
        <ChevronDown size={10} />
      </button>
      {open && (
        <div className="absolute left-0 top-full z-40 mt-1.5 w-36 overflow-hidden rounded-lg border border-line bg-card py-1 shadow-lg">
          {PRIORITIES.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => { onChange(opt.id); setOpen(false); }}
              className="flex w-full items-center justify-between px-3 py-1.5 text-left text-[12px] text-ink transition-colors hover:bg-surface"
            >
              <span className="flex items-center gap-1.5">
                {opt.color ? (
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: opt.color }} />
                ) : (
                  <span className="h-2 w-2 rounded-full border border-line" />
                )}
                {opt.label}
              </span>
              {opt.id === value && <Check size={12} className="text-brand" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function SectionHeader({ icon: Icon, title, extra }) {
  return (
    <div className="flex items-center justify-between">
      <p className="flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-wide text-muted">
        <Icon size={13} />
        {title}
      </p>
      {extra}
    </div>
  );
}

export default function TaskDetailModal({
  open, task, column, onClose, onChanged, onTaskUpdate, canEdit,
  boardLabels = [], members = [], boardId, boards = [], sprints = [], onDeleted, onDuplicated, onMovedBoard, onToast,
}) {
  const [myId, setMyId] = useState(null);
  const myIdFetchedRef = useRef(false);
  const [reactionPicker, setReactionPicker] = useState(null);
  const [subtasks, setSubtasks] = useState([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [labelIds, setLabelIds] = useState([]);
  const [detail, setDetail] = useState(null);
  const inputRef = useRef(null);
  const fileInputRef = useRef(null);
  const [dragOver, setDragOver] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [uploading, setUploading] = useState(false);
  const [commentBody, setCommentBody] = useState("");
  const [postingComment, setPostingComment] = useState(false);
  const [activeTab, setActiveTab] = useState("details");
  const [mentionQuery, setMentionQuery] = useState(null); // null = closed, string = active @query
  const [mentionStart, setMentionStart] = useState(-1);
  const [mentionIndex, setMentionIndex] = useState(0);
  const commentTextareaRef = useRef(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [moveOpen, setMoveOpen] = useState(false);
  const [moveBoardId, setMoveBoardId] = useState("");
  const [moveColumnId, setMoveColumnId] = useState("");
  const [moveBoards, setMoveBoards] = useState([]);
  const [moving, setMoving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [timeEntries, setTimeEntries] = useState([]);
  const [runningEntry, setRunningEntry] = useState(null);
  const [totalTracked, setTotalTracked] = useState(0);
  const menuRef = useRef(null);
  const moveRef = useRef(null);

  /* Time tracking */
  const loadTimeEntries = useCallback(async () => {
    if (!task?.id) return;
    try {
      const res = await fetch(`/api/tasks/${task.id}/time`);
      if (res.ok) {
        const data = await res.json();
        setTimeEntries(data.entries || []);
        setRunningEntry(data.running || null);
        setTotalTracked(data.totalMinutes || 0);
      }
    } catch {}
  }, [task]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await Promise.resolve(); // yield so setState is not synchronous within the effect
      if (cancelled) return;
      loadTimeEntries();
    })();
    return () => { cancelled = true; };
  }, [loadTimeEntries]);

  // Edit mode
  const [editing, setEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState("");
  const [draftDescription, setDraftDescription] = useState("");
  const [draftDue, setDraftDue] = useState("");
  const [draftStart, setDraftStart] = useState("");
  const [draftPriority, setDraftPriority] = useState("none");
  const [draftEstimate, setDraftEstimate] = useState("");
  const [draftRepeat, setDraftRepeat] = useState("none");
  const [draftAssignee, setDraftAssignee] = useState("");
  const [assigneeOpen, setAssigneeOpen] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);

  // Dependencies
  const [blockedBy, setBlockedBy] = useState([]);
  const [depSearch, setDepSearch] = useState("");
  const [depResults, setDepResults] = useState([]);
  const [depOpen, setDepOpen] = useState(false);
  const [depBusy, setDepBusy] = useState(false);

  // Followers
  const [isFollowing, setIsFollowing] = useState(false);
  const [followerCount, setFollowerCount] = useState(0);
  const [followBusy, setFollowBusy] = useState(false);

  // Approvals
  const [approvalBusy, setApprovalBusy] = useState(false);
  const [approverOpen, setApproverOpen] = useState(false);
  const [approverPick, setApproverPick] = useState("");
  const approverRef = useRef(null);

  // Attachment preview
  const [previewAttachment, setPreviewAttachment] = useState(null);

  // Figma design link
  const [figmaInput, setFigmaInput] = useState("");
  const [figmaBusy, setFigmaBusy] = useState(false);
  const [figmaEmbed, setFigmaEmbed] = useState(false);

  // AI Task Architect
  const [aiLoading, setAiLoading] = useState(false);
  const [aiMessage, setAiMessage] = useState("");

  async function handleAIBreakdown() {
    if (!task?.id || aiLoading) return;
    setAiLoading(true);
    setAiMessage("");
    try {
      const res = await fetch("/api/ai/task-breakdown", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ taskId: task.id, apply: true }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to breakdown task with AI.");
      }
      if (data.task?.description) {
        setDraftDescription(data.task.description);
        onTaskUpdate?.(task.id, { description: data.task.description });
      }
      if (data.createdSubtasks && data.createdSubtasks.length > 0) {
        setSubtasks((prev) => [...prev, ...data.createdSubtasks]);
        onTaskUpdate?.(task.id, { subtasks: [...subtasks, ...data.createdSubtasks] });
      }
      if (data.task?.priority && data.task.priority !== "none") {
        setDraftPriority(data.task.priority);
      }
      if (data.task?.estimate) {
        setDraftEstimate(data.task.estimate);
      }
      onChanged?.();
      setAiMessage(`Generated specs and ${data.createdSubtasks?.length || 0} subtasks!`);
      setTimeout(() => setAiMessage(""), 5000);
    } catch (err) {
      console.error("AI breakdown error:", err);
      setAiMessage(err.message || "Failed to breakdown task.");
    } finally {
      setAiLoading(false);
    }
  }

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    (async () => {
      await Promise.resolve(); // yield so setState is not synchronous within the effect
      if (cancelled) return;
      if (!myIdFetchedRef.current) {
        myIdFetchedRef.current = true;
        fetch("/api/auth/me")
          .then((r) => (r.ok ? r.json() : null))
          .then((d) => setMyId(d?.user?.id || null))
          .catch(() => { });
      }
      if (task) {
        setSubtasks(task.subtasks || []);
        setLabelIds((task.labels || []).map((l) => l.id));
        setBlockedBy(task.blockedBy || []);
        setDepSearch("");
        setDepResults([]);
        setDepOpen(false);
        setDepBusy(false);
        setIsFollowing(task.isFollowing || false);
        setFollowerCount(task.followerCount || 0);
        setFollowBusy(false);
        setInput("");
        setBusy(false);
        setEditing(false);
        setDetail(null);
        setDraftTitle(task.title);
        setDraftDescription(task.description || "");
        setDraftDue(toInputDate(task.dueDate));
        setDraftStart(toInputDate(task.startDate));
        setDraftPriority(task.priority || "none");
        setDraftEstimate(task.estimate ?? "");
        setDraftRepeat(task.repeat || "none");
        setDraftAssignee(task.assigneeId || "");
        setAssigneeOpen(false);
        setSavingEdit(false);
        setMenuOpen(false);
        setMoveOpen(false);
        setCopied(false);
        setCommentBody("");
        setActiveTab("details");
        setReactionPicker(null);
        setMentionQuery(null);
        setMentionStart(-1);
        setMentionIndex(0);
        setApprovalBusy(false);
        setApproverOpen(false);
        setApproverPick("");
        setPreviewAttachment(null);
        setFigmaInput("");
        setFigmaBusy(false);
        setFigmaEmbed(false);
        // Fetch full detail (comments, activity, attachments)
        fetch(`/api/tasks/${task.id}`)
          .then((r) => (r.ok ? r.json() : null))
          .then((data) => {
            if (data?.task) setDetail(data.task);
          })
          .catch(() => { });
      }
    })();
    return () => { cancelled = true; };
  }, [open, task?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Context-aware task shortcut listener (E, D, A, T, P, L, S)
  useEffect(() => {
    if (!open) return;
    function handleTaskShortcut(e) {
      const { action } = e.detail || {};
      if (action === "title" || action === "description" || action === "priority" || action === "due") {
        setEditing(true);
      } else if (action === "assignee") {
        setAssigneeOpen((prev) => !prev);
      } else if (action === "subtasks") {
        setActiveTab("details");
        setTimeout(() => inputRef.current?.focus(), 50);
      }
    }
    window.addEventListener("relay:task-shortcut", handleTaskShortcut);
    return () => window.removeEventListener("relay:task-shortcut", handleTaskShortcut);
  }, [open]);

  useEffect(() => {
    if (!menuOpen && !moveOpen) return;
    function onDown(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false);
      if (moveRef.current && !moveRef.current.contains(e.target)) setMoveOpen(false);
    }
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [menuOpen, moveOpen]);

  useEffect(() => {
    if (!approverOpen) return;
    function onDown(e) {
      if (approverRef.current && !approverRef.current.contains(e.target)) setApproverOpen(false);
    }
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [approverOpen]);

  if (!task) return null;

  const doneCount = subtasks.filter((s) => s.done).length;
  const selectedAssignee = members.find((m) => m.id === draftAssignee);
  const comments = detail?.comments || [];
  const activity = detail?.activity || [];
  const attachments = detail?.attachments || [];
  const figmaUrl = detail?.figmaUrl ?? task.figmaUrl ?? null;
  const figmaTitle = detail?.figmaTitle ?? task.figmaTitle ?? null;
  const figmaImage = detail?.figmaImage ?? task.figmaImage ?? null;
  let figmaEmbedSrc = null;
  try {
    const parts = new URL(figmaUrl).pathname.split("/").filter(Boolean);
    if (parts.length >= 2) figmaEmbedSrc = `https://embed.figma.com/${parts[0]}/${parts[1]}?embed-host=relay`;
  } catch { }
  const prio = getPriority(task.priority);

  const mentionOpen = mentionQuery !== null;
  const mentionResults = mentionOpen
    ? members
      .filter((m) => {
        const q = mentionQuery.toLowerCase();
        if (!q) return true;
        return (
          (m.name || "").toLowerCase().includes(q) ||
          (m.email || "").toLowerCase().includes(q)
        );
      })
      .slice(0, 6)
    : [];

  function detectMention(text, caretPos) {
    const before = text.slice(0, caretPos);
    const atMatch = before.match(/(?:^|\s)@([\w.-]*)$/);
    if (!atMatch) return null;
    const atIndex = before.lastIndexOf("@");
    return { query: atMatch[1], start: atIndex };
  }

  function handleCommentChange(e) {
    const val = e.target.value;
    const pos = e.target.selectionStart;
    setCommentBody(val);
    const m = detectMention(val, pos);
    if (m) {
      setMentionQuery(m.query);
      setMentionStart(m.start);
      setMentionIndex(0);
    } else {
      setMentionQuery(null);
      setMentionStart(-1);
    }
  }

  function insertMention(member) {
    if (mentionStart < 0) return;
    const label = member.name || member.email;
    const before = commentBody.slice(0, mentionStart);
    const after = commentBody.slice(mentionStart + 1 + mentionQuery.length);
    const next = `${before}@${label} ${after}`;
    setCommentBody(next);
    setMentionQuery(null);
    setMentionStart(-1);
    requestAnimationFrame(() => {
      const el = commentTextareaRef.current;
      if (el) {
        const caret = (before + "@" + label + " ").length;
        el.focus();
        el.setSelectionRange(caret, caret);
      }
    });
  }

  function handleCommentKeyDown(e) {
    if (mentionOpen && mentionResults.length > 0) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setMentionIndex((i) => (i + 1) % mentionResults.length);
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setMentionIndex((i) => (i - 1 + mentionResults.length) % mentionResults.length);
        return;
      }
      if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault();
        insertMention(mentionResults[mentionIndex]);
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        setMentionQuery(null);
        setMentionStart(-1);
        return;
      }
    }
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) addComment();
  }

  function shareLink() {
    if (!task || !boardId) return;
    const url = `${window.location.origin}/dashboard?b=${boardId}&task=${task.id}`;
    navigator.clipboard?.writeText(url).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }).catch(() => { });
  }

  // ---- Dependencies ----
  async function searchDeps(q) {
    setDepSearch(q);
    if (!q.trim() || !boardId) { setDepResults([]); return; }
    try {
      const res = await fetch(`/api/boards/${boardId}/tasks/search?q=${encodeURIComponent(q)}`);
      const text = await res.text();
      const data = text ? JSON.parse(text) : [];
      setDepResults((data || []).filter((t) => t.id !== task.id && !blockedBy.some((b) => b.id === t.id)).slice(0, 6));
    } catch {
      setDepResults([]);
    }
  }

  async function addDependency(depId) {
    if (depBusy) return;
    setDepBusy(true);
    try {
      const res = await fetch(`/api/tasks/${task.id}/dependencies`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dependsOnId: depId }),
      });
      const text = await res.text();
      const data = text ? JSON.parse(text) : {};
      if (res.ok) {
        const dep = depResults.find((r) => r.id === depId) || depResults[0];
        setBlockedBy((prev) => [...prev, dep]);
        setDepSearch("");
        setDepResults([]);
        setDepOpen(false);
        onChanged?.();
      }
    } catch { }
    setDepBusy(false);
  }

  async function removeDependency(depId) {
    if (depBusy) return;
    setDepBusy(true);
    try {
      const res = await fetch(`/api/tasks/${task.id}/dependencies?dependsOnId=${depId}`, { method: "DELETE" });
      if (res.ok) {
        setBlockedBy((prev) => prev.filter((d) => d.id !== depId));
        onChanged?.();
      }
    } catch { }
    setDepBusy(false);
  }

  async function toggleFollow() {
    if (followBusy) return;
    setFollowBusy(true);
    try {
      const res = await fetch(`/api/tasks/${task.id}/follow`, {
        method: isFollowing ? "DELETE" : "POST",
      });
      if (res.ok) {
        setIsFollowing(!isFollowing);
        setFollowerCount((c) => (isFollowing ? Math.max(0, c - 1) : c + 1));
      }
    } catch { }
    setFollowBusy(false);
  }

  const approvalStatus = detail?.approvalStatus || "none";
  const currentUserRole = members.find((m) => m.id === myId)?.role;
  const isApprovalAdmin = currentUserRole === "owner" || currentUserRole === "admin";
  const canDecideApproval =
    approvalStatus === "pending" &&
    myId &&
    (detail?.approvalApprover?.id === myId || isApprovalAdmin);
  const isApprovalRequester = myId && detail?.approvalRequestedById === myId;
  const canRequestApproval = canEdit && approvalStatus !== "pending";

  async function approvalAction(action, extra = {}) {
    if (approvalBusy || !detail) return;
    setApprovalBusy(true);
    try {
      const res = await fetch(`/api/tasks/${detail.id}/approval`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...extra }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        onToast?.({ message: data.error || "Something went wrong.", type: "error" });
        return;
      }
      setDetail((d) => (d && d.id === data.task?.id ? { ...d, ...data.task } : d));
      setApproverOpen(false);
      setApproverPick("");
      onChanged?.();
    } catch {
      onToast?.({ message: "Something went wrong.", type: "error" });
    }
    setApprovalBusy(false);
  }

  async function saveEdits() {
    if (!canEdit || savingEdit) return;
    const title = draftTitle.trim();
    if (!title) return;
    setSavingEdit(true);
    const assignee = members.find((m) => m.id === draftAssignee) || null;
    const payload = {
      title,
      description: draftDescription.trim() || null,
      dueDate: draftDue || null,
      startDate: draftStart || null,
      priority: draftPriority,
      estimate: draftEstimate === "" ? null : Number(draftEstimate),
      assigneeId: draftAssignee || null,
      repeat: draftRepeat && draftRepeat !== "none" ? draftRepeat : null,
    };
    onTaskUpdate?.(task.id, {
      ...payload,
      assignee,
    });
    try {
      const res = await fetch(`/api/tasks/${task.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const data = await res.json();
        setEditing(false);
        onToast?.("Changes saved");
        if (data.task) onTaskUpdate?.(task.id, data.task);
        onChanged?.();
      } else {
        onTaskUpdate?.(task.id, {
          title: task.title,
          description: task.description,
          dueDate: task.dueDate,
          startDate: task.startDate,
          priority: task.priority,
          estimate: task.estimate,
          assigneeId: task.assigneeId,
          repeat: task.repeat,
          assignee: task.assignee,
        });
        onToast?.({ message: "Failed to save changes.", type: "error" });
      }
    } catch {
      onTaskUpdate?.(task.id, {
        title: task.title,
        description: task.description,
        dueDate: task.dueDate,
        startDate: task.startDate,
        priority: task.priority,
        estimate: task.estimate,
        assigneeId: task.assigneeId,
        assignee: task.assignee,
      });
      onToast?.({ message: "Failed to save changes.", type: "error" });
    }
    setSavingEdit(false);
  }

  function cancelEdits() {
    setDraftTitle(task.title);
    setDraftDescription(task.description || "");
    setDraftDue(toInputDate(task.dueDate));
    setDraftStart(toInputDate(task.startDate));
    setDraftPriority(task.priority || "none");
    setDraftEstimate(task.estimate ?? "");
    setDraftRepeat(task.repeat || "none");
    setDraftAssignee(task.assigneeId || "");
    setEditing(false);
  }

  async function toggleLabel(label) {
    if (!canEdit) return;
    const prev = labelIds;
    const prevLabels = task.labels || [];
    const next = prev.includes(label.id)
      ? prev.filter((id) => id !== label.id)
      : [...prev, label.id];
    const nextLabels = boardLabels.filter((l) => next.includes(l.id));
    setLabelIds(next);
    onTaskUpdate?.(task.id, { labels: nextLabels });
    try {
      const res = await fetch(`/api/tasks/${task.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ labelIds: next }),
      });
      if (!res.ok) {
        setLabelIds(prev);
        onTaskUpdate?.(task.id, { labels: prevLabels });
        onToast?.({ message: "Failed to update label.", type: "error" });
      }
    } catch {
      setLabelIds(prev);
      onTaskUpdate?.(task.id, { labels: prevLabels });
      onToast?.({ message: "Failed to update label.", type: "error" });
    }
  }

  async function changeSprint(nextSprintId) {
    if (!canEdit || !task) return;
    const prevSprintId = task.sprintId || null;
    const prevSprint = task.sprint || null;
    const nextSprint = sprints.find((s) => s.id === nextSprintId) || null;
    onTaskUpdate?.(task.id, {
      sprintId: nextSprintId || null,
      sprint: nextSprint ? { id: nextSprint.id, name: nextSprint.name, status: nextSprint.status } : null,
    });
    try {
      const res = await fetch(`/api/tasks/${task.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sprintId: nextSprintId || null }),
      });
      if (!res.ok) {
        onTaskUpdate?.(task.id, { sprintId: prevSprintId, sprint: prevSprint });
        onToast?.({ message: "Failed to update sprint.", type: "error" });
      }
    } catch {
      onTaskUpdate?.(task.id, { sprintId: prevSprintId, sprint: prevSprint });
      onToast?.({ message: "Failed to update sprint.", type: "error" });
    }
  }

  async function toggleChecklistItem(itemText, nextChecked) {
    if (!canEdit || !task?.description) return;
    const prevDesc = task.description;
    const lines = prevDesc.split(/\r?\n/);
    let replaced = false;
    const nextLines = lines.map((line) => {
      if (replaced) return line;
      const m = line.match(/^(\s*(?:[-*+]|\d+\.)\s+)\[([ xX])\](\s+)(.*)$/);
      if (m && m[4].trim() === itemText.trim()) {
        replaced = true;
        return `${m[1]}[${nextChecked ? "x" : " "}]${m[3]}${m[4]}`;
      }
      return line;
    });
    if (!replaced) return;
    const nextDesc = nextLines.join("\n");

    setDraftDescription(nextDesc);
    onTaskUpdate?.(task.id, { description: nextDesc });

    try {
      const res = await fetch(`/api/tasks/${task.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: nextDesc }),
      });
      if (!res.ok) {
        setDraftDescription(prevDesc);
        onTaskUpdate?.(task.id, { description: prevDesc });
        onToast?.({ message: "Failed to update checklist.", type: "error" });
      }
    } catch {
      setDraftDescription(prevDesc);
      onTaskUpdate?.(task.id, { description: prevDesc });
      onToast?.({ message: "Failed to update checklist.", type: "error" });
    }
  }

  async function toggleSubtask(subtask) {
    if (!canEdit || busy) return;
    const prev = subtasks;
    const next = prev.map((s) => (s.id === subtask.id ? { ...s, done: !s.done } : s));
    setSubtasks(next);
    onTaskUpdate?.(task.id, { subtasks: next });
    try {
      const res = await fetch(`/api/tasks/${task.id}/subtasks/${subtask.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ done: !subtask.done }),
      });
      if (!res.ok) {
        setSubtasks(prev);
        onTaskUpdate?.(task.id, { subtasks: prev });
      }
    } catch {
      setSubtasks(prev);
      onTaskUpdate?.(task.id, { subtasks: prev });
    }
  }

  async function addSubtask() {
    const title = input.trim();
    if (!title || busy || !canEdit) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/tasks/${task.id}/subtasks`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title }),
      });
      const data = await res.json();
      if (res.ok) {
        const next = [...subtasks, data.subtask];
        setSubtasks(next);
        setInput("");
        onTaskUpdate?.(task.id, { subtasks: next });
        onToast?.("Subtask added");
        inputRef.current?.focus();
      }
    } catch { }
    setBusy(false);
  }

  async function deleteSubtask(subtask) {
    if (!canEdit || busy) return;
    const prev = subtasks;
    const next = prev.filter((s) => s.id !== subtask.id);
    setSubtasks(next);
    onTaskUpdate?.(task.id, { subtasks: next });
    try {
      const res = await fetch(`/api/tasks/${task.id}/subtasks/${subtask.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        setSubtasks(prev);
        onTaskUpdate?.(task.id, { subtasks: prev });
      }
    } catch {
      setSubtasks(prev);
      onTaskUpdate?.(task.id, { subtasks: prev });
    }
  }

  function groupReactions(list) {
    const map = new Map();
    for (const r of list || []) {
      const g = map.get(r.emoji) || { emoji: r.emoji, count: 0, mine: false, userIds: [] };
      g.count += 1;
      g.userIds.push(r.userId);
      if (myId && r.userId === myId) g.mine = true;
      map.set(r.emoji, g);
    }
    return [...map.values()];
  }

  async function toggleReaction(comment, emoji) {
    // Optimistic update
    setDetail((d) => {
      if (!d) return d;
      return {
        ...d,
        comments: (d.comments || []).map((c) => {
          if (c.id !== comment.id) return c;
          const has = (c.reactions || []).some((r) => r.emoji === emoji && r.userId === myId);
          const next = has
            ? (c.reactions || []).filter((r) => !(r.emoji === emoji && r.userId === myId))
            : [...(c.reactions || []), { id: `tmp-${emoji}`, emoji, userId: myId || "me" }];
          return { ...c, reactions: next };
        }),
      };
    });
    try {
      const res = await fetch(`/api/comments/${comment.id}/reactions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ emoji }),
      });
      if (res.ok) {
        const data = await res.json();
        setDetail((d) =>
          d
            ? {
              ...d,
              comments: (d.comments || []).map((c) =>
                c.id === comment.id ? { ...c, reactions: data.reactions } : c
              ),
            }
            : d
        );
      }
    } catch { }
  }

  async function addComment() {
    const body = commentBody.trim();
    if (!body || postingComment) return;
    setPostingComment(true);
    try {
      const res = await fetch(`/api/tasks/${task.id}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body }),
      });
      const data = await res.json();
      if (res.ok && data.comment) {
        setCommentBody("");
        setDetail((d) => (d ? { ...d, comments: [...(d.comments || []), data.comment] } : d));
        onChanged?.();
      }
    } catch { }
    setPostingComment(false);
  }

  async function deleteComment(commentId) {
    try {
      const res = await fetch(`/api/tasks/${task.id}/comments/${commentId}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setDetail((d) =>
          d ? { ...d, comments: (d.comments || []).filter((c) => c.id !== commentId) } : d
        );
      }
    } catch { }
  }

  function pickFigma(t) {
    return {
      figmaUrl: t.figmaUrl ?? null,
      figmaTitle: t.figmaTitle ?? null,
      figmaImage: t.figmaImage ?? null,
    };
  }

  async function saveFigmaLink(raw) {
    const url = (raw || "").trim();
    if (!canEdit || figmaBusy || !url) return;
    if (!/^https:\/\/[\w.-]+\.?figma\.com\/[\w-]+\/[0-9a-zA-Z]{22,128}(?:\/.*)?$/i.test(url)) {
      onToast?.({ message: "That doesn't look like a Figma link.", type: "error" });
      return;
    }
    setFigmaBusy(true);
    try {
      const res = await fetch(`/api/tasks/${task.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ figmaUrl: url }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.task) {
        setFigmaInput("");
        setFigmaEmbed(false);
        setDetail((d) => (d ? { ...d, ...pickFigma(data.task) } : d));
        onTaskUpdate?.(task.id, data.task);
        onChanged?.();
        onToast?.("Design linked");
      } else {
        onToast?.({ message: data?.error || "Couldn't link that design.", type: "error" });
      }
    } catch {
      onToast?.({ message: "Something went wrong.", type: "error" });
    }
    setFigmaBusy(false);
  }

  async function removeFigmaLink() {
    if (!canEdit || figmaBusy) return;
    setFigmaBusy(true);
    try {
      const res = await fetch(`/api/tasks/${task.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ figmaUrl: null }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.task) {
        setFigmaEmbed(false);
        setDetail((d) => (d ? { ...d, ...pickFigma(data.task) } : d));
        onTaskUpdate?.(task.id, data.task);
        onChanged?.();
        onToast?.("Design removed");
      } else {
        onToast?.({ message: data?.error || "Couldn't remove the design.", type: "error" });
      }
    } catch {
      onToast?.({ message: "Something went wrong.", type: "error" });
    }
    setFigmaBusy(false);
  }

  async function uploadFiles(fileList) {
    const files = Array.from(fileList || []);
    if (files.length === 0 || uploading) return;
    setUploading(true);
    setUploadError("");
    try {
      // The API accepts one file per request, so send them in sequence and
      // append each result as it arrives.
      for (const file of files) {
        const fd = new FormData();
        fd.append("file", file);
        const res = await fetch(`/api/tasks/${task.id}/attachments`, {
          method: "POST",
          body: fd,
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.attachment) {
          setDetail((d) =>
            d ? { ...d, attachments: [...(d.attachments || []), data.attachment] } : d
          );
          onChanged?.();
        } else {
          setUploadError(data.error || `Couldn't upload ${file.name}.`);
        }
      }
    } catch {
      setUploadError("Upload failed — check your connection and try again.");
    }
    setUploading(false);
  }

  async function uploadAttachment(e) {
    // Snapshot into a plain array BEFORE clearing the input: `files` is a live
    // view bound to the input, and resetting value empties it.
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    await uploadFiles(files);
  }

  async function deleteAttachment(attachmentId) {
    try {
      const res = await fetch(`/api/tasks/${task.id}/attachments/${attachmentId}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setDetail((d) =>
          d
            ? { ...d, attachments: (d.attachments || []).filter((a) => a.id !== attachmentId) }
            : d
        );
      }
    } catch { }
  }

  async function deleteTask() {
    if (!window.confirm("Delete this task? This cannot be undone.")) return;
    try {
      const res = await fetch(`/api/tasks/${task.id}`, { method: "DELETE" });
      if (res.ok) {
        onDeleted?.(task.id);
        onClose();
      }
    } catch { }
  }

  async function duplicateTask() {
    try {
      const res = await fetch(`/api/tasks/${task.id}/duplicate`, { method: "POST" });
      const data = await res.json();
      if (res.ok) {
        onDuplicated?.(data.task);
        onClose();
      }
    } catch { }
  }

  async function openMove() {
    setMenuOpen(false);
    setMoveOpen(true);
    if (moveBoards.length === 0) {
      try {
        const res = await fetch("/api/auth/me");
        const data = await res.json();
        const all = (data.workspaces || []).flatMap((w) => w.boards || []);
        setMoveBoards(all.filter((b) => b.id !== boardId));
      } catch { }
    }
  }

  async function moveToBoard() {
    if (!moveBoardId || !moveColumnId || moving) return;
    setMoving(true);
    try {
      const res = await fetch(`/api/tasks/${task.id}/move`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ boardId: moveBoardId, columnId: moveColumnId }),
      });
      const data = await res.json();
      if (res.ok) {
        setMoveOpen(false);
        onMovedBoard?.(data.task, moveBoardId);
        onClose();
      }
    } catch { }
    setMoving(false);
  }

  async function loadMoveBoardColumns(boardIdToLoad) {
    setMoveBoardId(boardIdToLoad);
    setMoveColumnId("");
    if (!boardIdToLoad) return;
    try {
      const res = await fetch(`/api/boards/${boardIdToLoad}`);
      const data = await res.json();
      const cols = data.board?.columns || [];
      if (cols[0]) setMoveColumnId(cols[0].id);
      setMoveBoards((prev) => {
        const exists = prev.some((b) => b.id === boardIdToLoad);
        if (exists) {
          return prev.map((b) => (b.id === boardIdToLoad ? { ...b, columns: cols } : b));
        }
        return prev;
      });
      // stash columns on the board object
      setMoveBoards((prev) =>
        prev.map((b) => (b.id === boardIdToLoad ? { ...b, columns: cols } : b))
      );
    } catch { }
  }

  const moveBoard = moveBoards.find((b) => b.id === moveBoardId);
  const moveColumns = moveBoard?.columns || [];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-0 sm:p-6"
          onClick={onClose}
        >
          <motion.div
            id="task-detail-modal"
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="relative flex h-[100dvh] w-full flex-col rounded-none border-line bg-card sm:my-auto sm:h-auto sm:max-h-[calc(100dvh-3rem)] sm:max-w-[540px] sm:rounded-2xl sm:border sm:shadow-[0_24px_48px_-12px_rgba(0,0,0,0.18)] lg:max-w-[720px]"
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.key === "Escape" && onClose()}
          role="dialog"
          aria-modal="true"
          >
            {/* Header */}
            <div className="relative z-20 flex-shrink-0 border-b border-line bg-gradient-to-b from-[#F8FAFF] to-white dark:from-[#080808] dark:to-black px-6 pt-[max(1.5rem,calc(env(safe-area-inset-top)+0.75rem))] pb-5 sm:rounded-t-2xl sm:pt-6">
              <div className="absolute right-4 top-[max(1rem,calc(env(safe-area-inset-top)+0.5rem))] sm:top-4 flex items-center gap-1">
                <button
                  onClick={toggleFollow}
                  disabled={followBusy}
                  title={isFollowing ? "Unfollow this task" : "Follow this task"}
                  className={`flex h-7 items-center gap-1.5 rounded-md px-2 text-[11px] font-medium transition-colors disabled:opacity-50 ${isFollowing
                      ? "bg-brand/10 text-brand hover:bg-brand/15"
                      : "text-muted hover:bg-surface hover:text-ink"
                    }`}
                >
                  {isFollowing ? <Eye size={13} /> : <EyeOff size={13} />}
                  {isFollowing ? "Following" : "Follow"}
                  {followerCount > 0 && (
                    <span className={`rounded-full px-1.5 py-0.5 text-[10px] ${isFollowing ? "bg-brand/15" : "bg-surface"}`}>
                      {followerCount}
                    </span>
                  )}
                </button>
                <div className="relative" ref={menuRef}>
                  <button
                    onClick={() => setMenuOpen(!menuOpen)}
                    title="Task actions"
                    className="flex h-7 w-7 items-center justify-center rounded-md text-muted transition-colors hover:bg-surface hover:text-ink"
                  >
                    <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                      <circle cx="3" cy="8" r="1.5" />
                      <circle cx="8" cy="8" r="1.5" />
                      <circle cx="13" cy="8" r="1.5" />
                    </svg>
                  </button>
                  {menuOpen && (
                    <div className="absolute right-0 top-full z-50 mt-1 w-52 overflow-hidden rounded-lg border border-line bg-card py-1 shadow-lg">
                      <button
                        onClick={shareLink}
                        className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] text-ink transition-colors hover:bg-surface"
                      >
                        <Link2 size={13} />
                        {copied ? "Link copied!" : "Copy link"}
                      </button>
                      <button
                        onClick={duplicateTask}
                        className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] text-ink transition-colors hover:bg-surface"
                      >
                        <Copy size={13} />
                        Duplicate task
                      </button>
                      <button
                        onClick={openMove}
                        className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] text-ink transition-colors hover:bg-surface"
                      >
                        <FolderInput size={13} />
                        Move to project...
                      </button>
                      {canEdit && (
                        <>
                          <div className="my-1 border-t border-line" />
                          <button
                            onClick={deleteTask}
                            className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] text-red-600 transition-colors hover:bg-red-50"
                          >
                            <Trash2 size={13} />
                            Delete task
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>
                {canEdit && !editing && (
                  <button
                    onClick={() => setEditing(true)}
                    title="Edit task"
                    className="flex h-7 w-7 items-center justify-center rounded-md text-muted transition-colors hover:bg-surface hover:text-ink"
                  >
                    <Pencil size={14} />
                  </button>
                )}
                <button
                  onClick={onClose}
                  aria-label="Close task"
                  className="flex h-7 w-7 items-center justify-center rounded-md text-muted transition-colors hover:bg-surface hover:text-ink"
                >
                  <X size={16} />
                </button>
              </div>

              {/* Move to board panel */}
              {moveOpen && (
                <div
                  ref={moveRef}
                  className="absolute right-4 top-12 z-50 w-72 rounded-xl border border-line bg-card p-3 shadow-lg"
                >
                  <p className="text-[12px] font-semibold uppercase tracking-wide text-muted">Move to project</p>
                  <div className="mt-2">
                    <CustomDropdown
                      compact
                      value={moveBoardId}
                      options={[{ id: "", name: "Select project..." }, ...moveBoards.map((b) => ({ id: b.id, name: b.name }))]}
                      onChange={(id) => loadMoveBoardColumns(id)}
                      placeholder="Select project..."
                    />
                  </div>
                  <div className="mt-2">
                    <CustomDropdown
                      compact
                      disabled={!moveBoardId}
                      value={moveColumnId}
                      options={[{ id: "", name: "Select column..." }, ...moveColumns.map((c) => ({ id: c.id, name: c.name, color: c.color }))]}
                      onChange={setMoveColumnId}
                      placeholder="Select column..."
                      renderLeading={(opt) =>
                        opt.color ? (
                          <span className="h-2 w-2 flex-shrink-0 rounded-full" style={{ backgroundColor: opt.color }} />
                        ) : null
                      }
                    />
                  </div>
                  <div className="mt-3 flex justify-end gap-2">
                    <button
                      onClick={() => setMoveOpen(false)}
                      className="rounded-lg px-3 py-1.5 text-[12px] font-medium text-muted hover:bg-surface hover:text-ink"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={moveToBoard}
                      disabled={!moveBoardId || !moveColumnId || moving}
                      className="rounded-lg bg-brand px-3.5 py-1.5 text-[12px] font-semibold text-white hover:bg-blue-700 disabled:opacity-40"
                    >
                      {moving ? "Moving..." : "Move"}
                    </button>
                  </div>
                </div>
              )}

              {editing ? (
                <input
                  type="text"
                  value={draftTitle}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") saveEdits();
                    if (e.key === "Escape") cancelEdits();
                  }}
                  className="w-full rounded-lg border border-brand bg-card px-2.5 py-1.5 pr-10 text-[17px] font-bold tracking-[-0.01em] text-ink focus:outline-none"
                  autoFocus
                />
              ) : (
                <h2 className="pr-16 text-[17px] font-bold leading-snug tracking-[-0.01em] text-ink">
                  {task.title}
                </h2>
              )}

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  {column && (
                    <span
                      className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium"
                      style={{ backgroundColor: `${column.color}15`, color: column.color }}
                    >
                      <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: column.color }} />
                      {column.name}
                    </span>
                  )}

                  {!editing && task.priority && task.priority !== "none" && (
                    <PriorityPicker value={task.priority} onChange={setDraftPriority} />
                  )}

                  {!editing && task.estimate != null && task.estimate !== "" && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-surface px-2 py-0.5 text-[11px] font-medium text-muted">
                      <FlagTriangleRight size={11} />
                      {task.estimate} {task.estimate === 1 ? "pt" : "pts"}
                    </span>
                  )}

                  {!editing && task.repeat && (
                    <span
                      className="inline-flex items-center gap-1 rounded-full bg-surface px-2 py-0.5 text-[11px] font-medium text-muted"
                      title={`This task recreates itself ${repeatLabel(task.repeat)?.toLowerCase()} when moved to Done`}
                    >
                      <Repeat size={11} />
                      {repeatLabel(task.repeat)}
                    </span>
                  )}

                  {editing ? (
                    <>
                      <PriorityPicker value={draftPriority} onChange={setDraftPriority} />
                      <span className="flex items-center gap-1.5 text-[11px] text-muted">
                        <span className="font-medium">Start</span>
                        <DatePicker value={draftStart} onChange={setDraftStart} compact />
                      </span>
                      <span className="flex items-center gap-1.5 text-[11px] text-muted">
                        <span className="font-medium">Due</span>
                        <DatePicker value={draftDue} onChange={setDraftDue} compact />
                      </span>
                      <input
                        type="number"
                        min="0"
                        step="0.5"
                        value={draftEstimate}
                        onChange={(e) => setDraftEstimate(e.target.value)}
                        placeholder="Pts"
                        title="Estimate (story points)"
                        className="w-16 rounded-full border border-input bg-card px-2 py-0.5 text-[11px] text-ink placeholder:text-faint focus:border-brand focus:outline-none"
                      />
                      <div className="w-36">
                        <CustomDropdown
                          compact
                          value={draftRepeat || "none"}
                          options={REPEAT_OPTIONS}
                          onChange={setDraftRepeat}
                          renderLeading={(opt) =>
                            opt.id === "none" ? null : <Repeat size={11} className="text-muted" />
                          }
                        />
                      </div>
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => setAssigneeOpen(!assigneeOpen)}
                          className="inline-flex items-center gap-1.5 rounded-full border border-input bg-card px-2.5 py-1 text-[11px] font-medium text-muted transition-colors hover:text-ink"
                        >
                          {selectedAssignee ? (
                            <>
                              <span className="flex h-4 w-4 flex-shrink-0 items-center justify-center rounded-full bg-brand text-[8px] font-bold text-white">
                                {selectedAssignee.name?.charAt(0)?.toUpperCase() || selectedAssignee.email?.charAt(0)?.toUpperCase() || "?"}
                              </span>
                              <span className="max-w-[140px] truncate">{selectedAssignee.name || selectedAssignee.email}</span>
                            </>
                          ) : (
                            "Unassigned"
                          )}
                          <ChevronDown size={11} />
                        </button>
                        {assigneeOpen && (
                          <AssigneeMenu
                            members={members}
                            value={draftAssignee}
                            onSelect={(id) => { setDraftAssignee(id); setAssigneeOpen(false); }}
                            onClose={() => setAssigneeOpen(false)}
                          />
                        )}
                      </div>
                    </>
                  ) : (
                    <>
                      {task.startDate && (
                        <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-surface px-2 py-0.5 text-[11px] font-medium text-muted" title="Start date">
                          <span className="text-[10px] uppercase tracking-wider">Start</span>
                          {formatBadgeDate(task.startDate)}
                        </span>
                      )}
                      {(sprints.length > 0 || task.sprint) && (
                        canEdit ? (
                          <div className="w-40">
                            <CustomDropdown
                              compact
                              value={task.sprintId || ""}
                              options={[
                                { id: "", label: "Backlog (No sprint)" },
                                ...sprints.map((s) => ({
                                  id: s.id,
                                  label: `${s.name} (${s.status})`,
                                })),
                              ]}
                              onChange={(val) => changeSprint(val)}
                              renderLeading={(opt) => (
                                <Zap
                                  size={11}
                                  className={opt.id ? "shrink-0 text-brand" : "shrink-0 text-muted"}
                                />
                              )}
                            />
                          </div>
                        ) : task.sprint ? (
                          <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-brand/10 px-2 py-0.5 text-[11px] font-medium text-brand">
                            <Zap size={11} className="shrink-0" />
                            {task.sprint.name}
                          </span>
                        ) : null
                      )}
                      {task.dueDate && (
                        <span
                          className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium ${column?.type !== "done" && isTaskOverdue(task.dueDate)
                              ? "bg-red-100 text-red-700"
                              : "bg-surface text-muted"
                            }`}
                          title="Due date"
                        >
                          <span className="text-[10px] uppercase tracking-wider">Due</span>
                          {formatBadgeDate(task.dueDate)}
                        </span>
                      )}
                      {task.dueDate && column?.type !== "done" && isTaskOverdue(task.dueDate) && (
                        <span
                          className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-red-500 px-2 py-0.5 text-[11px] font-bold text-white"
                          title="Past due date"
                        >
                          <AlertTriangle size={11} className="shrink-0" />
                          Overdue
                        </span>
                      )}
                      {task.assignee && (
                        <span
                          className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand text-[9px] font-semibold text-white"
                          title={task.assignee.name || task.assignee.email}
                        >
                          {task.assignee.name?.charAt(0)?.toUpperCase() || task.assignee.email?.charAt(0)?.toUpperCase() || "?"}
                        </span>
                      )}
                    </>
                  )}
                </div>

                {editing && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={cancelEdits}
                      className="rounded-lg px-3 py-1.5 text-[12px] font-medium text-muted transition-colors hover:bg-card hover:text-ink"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={saveEdits}
                      disabled={!draftTitle.trim() || savingEdit}
                      className="flex items-center gap-1.5 rounded-lg bg-brand px-3.5 py-1.5 text-[12px] font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-40"
                    >
                      <Check size={13} strokeWidth={3} />
                      {savingEdit ? "Saving..." : "Save"}
                    </button>
                  </div>
                )}
              </div>

              {/* Approval strip */}
              {!editing && (approvalStatus !== "none" || canRequestApproval) && (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {approvalStatus === "pending" && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700">
                      <Clock size={11} />
                      Waiting for approval
                      {detail?.approvalApprover?.name || detail?.approvalApprover?.email
                        ? ` from ${detail.approvalApprover.name || detail.approvalApprover.email}`
                        : ""}
                    </span>
                  )}
                  {approvalStatus === "approved" && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-green-50 px-2 py-0.5 text-[11px] font-medium text-green-700">
                      <CheckCircle2 size={11} />
                      Approved
                    </span>
                  )}
                  {approvalStatus === "changes_requested" && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-50 px-2 py-0.5 text-[11px] font-medium text-orange-700">
                      <XCircle size={11} />
                      Changes requested
                    </span>
                  )}

                  {canDecideApproval && (
                    <>
                      <button
                        type="button"
                        disabled={approvalBusy}
                        onClick={() => approvalAction("approve")}
                        className="inline-flex items-center gap-1 rounded-full bg-green-600 px-2.5 py-1 text-[11px] font-semibold text-white transition-colors hover:bg-green-700 disabled:opacity-50"
                      >
                        <CheckCircle2 size={11} />
                        Approve
                      </button>
                      <button
                        type="button"
                        disabled={approvalBusy}
                        onClick={() => approvalAction("reject")}
                        className="inline-flex items-center gap-1 rounded-full border border-orange-200 bg-orange-50 px-2.5 py-1 text-[11px] font-semibold text-orange-700 transition-colors hover:bg-orange-100 disabled:opacity-50"
                      >
                        <XCircle size={11} />
                        Request changes
                      </button>
                    </>
                  )}

                  {approvalStatus === "pending" && isApprovalRequester && (
                    <button
                      type="button"
                      disabled={approvalBusy}
                      onClick={() => approvalAction("cancel")}
                      className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-medium text-muted transition-colors hover:bg-surface hover:text-ink disabled:opacity-50"
                    >
                      Cancel request
                    </button>
                  )}

                  {approvalStatus !== "pending" && canRequestApproval && (
                    <div className="relative" ref={approverRef}>
                      <button
                        type="button"
                        disabled={approvalBusy}
                        onClick={() => setApproverOpen(!approverOpen)}
                        className="inline-flex items-center gap-1 rounded-full border border-line bg-card px-2.5 py-1 text-[11px] font-semibold text-ink transition-colors hover:bg-surface disabled:opacity-50"
                      >
                        <ClipboardCheck size={11} />
                        {approvalStatus === "none" ? "Request approval" : "Re-request approval"}
                      </button>
                      {approverOpen && (
                        <div className="absolute left-0 top-full z-40 mt-1 max-h-56 w-56 overflow-y-auto rounded-xl border border-line bg-card py-1 shadow-lg">
                          <p className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wide text-muted">
                            Choose approver
                          </p>
                          {members
                            .filter((m) => m.id !== myId)
                            .map((m) => (
                              <button
                                key={m.id}
                                type="button"
                                onClick={() => setApproverPick(m.id)}
                                className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[12px] text-ink transition-colors hover:bg-surface"
                              >
                                <span className="flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full bg-brand text-[8px] font-bold text-white">
                                  {m.name?.charAt(0)?.toUpperCase() || m.email?.charAt(0)?.toUpperCase() || "?"}
                                </span>
                                <span className="min-w-0 flex-1 truncate">{m.name || m.email}</span>
                                {approverPick === m.id && <Check size={12} className="text-brand" />}
                              </button>
                            ))}
                          <div className="border-t border-line px-3 py-2">
                            <button
                              type="button"
                              disabled={!approverPick || approvalBusy}
                              onClick={() => approvalAction("request", { approverId: approverPick })}
                              className="w-full rounded-lg bg-brand px-3 py-1.5 text-[12px] font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-40"
                            >
                              {approvalBusy ? "Sending..." : "Send request"}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Tabs */}
            <div className="flex flex-shrink-0 items-center gap-1 border-b border-line bg-card px-6 pt-3" role="tablist">
              {[
                { id: "details", label: "Details" },
                { id: "files", label: "Files", count: attachments.length },
                { id: "comments", label: "Comments", count: comments.length },
                { id: "activity", label: "Activity", count: activity.length },
              ].map((tab) => (
                <button
                  key={tab.id}
                  role="tab"
                  aria-selected={activeTab === tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative -mb-px flex items-center gap-1.5 px-3 py-2 text-[13px] font-medium transition-colors ${activeTab === tab.id
                      ? "text-ink"
                      : "text-muted hover:text-ink"
                    }`}
                >
                  {tab.id === "files" && <Paperclip size={13} />}
                  {tab.id === "comments" && <MessageSquare size={13} />}
                  {tab.id === "activity" && <History size={13} />}
                  {tab.label}
                  {tab.count > 0 && (
                    <span className={`flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[10px] font-bold ${activeTab === tab.id ? "bg-brand/10 text-brand" : "bg-surface text-muted"
                      }`}>
                      {tab.count}
                    </span>
                  )}
                  {activeTab === tab.id && (
                    <span className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-brand" />
                  )}
                </button>
              ))}
            </div>

            {/* Body: Details */}
            {activeTab === "details" && (
              <div className="relative z-10 flex-1 overflow-y-auto px-6 py-5 pb-[max(1.25rem,calc(env(safe-area-inset-bottom)+1rem))] sm:rounded-b-2xl">
                {/* AI Magic Breakdown Bar */}
                {canEdit && (
                  <div className="mb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-brand/20 bg-gradient-to-r from-brand/[0.06] via-indigo-500/[0.04] to-transparent p-3 sm:px-4 sm:py-3">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-surface border border-line p-0.5 shadow-sm">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src="/images/relay-assistant-emblem.png" alt="Relay Assistant" className="h-full w-full object-contain" />
                      </span>
                      <div>
                        <p className="text-[13px] font-bold text-ink">AI Task Architect</p>
                        <p className="text-[11px] text-muted">Auto-generate specs, criteria, and actionable checklist subtasks</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleAIBreakdown}
                      disabled={aiLoading}
                      className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-brand px-3.5 py-1.5 text-[12px] font-semibold text-white shadow-sm transition-all hover:bg-blue-700 disabled:opacity-50"
                    >
                      {aiLoading ? (
                        <>
                          <Loader2 size={13} className="animate-spin" />
                          Breaking down...
                        </>
                      ) : (
                        <>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src="/images/relay-assistant-emblem.png" alt="Relay Assistant" className="h-4.5 w-4.5 shrink-0 object-contain brightness-0 invert" />
                          {task.description ? "Enhance & Breakdown" : "Magic Breakdown"}
                        </>
                      )}
                    </button>
                  </div>
                )}

                {aiMessage && (
                  <div className="mb-4 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 p-2.5 text-[12px] text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900/50 flex items-center gap-2">
                    <CheckCircle2 size={14} className="shrink-0 text-emerald-600 dark:text-emerald-400" />
                    <span>{aiMessage}</span>
                  </div>
                )}

                {/* Description */}
                {editing ? (
                  <div>
                    <p className="text-[12px] font-semibold uppercase tracking-wide text-muted">Description</p>
                    <textarea
                      value={draftDescription}
                      onChange={(e) => setDraftDescription(e.target.value)}
                      rows={4}
                      placeholder="Add a description... Markdown is supported."
                      className="mt-2 w-full resize-none rounded-lg border border-input bg-card px-3 py-2 text-[13px] leading-5 text-ink placeholder:text-faint focus:border-brand focus:outline-none"
                    />
                    <p className="mt-1 text-[11px] text-muted">Markdown: **bold** *italic* `code` - lists # headings</p>
                  </div>
                ) : (
                  task.description && (
                    <div>
                      <p className="text-[12px] font-semibold uppercase tracking-wide text-muted">Description</p>
                      <div className="mt-2">
                        <Markdown
                          content={task.description}
                          onToggleChecklist={canEdit ? toggleChecklistItem : undefined}
                        />
                      </div>
                    </div>
                  )
                )}

                {/* Blocked by / dependencies */}
                <div className={editing || task.description ? "mt-5" : ""}>
                  <p className="flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-wide text-muted">
                    <Ban size={13} className={blockedBy.length > 0 ? "text-red-500" : ""} />
                    Blocked by {blockedBy.length > 0 && <span className="rounded-full bg-red-50 px-1.5 py-0.5 text-[10px] text-red-600">{blockedBy.length}</span>}
                  </p>
                  <div className="mt-2 space-y-1">
                    {blockedBy.map((dep) => (
                      <div
                        key={dep.id}
                        className="flex items-center justify-between rounded-lg border border-line bg-card px-3 py-2"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{ backgroundColor: dep.column?.color || "#94a3b8" }}
                            title={dep.column?.name}
                          />
                          <span className="truncate text-[13px] text-ink">{dep.title}</span>
                        </div>
                        {canEdit && (
                          <button
                            onClick={() => removeDependency(dep.id)}
                            disabled={depBusy}
                            className="shrink-0 rounded-md p-1 text-muted transition-colors hover:bg-red-50 hover:text-red-600 disabled:opacity-40"
                            title="Remove dependency"
                          >
                            <X size={13} />
                          </button>
                        )}
                      </div>
                    ))}
                    {canEdit && (
                      <div className="relative" ref={null}>
                        <button
                          onClick={() => setDepOpen(!depOpen)}
                          className="flex w-full items-center gap-2 rounded-lg border border-dashed border-line px-3 py-2 text-[12px] text-muted transition-colors hover:border-strong hover:text-ink"
                        >
                          <Plus size={13} />
                          Add dependency
                        </button>
                        {depOpen && (
                          <div className="absolute left-0 right-0 top-full z-10 mt-1 overflow-hidden rounded-xl border border-line bg-card shadow-xl">
                            <input
                              autoFocus
                              value={depSearch}
                              onChange={(e) => searchDeps(e.target.value)}
                              placeholder="Search tasks..."
                              className="w-full border-b border-line px-3 py-2 text-[13px] text-ink outline-none placeholder:text-faint"
                            />
                            {depResults.length > 0 && (
                              <div className="max-h-48 overflow-y-auto">
                                {depResults.map((r) => (
                                  <button
                                    key={r.id}
                                    onClick={() => addDependency(r.id)}
                                    disabled={depBusy}
                                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] text-ink transition-colors hover:bg-surface disabled:opacity-50"
                                  >
                                    <span
                                      className="h-2 w-2 shrink-0 rounded-full"
                                      style={{ backgroundColor: r.column?.color || "#94a3b8" }}
                                      title={r.column?.name}
                                    />
                                    <span className="truncate">{r.title}</span>
                                  </button>
                                ))}
                              </div>
                            )}
                            {depSearch && depResults.length === 0 && (
                              <p className="px-3 py-3 text-center text-[12px] text-muted">No matching tasks</p>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                    {blockedBy.length === 0 && !canEdit && (
                      <p className="text-[12px] text-muted">No dependencies</p>
                    )}
                  </div>
                </div>

                {/* Labels */}
                {boardLabels.length > 0 && (
                  <div className={editing || task.description ? "mt-5" : ""}>
                    <p className="flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-wide text-muted">
                      <Tag size={13} />
                      Labels
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {boardLabels.map((label) => {
                        const applied = labelIds.includes(label.id);
                        return (
                          <button
                            key={label.id}
                            onClick={() => toggleLabel(label)}
                            disabled={!canEdit}
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium transition-colors ${applied
                                ? "border-transparent"
                                : canEdit
                                  ? "border-line bg-card text-muted hover:border-strong hover:text-ink"
                                  : "border-line bg-card text-muted"
                              }`}
                            style={applied ? { backgroundColor: `${label.color}15`, color: label.color } : undefined}
                          >
                            <span
                              className="h-1.5 w-1.5 rounded-full"
                              style={{ backgroundColor: label.color }}
                            />
                            {label.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Custom fields */}
                <TaskCustomFields taskId={task.id} canEdit={canEdit} />

                {/* Subtasks */}
                <div className={editing || task.description || boardLabels.length > 0 ? "mt-6" : ""}>
                  <SectionHeader
                    icon={ListChecks}
                    title="Subtasks"
                    extra={
                      subtasks.length > 0 ? (
                        <span className="text-[12px] font-medium text-muted">
                          {doneCount}/{subtasks.length}
                        </span>
                      ) : null
                    }
                  />

                  {subtasks.length > 0 && (
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line">
                      <div
                        className="h-full rounded-full bg-brand transition-all duration-300"
                        style={{ width: `${(doneCount / subtasks.length) * 100}%` }}
                      />
                    </div>
                  )}

                  <div className="mt-3 flex flex-col gap-1">
                    <AnimatePresence initial={false}>
                      {subtasks.map((subtask) => (
                        <motion.div
                          key={subtask.id}
                          initial={{ opacity: 0, y: -4 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{ duration: 0.15 }}
                          className="group flex items-center gap-2.5 rounded-lg px-2 py-1.5 transition-colors hover:bg-surface"
                        >
                          <button
                            onClick={() => toggleSubtask(subtask)}
                            disabled={!canEdit}
                            className={`flex h-[18px] w-[18px] flex-shrink-0 items-center justify-center rounded-md border transition-colors ${subtask.done
                                ? "border-brand bg-brand text-white"
                                : canEdit
                                  ? "border-strong bg-card hover:border-brand"
                                  : "border-line bg-card"
                              }`}
                          >
                            {subtask.done && <Check size={12} strokeWidth={3} />}
                          </button>
                          <span
                            className={`flex-1 text-[13px] ${subtask.done ? "text-muted line-through" : "text-ink"
                              }`}
                          >
                            {subtask.title}
                          </span>
                          {canEdit && (
                            <button
                              onClick={() => deleteSubtask(subtask)}
                              className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-md text-muted opacity-0 transition-opacity hover:bg-red-50 hover:text-red-500 group-hover:opacity-100"
                            >
                              <Trash2 size={13} />
                            </button>
                          )}
                        </motion.div>
                      ))}
                    </AnimatePresence>

                    {subtasks.length === 0 && (
                      <p className="py-2 text-[13px] text-muted">
                        {canEdit ? "Break this task into smaller steps." : "No subtasks yet."}
                      </p>
                    )}
                  </div>

                  {canEdit && (
                    <div className="mt-3 flex items-center gap-2">
                      <input
                        ref={inputRef}
                        type="text"
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyDown={(e) => { if (e.key === "Enter") addSubtask(); }}
                        placeholder="Add a subtask..."
                        className="flex-1 rounded-lg border border-input bg-card px-3 py-2 text-[13px] text-ink placeholder:text-faint focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/10"
                      />
                      <button
                        onClick={addSubtask}
                        disabled={!input.trim() || busy}
                        className="flex h-[34px] items-center gap-1.5 rounded-lg bg-brand px-3 text-[13px] font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-40"
                      >
                        <Plus size={14} strokeWidth={2.5} />
                        Add
                      </button>
                    </div>
                  )}
                </div>

                {/* Design */}
                <div className="mt-6">
                  <SectionHeader
                    icon={Link2}
                    title="Design"
                    extra={
                      canEdit && figmaUrl ? (
                        <button
                          onClick={removeFigmaLink}
                          disabled={figmaBusy}
                          className="flex items-center gap-1 rounded-lg border border-line bg-card px-2.5 py-1 text-[12px] font-medium text-muted transition-colors hover:text-red-500 disabled:opacity-40"
                        >
                          {figmaBusy ? (
                            <Loader2 size={12} className="animate-spin" />
                          ) : (
                            <Trash2 size={12} />
                          )}
                          Remove
                        </button>
                      ) : null
                    }
                  />
                  {!figmaUrl ? (
                    canEdit ? (
                      <div className="mt-2 flex items-center gap-2">
                        <input
                          value={figmaInput}
                          onChange={(e) => setFigmaInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              saveFigmaLink(figmaInput);
                            }
                          }}
                          placeholder="Paste a Figma link"
                          className="min-w-0 flex-1 rounded-lg border border-line bg-card px-3 py-1.5 text-[13px] text-ink placeholder:text-muted focus:border-brand focus:outline-none"
                        />
                        <button
                          onClick={() => saveFigmaLink(figmaInput)}
                          disabled={figmaBusy || !figmaInput.trim()}
                          className="flex items-center gap-1 rounded-lg bg-brand px-3 py-1.5 text-[12px] font-semibold text-white transition-opacity hover:bg-blue-700 disabled:opacity-40"
                        >
                          {figmaBusy ? (
                            <Loader2 size={12} className="animate-spin" />
                          ) : (
                            <Plus size={12} />
                          )}
                          Add
                        </button>
                      </div>
                    ) : (
                      <p className="mt-2 text-[13px] text-muted">No design linked.</p>
                    )
                  ) : (
                    <div className="mt-2 overflow-hidden rounded-xl border border-line bg-surface">
                      {figmaEmbed && figmaEmbedSrc ? (
                        <iframe
                          src={figmaEmbedSrc}
                          title={figmaTitle || "Figma design"}
                          allowFullScreen
                          className="h-64 w-full border-0 sm:h-80"
                        />
                      ) : figmaImage ? (
                        <a href={figmaUrl} target="_blank" rel="noreferrer" className="block">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={figmaImage}
                            alt={figmaTitle || "Figma design"}
                            onError={(e) => {
                              e.currentTarget.style.display = "none";
                            }}
                            className="h-40 w-full object-cover object-top"
                          />
                        </a>
                      ) : (
                        <a
                          href={figmaUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center gap-3 px-4 py-3.5"
                        >
                          <span className="h-10 w-10 shrink-0 rounded-lg bg-gradient-to-br from-[#F24E1E] to-[#A259FF]" />
                          <div className="min-w-0">
                            <p className="truncate text-[13px] font-medium text-ink">
                              {figmaTitle || "Figma design"}
                            </p>
                            <p className="text-[11px] text-muted">Figma design</p>
                          </div>
                        </a>
                      )}
                      <div className="flex items-center gap-2 border-t border-line bg-card px-3 py-2">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-surface">
                          <FigmaIcon className="h-3.5 w-3.5" />
                        </span>
                        <p className="min-w-0 flex-1 truncate text-[12px] font-medium text-ink">
                          {figmaTitle || "Figma design"}
                        </p>
                        <button
                          onClick={() => setFigmaEmbed((v) => !v)}
                          disabled={!figmaEmbedSrc}
                          className="flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-muted transition-colors hover:bg-surface hover:text-ink disabled:opacity-40"
                          title={
                            figmaEmbed
                              ? "Show preview image"
                              : "See the design inline (private files may ask you to log in)"
                          }
                        >
                          <Eye size={11} />
                          {figmaEmbed ? "Preview" : "View inline"}
                        </button>
                        <a
                          href={figmaUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-muted transition-colors hover:bg-surface hover:text-ink"
                          title="Open in Figma"
                        >
                          <ExternalLink size={11} />
                          Open
                        </a>
                      </div>
                    </div>
                  )}
                </div>

                {/* Time tracking */}
                <div className="mt-6">
                  <SectionHeader
                    icon={Timer}
                    title="Time tracking"
                    extra={
                      timeEntries.length > 0 || runningEntry ? (
                        <span className="text-[12px] font-medium text-muted">
                          <span className="font-semibold text-ink">{formatMinutes(totalTracked)}</span>
                          {task.estimate != null && task.estimate !== "" ? ` of ${task.estimate}h estimate` : " tracked"}
                        </span>
                      ) : null
                    }
                  />
                  <TimeTracker
                    taskId={task.id}
                    canEdit={canEdit}
                    runningEntry={runningEntry}
                    entries={timeEntries}
                    totalMinutes={totalTracked}
                    estimate={task.estimate}
                    onChanged={loadTimeEntries}
                  />
                </div>

              </div>
            )}

            {/* Body: Files */}
            {activeTab === "files" && (
              <div className="relative z-10 flex-1 overflow-y-auto px-6 py-5 pb-[max(1.25rem,calc(env(safe-area-inset-bottom)+1rem))] sm:rounded-b-2xl">
                {/* Kept outside the dropzone so its click never re-triggers the dropzone */}
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  className="hidden"
                  onChange={uploadAttachment}
                />

                {canEdit && (
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => fileInputRef.current?.click()}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        fileInputRef.current?.click();
                      }
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOver(true);
                    }}
                    onDragLeave={() => setDragOver(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragOver(false);
                      uploadFiles(e.dataTransfer?.files);
                    }}
                    className={`mb-4 flex cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed px-6 py-7 text-center transition-colors ${
                      dragOver
                        ? "border-brand bg-brand/5"
                        : "border-line hover:border-brand/40 hover:bg-surface/60"
                    }`}
                  >
                    <span className="mb-1.5 flex h-9 w-9 items-center justify-center rounded-full bg-brand/10 text-brand">
                      <Upload size={16} />
                    </span>
                    <p className="text-[13px] font-medium text-ink">
                      {uploading ? "Uploading…" : "Drop files here, or click to browse"}
                    </p>
                    <p className="text-[11px] text-muted">
                      Images, PDFs, docs and logs · up to 10 MB each
                    </p>
                  </div>
                )}

                {uploadError && (
                  <div className="mb-4 flex items-center justify-between gap-3 rounded-lg border border-red-500/20 bg-red-500/10 px-3 py-2">
                    <p className="text-[12px] text-red-600">{uploadError}</p>
                    <button
                      type="button"
                      onClick={() => setUploadError("")}
                      className="text-red-500 hover:text-red-700"
                      title="Dismiss"
                    >
                      <X size={13} />
                    </button>
                  </div>
                )}

                {attachments.length === 0 ? (
                  <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-line bg-surface/40 px-6 py-12 text-center">
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-card text-muted border border-line">
                      <Paperclip size={18} />
                    </span>
                    <p className="text-[13px] font-medium text-ink">No files yet</p>
                    <p className="max-w-xs text-[12px] text-muted">
                      Anything you attach to this task shows up here with a preview and a
                      download link.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {attachments.map((att) => {
                      const isImg = att.mimeType?.startsWith("image/");
                      const isPdf = att.mimeType === "application/pdf";
                      const isDocx =
                        att.mimeType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
                        /\.(docx)$/i.test(att.name || "");
                      const isTxt =
                        att.mimeType?.startsWith("text/") ||
                        att.mimeType === "application/json" ||
                        /\.(md|csv|log|yml|yaml|tsv)$/i.test(att.name || "");
                      const tile = isPdf
                        ? { cls: "bg-red-50 text-red-600", icon: <FileText size={22} /> }
                        : isDocx
                          ? { cls: "bg-indigo-50 text-indigo-600", icon: <FileText size={22} /> }
                          : isTxt
                            ? { cls: "bg-blue-50 text-blue-600", icon: <AlignLeft size={22} /> }
                            : { cls: "bg-card text-muted border border-line", icon: <Paperclip size={22} /> };

                      return (
                        <div
                          key={att.id}
                          className="group overflow-hidden rounded-xl border border-line bg-card transition-shadow hover:shadow-sm"
                        >
                          <button
                            type="button"
                            onClick={() => setPreviewAttachment(att)}
                            title={`Preview ${att.name}`}
                            className="block w-full"
                          >
                            {isImg ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={`/api/tasks/${task.id}/attachments/${att.id}`}
                                alt={att.name}
                                className="h-32 w-full bg-surface object-cover"
                              />
                            ) : (
                              <span className="flex h-32 w-full items-center justify-center bg-surface/60">
                                <span
                                  className={`flex h-14 w-14 items-center justify-center rounded-xl ${tile.cls}`}
                                >
                                  {tile.icon}
                                </span>
                              </span>
                            )}
                          </button>

                          <div className="flex items-center gap-1.5 border-t border-line px-3 py-2">
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-[12.5px] font-medium text-ink">
                                {att.name}
                              </p>
                              <p className="truncate text-[11px] text-muted">
                                {formatBytes(att.size)} ·{" "}
                                {att.uploader?.name || att.uploader?.email || "Unknown"}
                              </p>
                            </div>
                            <a
                              href={`/api/tasks/${task.id}/attachments/${att.id}`}
                              download={att.name}
                              title="Download"
                              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted opacity-0 transition-opacity hover:bg-surface hover:text-ink focus:opacity-100 group-hover:opacity-100"
                            >
                              <Download size={14} />
                            </a>
                            {canEdit && (
                              <button
                                type="button"
                                onClick={() => deleteAttachment(att.id)}
                                title="Remove"
                                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted opacity-0 transition-opacity hover:bg-red-50 hover:text-red-500 focus:opacity-100 group-hover:opacity-100"
                              >
                                <Trash2 size={13} />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Body: Comments */}
            {activeTab === "comments" && (
              <div className="relative z-10 flex min-h-0 flex-1 flex-col overflow-hidden sm:rounded-b-2xl">
                <div className="flex-1 overflow-y-auto px-6 py-4">
                  <div className="flex flex-col gap-2">
                    {comments.map((c) => (
                      <div key={c.id} className="group flex gap-2.5 rounded-lg px-1 py-1">
                        <span className="mt-0.5 flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-brand text-[10px] font-bold text-white">
                          {c.author?.name?.charAt(0)?.toUpperCase() || c.author?.email?.charAt(0)?.toUpperCase() || "?"}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-baseline gap-2">
                            <span className="text-[13px] font-semibold text-ink">
                              {c.author?.name || c.author?.email || "Unknown"}
                            </span>
                            <span className="text-[11px] text-muted">{timeAgo(c.createdAt)}</span>
                            <button
                              onClick={() => deleteComment(c.id)}
                              className="ml-auto text-muted opacity-0 transition-opacity hover:text-red-500 group-hover:opacity-100"
                              title="Delete comment"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                          <p className="mt-0.5 whitespace-pre-wrap text-[13px] leading-5 text-ink">
                            <MentionText body={c.body} members={members} />
                          </p>
                          <div className="mt-1.5 flex flex-wrap items-center gap-1">
                            {groupReactions(c.reactions).map((r) => (
                              <button
                                key={r.emoji}
                                type="button"
                                onClick={() => toggleReaction(c, r.emoji)}
                                title={r.mine ? "Remove your reaction" : "React"}
                                className={`flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[11px] transition-colors ${r.mine
                                    ? "border-brand bg-brand/10 text-brand"
                                    : "border-line bg-card text-muted hover:bg-surface"
                                  }`}
                              >
                                <span className="text-[12px] leading-none">{r.emoji}</span>
                                <span className="font-semibold">{r.count}</span>
                              </button>
                            ))}
                            <div className="relative">
                              <button
                                type="button"
                                onClick={() => setReactionPicker(reactionPicker === c.id ? null : c.id)}
                                className="flex h-5 w-5 items-center justify-center rounded-full border border-line text-[11px] leading-none text-muted transition-colors hover:bg-surface hover:text-ink"
                                title="Add reaction"
                              >
                                +
                              </button>
                              {reactionPicker === c.id && (
                                <div className="absolute left-0 top-full z-30 mt-1 flex w-[152px] flex-wrap gap-0.5 rounded-lg border border-line bg-card px-1.5 py-1.5 shadow-lg">
                                  {REACTION_EMOJIS.map((e) => (
                                    <button
                                      key={e}
                                      type="button"
                                      onClick={() => {
                                        toggleReaction(c, e);
                                        setReactionPicker(null);
                                      }}
                                      className="flex h-7 w-7 items-center justify-center rounded text-[14px] transition-colors hover:bg-surface"
                                    >
                                      {e}
                                    </button>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                    {comments.length === 0 && (
                      <p className="py-1 text-[13px] text-muted">No comments yet.</p>
                    )}
                  </div>
                </div>
                <div className="flex-shrink-0 border-t border-line bg-card px-6 py-4">
                  {mentionOpen && mentionResults.length > 0 && (
                    <div className="mb-2 overflow-hidden rounded-lg border border-line bg-card shadow-lg">
                      {mentionResults.map((m, i) => (
                        <button
                          key={m.id}
                          type="button"
                          onMouseDown={(e) => { e.preventDefault(); insertMention(m); }}
                          onMouseEnter={() => setMentionIndex(i)}
                          className={`flex w-full items-center gap-2.5 px-3 py-2 text-left text-[13px] transition-colors ${i === mentionIndex ? "bg-surface" : ""
                            }`}
                        >
                          <span className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-brand text-[9px] font-bold text-white">
                            {m.name?.charAt(0)?.toUpperCase() || m.email?.charAt(0)?.toUpperCase() || "?"}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-medium text-ink">{m.name || m.email}</span>
                            {m.name && <span className="block truncate text-[11px] text-muted">{m.email}</span>}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                  <div className="flex items-start gap-2">
                    <textarea
                      ref={commentTextareaRef}
                      value={commentBody}
                      onChange={handleCommentChange}
                      onKeyDown={handleCommentKeyDown}
                      onBlur={() => { setMentionQuery(null); setMentionStart(-1); }}
                      rows={2}
                      placeholder="Write a comment... use @ to mention teammates"
                      className="flex-1 resize-none rounded-lg border border-input bg-card px-3 py-2 text-[13px] text-ink placeholder:text-faint focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/10"
                    />
                    <button
                      onClick={addComment}
                      disabled={!commentBody.trim() || postingComment}
                      className="mt-1 flex h-[34px] items-center gap-1.5 rounded-lg bg-brand px-3 text-[13px] font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-40"
                    >
                      {postingComment ? "..." : "Send"}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Body: Activity */}
            {activeTab === "activity" && (
              <div className="relative z-10 flex-1 overflow-y-auto px-6 py-5 pb-[max(1.25rem,calc(env(safe-area-inset-bottom)+1rem))] sm:rounded-b-2xl">
                <div className="flex flex-col gap-2">
                  {activity.map((a) => (
                    <div key={a.id} className="flex items-start gap-2.5 text-[12px]">
                      <span className="mt-0.5 flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-surface text-[9px] font-bold text-muted">
                        {a.actor?.name?.charAt(0)?.toUpperCase() || a.actor?.email?.charAt(0)?.toUpperCase() || "?"}
                      </span>
                      <p className="flex-1 text-muted">
                        <span className="font-medium text-ink">
                          {a.actor?.name || a.actor?.email || "Someone"}
                        </span>{" "}
                        {describeActivity(a)}
                        <span className="ml-1.5 text-[11px]">{timeAgo(a.createdAt)}</span>
                      </p>
                    </div>
                  ))}
                  {activity.length === 0 && (
                    <p className="py-1 text-[13px] text-muted">No activity yet.</p>
                  )}
                </div>
              </div>
            )}
          </motion.div>

          <FilePreviewModal
            open={!!previewAttachment}
            task={task}
            attachment={previewAttachment}
            onClose={() => setPreviewAttachment(null)}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function describeActivity(a) {
  switch (a.type) {
    case "created":
      return a.data?.duplicatedFrom ? "duplicated this task" : "created this task";
    case "updated": {
      const fields = Object.keys(a.data?.changes || {});
      if (!fields.length) return "updated this task";
      const names = fields.map((f) =>
        ({
          title: "title",
          description: "description",
          dueDate: "due date",
          startDate: "start date",
          priority: "priority",
          estimate: "estimate",
          assigneeId: "assignee",
          columnId: "column",
        })[f] || f
      );
      return `updated ${names.join(", ")}`;
    }
    case "moved":
      return "reordered this task";
    case "completed":
      return "marked this task complete";
    case "reopened":
      return "reopened this task";
    case "labels_changed":
      return "changed labels";
    case "subtask_added":
      return "added a subtask";
    case "subtask_toggled":
      return "toggled a subtask";
    case "subtask_removed":
      return "removed a subtask";
    case "comment_added":
      return "commented";
    case "attachment_added":
      return a.data?.name ? `attached ${a.data.name}` : "attached a file";
    case "attachment_removed":
      return a.data?.name ? `removed ${a.data.name}` : "removed an attachment";
    case "figma_linked":
      return a.data?.title ? `linked the design ${a.data.title}` : "linked a Figma design";
    case "figma_removed":
      return "removed the Figma design";
    case "moved_board":
      return "moved this task to another project";
    case "approval_requested":
      return "requested approval";
    case "approval_approved":
      return "approved this task";
    case "approval_changes_requested":
      return "requested changes";
    case "approval_cancelled":
      return "cancelled the approval request";
    default:
      return "updated this task";
  }
}
