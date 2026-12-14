"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Loader2, Plus, Trash2, GripVertical, Link2, Check } from "lucide-react";
import Dropdown from "./Dropdown";

const SYSTEM_FIELDS = [
  { kind: "description", label: "Description", hint: "Long answer box for details" },
  { kind: "priority", label: "Priority", hint: "Urgent / High / Medium / Low" },
  { kind: "dueDate", label: "Due date", hint: "Calendar date" },
  { kind: "labels", label: "Labels", hint: "Pick from the board's labels" },
  { kind: "assignee", label: "Assignee", hint: "Pick a workspace member" },
  { kind: "attachments", label: "Attachments", hint: "Let people upload files (max 10MB each)" },
];

const CUSTOM_TYPES = [
  { value: "text", label: "Short answer" },
  { value: "textarea", label: "Long answer" },
  { value: "select", label: "One choice" },
];

function defaultSys() {
  const sys = {};
  for (const f of SYSTEM_FIELDS) {
    sys[f.kind] = { on: f.kind === "description", label: f.label, required: false };
  }
  return sys;
}

export default function FormEditorModal({ open, onClose, onSaved, boards = [], board: initialBoard, form }) {
  const isEdit = !!form;
  const [boardId, setBoardId] = useState("");
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [columnId, setColumnId] = useState("");
  const [active, setActive] = useState(true);
  const [sys, setSys] = useState(defaultSys());
  const [customs, setCustoms] = useState([]);
  const [columns, setColumns] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [createdLink, setCreatedLink] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    (async () => {
      await Promise.resolve(); // yield so setState is not synchronous within the effect
      setError("");
      setCreatedLink("");
      setCopied(false);
      if (form) {
        setBoardId(form.boardId || form.board?.id || "");
        setName(form.name || "");
        setSlug(form.slug || "");
        setDescription(form.description || "");
        setColumnId(form.columnId || "");
        setActive(form.active !== false);
        const nextSys = defaultSys();
        const nextCustoms = [];
        for (const q of form.questions || []) {
          if (q.kind === "title") continue;
          if (q.kind === "custom") {
            nextCustoms.push({
              localId: q.id,
              label: q.label,
              type: q.type || "text",
              optionsText: (() => {
                try {
                  const opts = JSON.parse(q.options || "[]");
                  return Array.isArray(opts) ? opts.join(", ") : "";
                } catch {
                  return "";
                }
              })(),
              required: !!q.required,
            });
          } else if (nextSys[q.kind]) {
            nextSys[q.kind] = { on: true, label: q.label, required: !!q.required };
          }
        }
        setSys(nextSys);
        setCustoms(nextCustoms);
      } else {
        setBoardId(initialBoard?.id || boards[0]?.id || "");
        setName("");
        setSlug("");
        setDescription("");
        setColumnId("");
        setActive(true);
        setSys(defaultSys());
        setCustoms([]);
      }
    })();
  }, [open, form, initialBoard, boards]);

  // Load columns when the chosen board changes (create mode; edit loads with form)
  useEffect(() => {
    if (!open || !boardId || form) return;
    let cancelled = false;
    (async () => {
      await Promise.resolve(); // yield so setState is not synchronous within the effect
      if (cancelled) return;
      setColumns([]);
      setColumnId("");
      fetch(`/api/boards/${boardId}/columns`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (!cancelled && d?.columns) setColumns(d.columns);
        })
        .catch(() => {});
    })();
    return () => {
      cancelled = true;
    };
  }, [open, boardId, form]);

  // In edit mode, columns come from the form detail fetch done by the page
  useEffect(() => {
    if (!open || !form) return;
    let cancelled = false;
    fetch(`/api/forms/${form.id}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!cancelled && d?.columns) {
          setColumns(d.columns);
          if (!columnId && d.form?.columnId) setColumnId(d.form.columnId);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, form]);

  function toggleSys(kind, on) {
    setSys((prev) => ({ ...prev, [kind]: { ...prev[kind], on } }));
  }

  function setSysLabel(kind, label) {
    setSys((prev) => ({ ...prev, [kind]: { ...prev[kind], label } }));
  }

  function setSysRequired(kind, required) {
    setSys((prev) => ({ ...prev, [kind]: { ...prev[kind], required } }));
  }

  function addCustom() {
    setCustoms((prev) => [
      ...prev,
      { localId: `new-${Date.now()}`, label: "", type: "text", optionsText: "", required: false },
    ]);
  }

  function updateCustom(localId, patch) {
    setCustoms((prev) => prev.map((c) => (c.localId === localId ? { ...c, ...patch } : c)));
  }

  function removeCustom(localId) {
    setCustoms((prev) => prev.filter((c) => c.localId !== localId));
  }

  function buildQuestions() {
    const qs = [{ kind: "title", label: "Title", required: true }];
    for (const f of SYSTEM_FIELDS) {
      const s = sys[f.kind];
      if (s?.on) qs.push({ kind: f.kind, label: s.label || f.label, required: !!s.required });
    }
    for (const c of customs) {
      if (!c.label.trim()) continue;
      qs.push({
        kind: "custom",
        label: c.label.trim(),
        type: c.type,
        options: c.type === "select" ? c.optionsText.split(",").map((s) => s.trim()).filter(Boolean) : undefined,
        required: !!c.required,
      });
    }
    return qs;
  }

  async function submit() {
    if (!name.trim() || saving) return;
    setSaving(true);
    setError("");
    try {
      const payload = {
        name: name.trim(),
        description: description.trim() || null,
        columnId: columnId || null,
        active,
        questions: buildQuestions(),
        ...(slug.trim() ? { slug: slug.trim() } : {}),
      };
      const res = await fetch(
        isEdit ? `/api/forms/${form.id}` : `/api/boards/${boardId}/forms`,
        {
          method: isEdit ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Something went wrong.");
        setSaving(false);
        return;
      }
      if (!isEdit && data.form?.slug) {
        setCreatedLink(`${window.location.origin}/forms/${data.form.slug}`);
      }
      onSaved?.(data.form);
      if (isEdit) onClose();
      setSaving(false);
    } catch {
      setError("Something went wrong.");
      setSaving(false);
    }
  }

  function copyLink() {
    if (!createdLink) return;
    navigator.clipboard?.writeText(createdLink).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    });
  }

  const inputCls =
    "w-full rounded-lg border border-line bg-card px-3 py-2 text-[13px] text-ink placeholder:text-muted focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15";

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-4 sm:p-6"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            onClick={(e) => e.stopPropagation()}
            className="my-8 w-full max-w-[640px] rounded-xl border border-line bg-card shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <div>
                <h2 className="text-[16px] font-semibold text-ink">{isEdit ? "Edit form" : "New form"}</h2>
                <p className="mt-0.5 text-[12px] text-muted">Submissions become tasks on the board.</p>
              </div>
              <button
                onClick={onClose}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface hover:text-ink"
              >
                <X size={16} />
              </button>
            </div>

            <div className="max-h-[calc(100vh-220px)] overflow-y-auto px-5 py-4">
              {createdLink ? (
                <div className="rounded-lg border border-green-200 bg-green-50 p-4">
                  <p className="text-[13px] font-semibold text-green-800">Your form is ready</p>
                  <p className="mt-1 text-[12px] text-green-700">Share this link — anyone with it can submit.</p>
                  <div className="mt-3 flex items-center gap-2">
                    <div className="flex min-w-0 flex-1 items-center gap-2 rounded-lg border border-green-200 bg-card px-3 py-2">
                      <Link2 size={14} className="shrink-0 text-muted" />
                      <span className="truncate text-[12px] text-ink">{createdLink}</span>
                    </div>
                    <button
                      onClick={copyLink}
                      className="flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-brand px-3 text-[12px] font-semibold text-white transition-colors hover:bg-blue-700"
                    >
                      {copied ? <Check size={14} /> : null}
                      {copied ? "Copied" : "Copy"}
                    </button>
                  </div>
                  <button
                    onClick={onClose}
                    className="mt-4 w-full rounded-lg border border-line py-2 text-[13px] font-medium text-ink transition-colors hover:bg-surface"
                  >
                    Done
                  </button>
                </div>
              ) : (
                <>
                  {/* Board */}
                  {!isEdit && (
                    <div className="mb-4">
                      <label className="mb-1.5 block text-[12px] font-medium text-ink">Project</label>
                      <Dropdown
                        value={boardId}
                        onChange={setBoardId}
                        placeholder="Select a project"
                        options={boards.map((b) => ({
                          value: b.id,
                          label: b.emoji ? `${b.emoji} ${b.name}` : b.name,
                        }))}
                      />
                    </div>
                  )}

                  {/* Name + slug */}
                  <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-[12px] font-medium text-ink">Form name</label>
                      <input
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Bug Report"
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-[12px] font-medium text-ink">Link (optional)</label>
                      <input
                        value={slug}
                        onChange={(e) => setSlug(e.target.value)}
                        placeholder="auto from name"
                        className={inputCls}
                      />
                    </div>
                  </div>

                  {/* Description */}
                  <div className="mb-4">
                    <label className="mb-1.5 block text-[12px] font-medium text-ink">Intro message (optional)</label>
                    <textarea
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Fill this out to report a bug…"
                      rows={2}
                      className={inputCls + " resize-none"}
                    />
                  </div>

                  {/* Target column */}
                  <div className="mb-5">
                    <label className="mb-1.5 block text-[12px] font-medium text-ink">
                      Submissions land in
                    </label>
                    <Dropdown
                      value={columnId}
                      onChange={setColumnId}
                      placeholder={columns.length > 0 ? `${columns[0].name} (first column)` : "First column"}
                      options={columns.map((c) => ({ value: c.id, label: c.name, color: c.color }))}
                    />
                  </div>

                  {/* Active toggle */}
                  <div className="mb-5 flex items-center justify-between rounded-lg border border-line px-3 py-2.5">
                    <div>
                      <p className="text-[13px] font-medium text-ink">Accepting responses</p>
                      <p className="text-[11px] text-muted">Turn off to pause without deleting the form.</p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={active}
                      onClick={() => setActive(!active)}
                      className={`relative h-6 w-11 rounded-full transition-colors ${active ? "bg-brand" : "bg-[#D1D5DB] dark:bg-[#2e2e2e]"}`}
                    >
                      <span
                        className={`absolute top-0.5 h-5 w-5 rounded-full bg-card shadow transition-all ${active ? "left-[22px]" : "left-0.5"}`}
                      />
                    </button>
                  </div>

                  {/* Questions */}
                  <p className="mb-2 text-[12px] font-semibold uppercase tracking-wider text-muted">Questions</p>

                  {/* Title (locked) */}
                  <div className="mb-2 flex items-center gap-2.5 rounded-lg border border-line bg-surface/50 px-3 py-2.5">
                    <GripVertical size={14} className="shrink-0 text-[#C4C8CF]" />
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-medium text-ink">Title</p>
                      <p className="text-[11px] text-muted">Required — becomes the task title</p>
                    </div>
                    <span className="rounded-full bg-brand/10 px-2 py-0.5 text-[10px] font-semibold text-brand">
                      Always on
                    </span>
                  </div>

                  {/* System fields */}
                  {SYSTEM_FIELDS.map((f) => {
                    const s = sys[f.kind];
                    return (
                      <div key={f.kind} className="mb-2 rounded-lg border border-line px-3 py-2.5">
                        <div className="flex items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={!!s?.on}
                            onChange={(e) => toggleSys(f.kind, e.target.checked)}
                            className="h-4 w-4 rounded border-strong text-brand accent-brand"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-[13px] font-medium text-ink">{f.label}</p>
                            <p className="text-[11px] text-muted">{f.hint}</p>
                          </div>
                        </div>
                        {s?.on && (
                          <div className="mt-2.5 flex items-center gap-2 pl-7">
                            <input
                              value={s.label}
                              onChange={(e) => setSysLabel(f.kind, e.target.value)}
                              className="min-w-0 flex-1 rounded-md border border-line px-2.5 py-1.5 text-[12px] text-ink focus:border-brand focus:outline-none"
                            />
                            <label className="flex shrink-0 cursor-pointer items-center gap-1.5 text-[11px] text-muted">
                              <input
                                type="checkbox"
                                checked={!!s.required}
                                onChange={(e) => setSysRequired(f.kind, e.target.checked)}
                                className="h-3.5 w-3.5 rounded border-strong accent-brand"
                              />
                              Required
                            </label>
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {/* Custom questions */}
                  {customs.map((c) => (
                    <div key={c.localId} className="mb-2 rounded-lg border border-line px-3 py-2.5">
                      <div className="flex items-center gap-2">
                        <GripVertical size={14} className="shrink-0 text-[#C4C8CF]" />
                        <input
                          value={c.label}
                          onChange={(e) => updateCustom(c.localId, { label: e.target.value })}
                          placeholder="Question…"
                          className="min-w-0 flex-1 rounded-md border border-line px-2.5 py-1.5 text-[12px] text-ink placeholder:text-muted focus:border-brand focus:outline-none"
                        />
                        <Dropdown
                          value={c.type}
                          onChange={(v) => updateCustom(c.localId, { type: v })}
                          options={CUSTOM_TYPES.map((t) => ({ value: t.value, label: t.label }))}
                          className="w-[150px] shrink-0"
                          buttonClassName="!px-2.5 !py-1.5 !text-[12px]"
                        />
                        <label className="flex shrink-0 cursor-pointer items-center gap-1 text-[11px] text-muted">
                          <input
                            type="checkbox"
                            checked={c.required}
                            onChange={(e) => updateCustom(c.localId, { required: e.target.checked })}
                            className="h-3.5 w-3.5 rounded border-strong accent-brand"
                          />
                          Req
                        </label>
                        <button
                          onClick={() => removeCustom(c.localId)}
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted transition-colors hover:bg-red-50 hover:text-red-500"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                      {c.type === "select" && (
                        <input
                          value={c.optionsText}
                          onChange={(e) => updateCustom(c.localId, { optionsText: e.target.value })}
                          placeholder="Options, comma separated (e.g. Safari, Chrome, Firefox)"
                          className="mt-2 ml-7 w-[calc(100%-28px)] rounded-md border border-line px-2.5 py-1.5 text-[12px] text-ink placeholder:text-muted focus:border-brand focus:outline-none"
                        />
                      )}
                    </div>
                  ))}

                  <button
                    onClick={addCustom}
                    className="mt-1 flex items-center gap-1.5 rounded-lg border border-dashed border-strong px-3 py-2 text-[12px] font-medium text-muted transition-colors hover:border-brand hover:text-brand"
                  >
                    <Plus size={13} />
                    Add custom question
                  </button>

                  {error && (
                    <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-[12px] font-medium text-red-600">
                      {error}
                    </p>
                  )}
                </>
              )}
            </div>

            {!createdLink && (
              <div className="flex items-center justify-end gap-2 border-t border-line px-5 py-3.5">
                <button
                  onClick={onClose}
                  className="rounded-lg border border-line px-4 py-2 text-[13px] font-medium text-ink transition-colors hover:bg-surface"
                >
                  Cancel
                </button>
                <button
                  onClick={submit}
                  disabled={!name.trim() || saving || (!isEdit && !boardId)}
                  className="flex items-center gap-1.5 rounded-lg bg-brand px-4 py-2 text-[13px] font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
                >
                  {saving && <Loader2 size={14} className="animate-spin" />}
                  {saving ? "Saving…" : isEdit ? "Save changes" : "Create form"}
                </button>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
