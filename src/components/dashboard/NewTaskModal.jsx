"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, X, Loader2, ChevronDown, Check, Flag, Repeat } from "lucide-react";
import DatePicker from "./DatePicker";
import { PRIORITIES, getPriority } from "@/lib/priority";
import { REPEAT_OPTIONS } from "@/lib/repeat-options";

const COLUMN_DOTS = {
  "To Do": "bg-gray-400",
  "In Progress": "bg-blue-500",
  "Done": "bg-green-500",
  "Backlog": "bg-amber-500",
};

export function CustomDropdown({ options, value, onChange, placeholder, disabled = false, renderLeading, compact = false }) {
  const [open, setOpen] = useState(false);
  const [menuRect, setMenuRect] = useState(null);
  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const selected = options.find((o) => o.id === value);

  useEffect(() => {
    if (!open) return;
    function handleClick(e) {
      const inTrigger = triggerRef.current?.contains(e.target);
      const inMenu = menuRef.current?.contains(e.target);
      if (!inTrigger && !inMenu) setOpen(false);
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [open]);

  function getMenuStyle() {
    if (!menuRect) return {};
    const rect = menuRect;
    const menuH = Math.min(240, options.length * 36 + 8);
    const flipUp = rect.bottom + menuH + 8 > window.innerHeight;
    return {
      position: "fixed",
      top: flipUp ? undefined : rect.bottom + 4,
      bottom: flipUp ? window.innerHeight - rect.top + 4 : undefined,
      left: rect.left,
      width: Math.max(rect.width, 140),
      maxHeight: 240,
      zIndex: 1000,
    };
  }

  const btnClass = compact
    ? `flex w-full items-center justify-between rounded-lg border border-line bg-card px-2.5 py-1.5 text-left text-[12px] transition-colors focus:border-brand focus:outline-none ${
        disabled ? "cursor-default opacity-70" : "hover:border-strong"
      }`
    : `flex w-full items-center justify-between rounded-lg border border-input bg-card px-3.5 py-2.5 text-left text-[14px] text-ink transition-colors focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/10 ${
        disabled ? "cursor-default opacity-70" : ""
      }`;

  return (
    <div className="relative">
      <button
        type="button"
        ref={triggerRef}
        disabled={disabled}
        onClick={() => {
          if (disabled) return;
          if (!open) setMenuRect(triggerRef.current?.getBoundingClientRect() || null);
          setOpen(!open);
        }}
        className={btnClass}
      >
        <span className={`flex min-w-0 items-center gap-2 ${selected?.color ? "" : "text-ink"}`}>
          {selected && (
            renderLeading ? (
              renderLeading(selected)
            ) : selected.color ? (
              <span className="h-2 w-2 flex-shrink-0 rounded-full" style={{ backgroundColor: selected.color }} />
            ) : (
              <span className="h-2 w-2 flex-shrink-0 rounded-full bg-gray-400" />
            )
          )}
          <span className="truncate">
            {selected ? selected.label || selected.name : <span className="text-[#B9BDC6]">{placeholder}</span>}
          </span>
        </span>
        <ChevronDown size={compact ? 12 : 15} className={`flex-shrink-0 text-muted transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && createPortal(
        <div
          ref={menuRef}
          style={getMenuStyle()}
          className="overflow-y-auto rounded-lg border border-line bg-card py-1 shadow-lg"
        >
          {options.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => { onChange(opt.id); setOpen(false); }}
              className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-[13px] text-ink transition-colors hover:bg-surface"
            >
              <span className="flex min-w-0 items-center gap-2">
                {renderLeading ? (
                  renderLeading(opt)
                ) : opt.color ? (
                  <span className="h-2 w-2 flex-shrink-0 rounded-full" style={{ backgroundColor: opt.color }} />
                ) : (
                  <span className="h-2 w-2 flex-shrink-0 rounded-full bg-gray-400" />
                )}
                <span className="truncate">{opt.label || opt.name}</span>
              </span>
              {opt.id === value && <Check size={14} className="flex-shrink-0 text-brand" />}
            </button>
          ))}
        </div>,
        document.body
      )}
    </div>
  );
}

export function AssigneeDropdown({ members, value, onChange, disabled = false, compact = false }) {
  const [open, setOpen] = useState(false);
  const [menuRect, setMenuRect] = useState(null);
  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const selected = members.find((m) => m.id === value);

  useEffect(() => {
    if (!open) return;
    function handleClick(e) {
      const inTrigger = triggerRef.current?.contains(e.target);
      const inMenu = menuRef.current?.contains(e.target);
      if (!inTrigger && !inMenu) setOpen(false);
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [open]);

  function getInitial(m) {
    return m.name?.charAt(0)?.toUpperCase() || m.email?.charAt(0)?.toUpperCase() || "?";
  }

  function getMenuStyle() {
    if (!menuRect) return {};
    const rect = menuRect;
    const menuH = Math.min(240, (members.length + 1) * 40 + 8);
    const flipUp = rect.bottom + menuH + 8 > window.innerHeight;
    return {
      position: "fixed",
      top: flipUp ? undefined : rect.bottom + 4,
      bottom: flipUp ? window.innerHeight - rect.top + 4 : undefined,
      left: rect.left,
      width: Math.max(rect.width, 180),
      maxHeight: 240,
      zIndex: 1000,
    };
  }

  const btnClass = compact
    ? `flex w-full items-center justify-between rounded-lg border border-line bg-card px-2.5 py-1.5 text-left text-[12px] transition-colors focus:border-brand focus:outline-none ${
        disabled ? "cursor-default opacity-70" : "hover:border-strong"
      }`
    : `flex w-full items-center justify-between rounded-lg border border-input bg-card px-3.5 py-2.5 text-left text-[14px] text-ink transition-colors focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/10`;

  return (
    <div className="relative">
      <button
        type="button"
        ref={triggerRef}
        disabled={disabled}
        onClick={() => {
          if (disabled) return;
          if (!open) setMenuRect(triggerRef.current?.getBoundingClientRect() || null);
          setOpen(!open);
        }}
        className={btnClass}
      >
        <span className="flex min-w-0 items-center gap-2.5">
          {selected ? (
            <>
              <span className={`flex flex-shrink-0 items-center justify-center rounded-full bg-brand font-bold text-white ${
                compact ? "h-5 w-5 text-[9px]" : "h-6 w-6 text-[10px]"
              }`}>
                {getInitial(selected)}
              </span>
              <span className="truncate">{selected.name || selected.email}</span>
            </>
          ) : (
            <span className="text-[#B9BDC6]">Unassigned</span>
          )}
        </span>
        <ChevronDown size={compact ? 12 : 15} className={`flex-shrink-0 text-muted transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && createPortal(
        <div
          ref={menuRef}
          style={getMenuStyle()}
          className="overflow-y-auto rounded-lg border border-line bg-card py-1 shadow-lg"
        >
          <button
            type="button"
            onClick={() => { onChange(""); setOpen(false); }}
            className="flex w-full items-center justify-between px-3 py-2 text-left text-[13px] text-muted transition-colors hover:bg-surface"
          >
            <span>Unassigned</span>
            {!value && <Check size={14} className="text-brand" />}
          </button>
          <div className="my-1 border-t border-line" />
          {members.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => { onChange(m.id); setOpen(false); }}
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
        </div>,
        document.body
      )}
    </div>
  );
}

export default function NewTaskModal({ open, onClose, boardId, columns: presetColumns, defaultColumnId, defaultDueDate = "", members: presetMembers, boardLabels = [], onCreated, onToast }) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [columns, setColumns] = useState(presetColumns || []);
  const [columnId, setColumnId] = useState(defaultColumnId || "");
  const [dueDate, setDueDate] = useState("");
  const [startDate, setStartDate] = useState("");
  const [priority, setPriority] = useState("none");
  const [repeat, setRepeat] = useState("none");
  const [assigneeId, setAssigneeId] = useState("");
  const [labelIds, setLabelIds] = useState([]);
  const [members, setMembers] = useState(presetMembers || []);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");
  const [priorityOpen, setPriorityOpen] = useState(false);
  const priorityRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    (async () => {
      await Promise.resolve(); // yield so setState is not synchronous within the effect
      if (cancelled) return;
      setTitle("");
      setDescription("");
      setDueDate(defaultDueDate || "");
      setStartDate("");
      setPriority("none");
      setAssigneeId("");
      setLabelIds([]);
      setCreating(false);
      setError("");
      setPriorityOpen(false);

      if (presetColumns?.length) {
        setColumns(presetColumns);
        setColumnId(defaultColumnId || presetColumns[0]?.id || "");
      }

      if (presetMembers?.length) {
        setMembers(presetMembers);
      } else if (boardId) {
        fetch(`/api/boards/${boardId}`)
          .then((r) => r.json())
          .then((data) => {
            const cols = data.board?.columns || [];
            setColumns((prev) => (prev.length ? prev : cols));
            setColumnId((prev) => prev || cols[0]?.id || "");
            if (data.members) setMembers(data.members);
          })
          .catch(() => {});
      }
    })();
    return () => { cancelled = true; };
  }, [open, boardId, presetColumns, defaultColumnId, presetMembers, defaultDueDate]);

  useEffect(() => {
    if (!priorityOpen) return;
    function onDown(e) {
      if (priorityRef.current && !priorityRef.current.contains(e.target)) setPriorityOpen(false);
    }
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [priorityOpen]);

  async function createTask() {
    if (!title.trim() || !columnId || creating) return;
    setCreating(true);
    setError("");
    try {
      const res = await fetch(`/api/boards/${boardId}/tasks`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim() || null,
          columnId,
          dueDate: dueDate || null,
          startDate: startDate || null,
          priority,
          assigneeId: assigneeId || null,
          labelIds,
          repeat: repeat && repeat !== "none" ? repeat : null,
        }),
      });
      const text = await res.text();
      const data = text ? JSON.parse(text) : {};
      if (res.ok) {
        onClose();
        onCreated?.();
        onToast?.("Task created");
      } else {
        setError(data.error || "Failed to create task.");
        onToast?.({ message: data.error || "Failed to create task.", type: "error" });
      }
    } catch {
      setError("Something went wrong. Please try again.");
      onToast?.({ message: "Something went wrong.", type: "error" });
    }
    setCreating(false);
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="fixed inset-0 z-50 overflow-y-auto bg-black/40 p-4 sm:p-6"
          onClick={onClose}
        >
          <div className="flex min-h-full items-center justify-center">
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="relative flex w-full max-w-[480px] lg:max-w-[680px] max-h-[calc(100dvh-2rem)] sm:max-h-[calc(100dvh-3rem)] flex-col rounded-2xl border border-line bg-card shadow-[0_24px_48px_-12px_rgba(0,0,0,0.18)]"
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
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-brand text-[18px] font-bold text-white shadow-[0_4px_12px_rgba(37,99,235,0.3)]">
                  <Plus size={20} strokeWidth={2.5} />
                </span>
                <div>
                  <h2 className="text-[18px] font-bold tracking-[-0.01em] text-ink">New Task</h2>
                  <p className="mt-0.5 text-[13px] text-muted">Add a task to your board.</p>
                </div>
              </div>
            </div>

            {/* Body */}
            <div className="relative z-10 flex-1 overflow-y-auto px-6 py-5">
              <label htmlFor="task-title" className="block text-[12px] font-semibold uppercase tracking-wide text-muted">
                Title
              </label>
              <input
                id="task-title"
                type="text"
                placeholder="What needs to be done?"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") createTask(); }}
                className="mt-2 w-full rounded-lg border border-input bg-card px-3.5 py-2.5 text-[14px] text-ink placeholder:text-faint focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/10"
                autoFocus
              />

              <label htmlFor="task-desc" className="mt-4 block text-[12px] font-semibold uppercase tracking-wide text-muted">
                Description <span className="font-normal normal-case tracking-normal">(optional)</span>
              </label>
              <textarea
                id="task-desc"
                placeholder="Add more details..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                className="mt-2 w-full resize-none rounded-lg border border-input bg-card px-3.5 py-2.5 text-[14px] text-ink placeholder:text-faint focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/10"
              />

              <div className="mt-4">
                <label className="block text-[12px] font-semibold uppercase tracking-wide text-muted">Column</label>
                <div className="mt-2">
                  <CustomDropdown
                    options={columns}
                    value={columnId}
                    onChange={setColumnId}
                    placeholder="Select column"
                  />
                </div>
              </div>

              <div className="mt-4 flex gap-4">
                <div className="flex-1">
                  <label className="block text-[12px] font-semibold uppercase tracking-wide text-muted">
                    Start date <span className="font-normal normal-case tracking-normal">(optional)</span>
                  </label>
                  <div className="mt-2">
                    <DatePicker value={startDate} onChange={setStartDate} />
                  </div>
                </div>
                <div className="flex-1">
                  <label className="block text-[12px] font-semibold uppercase tracking-wide text-muted">
                    Due date <span className="font-normal normal-case tracking-normal">(optional)</span>
                  </label>
                  <div className="mt-2">
                    <DatePicker value={dueDate} onChange={setDueDate} />
                  </div>
                </div>
              </div>

              <div className="mt-4">
                <label className="block text-[12px] font-semibold uppercase tracking-wide text-muted">
                  Priority <span className="font-normal normal-case tracking-normal">(optional)</span>
                </label>
                <div className="mt-2 relative" ref={priorityRef}>
                  <button
                    type="button"
                    onClick={() => setPriorityOpen(!priorityOpen)}
                    className="flex w-full items-center justify-between rounded-lg border border-input bg-card px-3.5 py-2.5 text-left text-[14px] text-ink transition-colors focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/10"
                  >
                    <span className="flex items-center gap-2">
                      {getPriority(priority).color ? (
                        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: getPriority(priority).color }} />
                      ) : (
                        <Flag size={14} className="text-muted" />
                      )}
                      {getPriority(priority).label}
                    </span>
                    <ChevronDown size={15} className={`text-muted transition-transform ${priorityOpen ? "rotate-180" : ""}`} />
                  </button>
                  {priorityOpen && (
                    <div className="absolute left-0 top-full z-40 mt-1 w-full overflow-hidden rounded-lg border border-line bg-card py-1 shadow-lg">
                      {PRIORITIES.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => { setPriority(opt.id); setPriorityOpen(false); }}
                          className="flex w-full items-center justify-between px-3 py-2 text-left text-[13px] text-ink transition-colors hover:bg-surface"
                        >
                          <span className="flex items-center gap-2">
                            {opt.color ? (
                              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: opt.color }} />
                            ) : (
                              <span className="h-2 w-2 rounded-full border border-line" />
                            )}
                            {opt.label}
                          </span>
                          {opt.id === priority && <Check size={14} className="text-brand" />}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-4">
                <label className="block text-[12px] font-semibold uppercase tracking-wide text-muted">
                  Assign to <span className="font-normal normal-case tracking-normal">(optional)</span>
                </label>
                <div className="mt-2">
                  <AssigneeDropdown
                    members={members}
                    value={assigneeId}
                    onChange={setAssigneeId}
                  />
                </div>
              </div>

              <div className="mt-4">
                <label className="block text-[12px] font-semibold uppercase tracking-wide text-muted">
                  Repeat <span className="font-normal normal-case tracking-normal">(optional)</span>
                </label>
                <div className="mt-2">
                  <CustomDropdown
                    compact
                    value={repeat || "none"}
                    options={REPEAT_OPTIONS}
                    onChange={setRepeat}
                    renderLeading={(opt) =>
                      opt.id === "none" ? null : <Repeat size={12} className="text-muted" />
                    }
                  />
                </div>
              </div>

              {boardLabels.length > 0 && (
                <div className="mt-4">
                  <label className="block text-[12px] font-semibold uppercase tracking-wide text-muted">
                    Labels <span className="font-normal normal-case tracking-normal">(optional)</span>
                  </label>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {boardLabels.map((label) => {
                      const active = labelIds.includes(label.id);
                      return (
                        <button
                          key={label.id}
                          type="button"
                          onClick={() =>
                            setLabelIds((ids) =>
                              ids.includes(label.id)
                                ? ids.filter((id) => id !== label.id)
                                : [...ids, label.id]
                            )
                          }
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                            active
                              ? "border-transparent"
                              : "border-line bg-card text-muted hover:border-strong hover:text-ink"
                          }`}
                          style={active ? { backgroundColor: `${label.color}15`, color: label.color } : undefined}
                        >
                          <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: label.color }} />
                          {label.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {error && (
                <p className="mt-3 text-[12px] font-medium text-red-500">{error}</p>
              )}
            </div>
            <div className="relative z-20 flex-shrink-0 rounded-b-2xl flex items-center justify-end gap-2.5 border-t border-line bg-surface px-6 py-4">
              <button
                onClick={onClose}
                className="rounded-lg px-4 py-2 text-[13px] font-medium text-muted transition-colors hover:bg-card hover:text-ink"
              >
                Cancel
              </button>
              <button
                onClick={createTask}
                disabled={!title.trim() || !columnId || creating}
                className="flex items-center gap-2 rounded-lg bg-brand px-5 py-2 text-[13px] font-semibold text-white shadow-sm transition-all hover:bg-blue-700 disabled:opacity-40 disabled:shadow-none"
              >
                {creating ? (
                  <>
                    <Loader2 size={15} className="animate-spin" />
                    Creating...
                  </>
                ) : (
                  <>
                    <Plus size={15} strokeWidth={2.5} />
                    Create task
                  </>
                )}
              </button>
            </div>
          </motion.div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
