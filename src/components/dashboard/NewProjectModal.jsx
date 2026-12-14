"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, X, Loader2, UploadCloud, Sparkles, ArrowRight, CheckCircle2 } from "lucide-react";

const FALLBACK_COLORS = ["#2563EB", "#16A34A", "#D97706", "#DC2626", "#7C3AED", "#0891B2", "#DB2777", "#65A30D"];

const DEFAULT_COLUMNS = [
  { name: "To Do", color: "#6B7280" },
  { name: "In Progress", color: "#2563EB" },
  { name: "Done", color: "#16A34A" },
  { name: "Backlog", color: "#D97706" },
];

const PROMPT_SUGGESTIONS = [
  "Mobile App Redesign (Design, Dev, QA, Launch)",
  "SaaS Marketing Campaign & Content Pipeline",
  "Engineering Bug Tracker with Severity Levels",
  "Customer Onboarding & Product Activation Flow",
];

export default function NewProjectModal({
  open,
  onClose,
  onCreate,
  creating,
  workspaceId,
  onOpenImport,
}) {
  const router = useRouter();
  const [tab, setTab] = useState("ai"); // "ai" | "manual"
  const [name, setName] = useState("");
  const [cols, setCols] = useState(DEFAULT_COLUMNS);
  const [newCol, setNewCol] = useState("");
  const inputRef = useRef(null);

  // AI Generation State
  const [prompt, setPrompt] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState("");
  const [generatedPlan, setGeneratedPlan] = useState(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await Promise.resolve(); // yield so setState is not synchronous within the effect
      if (cancelled) return;
      if (open) {
        setName("");
        setCols(DEFAULT_COLUMNS);
        setNewCol("");
        setPrompt("");
        setAiError("");
        setGeneratedPlan(null);
        setTab("ai");
      }
    })();
    return () => { cancelled = true; };
  }, [open]);

  function removeCol(i) {
    setCols((prev) => prev.filter((_, idx) => idx !== i));
  }

  function addCol() {
    const trimmed = newCol.trim();
    if (!trimmed) return;
    setCols((prev) => {
      if (prev.some((c) => c.name.toLowerCase() === trimmed.toLowerCase())) return prev;
      return [...prev, { name: trimmed, color: FALLBACK_COLORS[prev.length % FALLBACK_COLORS.length] }];
    });
    setNewCol("");
    inputRef.current?.focus();
  }

  function submitManual() {
    if (!name.trim() || creating) return;
    onCreate(name.trim(), cols.map((c) => ({ name: c.name, color: c.color })));
  }

  async function handleGenerateAI(autoCreate = false) {
    if (!prompt.trim() || aiLoading) return;
    setAiLoading(true);
    setAiError("");

    try {
      const res = await fetch("/api/ai/project", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: prompt.trim(),
          workspaceId,
          create: autoCreate,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to generate project with AI.");
      }

      if (autoCreate && data.board?.id) {
        onClose();
        window.dispatchEvent(new Event("boards:refresh"));
        router.push(`/dashboard?b=${data.board.id}`);
        return;
      }

      if (data.plan) {
        setGeneratedPlan(data.plan);
      }
    } catch (err) {
      console.error("AI Project Generation error:", err);
      setAiError(err.message || "Failed to generate project.");
    } finally {
      setAiLoading(false);
    }
  }

  function acceptPlanInManual() {
    if (!generatedPlan) return;
    setName(generatedPlan.name || "");
    if (Array.isArray(generatedPlan.columns) && generatedPlan.columns.length > 0) {
      setCols(
        generatedPlan.columns.map((c, i) => ({
          name: c.name,
          color: FALLBACK_COLORS[i % FALLBACK_COLORS.length],
        }))
      );
    }
    setTab("manual");
  }

  return (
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
            className="relative flex w-full max-w-[500px] max-h-[calc(100dvh-2rem)] sm:max-h-[calc(100dvh-3rem)] flex-col rounded-2xl border border-line bg-card shadow-[0_24px_48px_-12px_rgba(0,0,0,0.18)] my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="relative z-20 flex-shrink-0 rounded-t-2xl border-b border-line bg-gradient-to-b from-[#F8FAFF] to-white dark:from-[#080808] dark:to-black px-6 pt-5 pb-4">
              <button
                onClick={onClose}
                className="absolute right-4 top-4 flex h-7 w-7 items-center justify-center rounded-md text-muted transition-colors hover:bg-surface hover:text-ink"
              >
                <X size={16} />
              </button>
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-tr from-brand to-indigo-500 text-[18px] font-bold text-white shadow-[0_4px_12px_rgba(37,99,235,0.25)]">
                  {tab === "ai" ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src="/images/relay-assistant-emblem.png" alt="Relay Assistant" className="h-7 w-7 object-contain" />
                  ) : (
                    (name.trim() || "N").charAt(0).toUpperCase()
                  )}
                </span>
                <div>
                  <h2 className="text-[17px] font-bold tracking-[-0.01em] text-ink">New Project</h2>
                  <p className="mt-0.5 text-[12px] text-muted">Create a Kanban board manually or let AI architect it.</p>
                </div>
              </div>

              {/* Tabs */}
              <div className="mt-4 flex rounded-lg border border-line bg-surface/50 p-1">
                <button
                  type="button"
                  onClick={() => setTab("ai")}
                  className={`flex flex-1 items-center justify-center gap-1.5 rounded-md py-1.5 text-[12px] font-semibold transition-all ${
                    tab === "ai"
                      ? "bg-card text-brand shadow-sm"
                      : "text-muted hover:text-ink"
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/images/relay-assistant-emblem.png" alt="Relay Assistant" className="h-4.5 w-4.5 object-contain" />
                  Generate with AI
                </button>
                <button
                  type="button"
                  onClick={() => setTab("manual")}
                  className={`flex flex-1 items-center justify-center gap-1.5 rounded-md py-1.5 text-[12px] font-semibold transition-all ${
                    tab === "manual"
                      ? "bg-card text-ink shadow-sm"
                      : "text-muted hover:text-ink"
                  }`}
                >
                  Manual setup
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="relative z-10 flex-1 overflow-y-auto px-6 py-5">
              {tab === "ai" ? (
                <div>
                  <label htmlFor="ai-project-prompt" className="block text-[12px] font-semibold uppercase tracking-wide text-muted">
                    Describe your project or goal
                  </label>
                  <textarea
                    id="ai-project-prompt"
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    rows={3}
                    placeholder="e.g. Design and launch a mobile banking onboarding flow with KYC, account creation, and user testing..."
                    className="mt-2 w-full resize-none rounded-xl border border-input bg-card p-3 text-[13px] leading-relaxed text-ink placeholder:text-faint focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/10"
                    autoFocus
                  />

                  {/* Suggestion Pills */}
                  <div className="mt-3">
                    <p className="text-[11px] font-medium text-muted">Need inspiration? Try:</p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {PROMPT_SUGGESTIONS.map((s, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setPrompt(s)}
                          className="rounded-full border border-line bg-surface px-2.5 py-1 text-[11px] text-muted transition-colors hover:border-brand hover:text-brand"
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>

                  {aiError && (
                    <div className="mt-4 rounded-lg bg-red-50 dark:bg-red-950/30 p-3 text-[12px] text-red-600 dark:text-red-400 border border-red-200 dark:border-red-900/50">
                      {aiError}
                    </div>
                  )}

                  {/* Generated Plan Preview */}
                  {generatedPlan && (
                    <motion.div
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="mt-4 rounded-xl border border-brand/20 bg-brand/[0.03] p-4"
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-[18px]">{generatedPlan.emoji || "🚀"}</span>
                        <h3 className="text-[15px] font-bold text-ink">{generatedPlan.name}</h3>
                      </div>
                      {generatedPlan.description && (
                        <p className="mt-1 text-[12px] text-muted leading-normal">{generatedPlan.description}</p>
                      )}

                      <div className="mt-3">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Columns</p>
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {generatedPlan.columns?.map((c, i) => (
                            <span key={i} className="rounded-md border border-line bg-card px-2 py-0.5 text-[11px] font-medium text-ink">
                              {c.name}
                            </span>
                          ))}
                        </div>
                      </div>

                      {Array.isArray(generatedPlan.tasks) && generatedPlan.tasks.length > 0 && (
                        <div className="mt-3 border-t border-brand/10 pt-2.5 flex items-center justify-between text-[12px] text-muted">
                          <span className="flex items-center gap-1 font-medium text-brand">
                            <CheckCircle2 size={13} />
                            {generatedPlan.tasks.length} starter tasks generated
                          </span>
                          <button
                            type="button"
                            onClick={acceptPlanInManual}
                            className="text-[11px] text-muted hover:text-ink underline"
                          >
                            Customize in manual mode &rarr;
                          </button>
                        </div>
                      )}
                    </motion.div>
                  )}
                </div>
              ) : (
                <div>
                  <label htmlFor="new-project-name" className="block text-[12px] font-semibold uppercase tracking-wide text-muted">
                    Project name
                  </label>
                  <input
                    id="new-project-name"
                    type="text"
                    placeholder="e.g. Q4 Marketing Sprint"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter") submitManual(); }}
                    className="mt-2 w-full rounded-lg border border-input bg-card px-3.5 py-2.5 text-[14px] text-ink placeholder:text-faint focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/10"
                    autoFocus
                  />

                  <label className="mt-5 block text-[12px] font-semibold uppercase tracking-wide text-muted">
                    Columns
                  </label>

                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {cols.map((col, i) => (
                      <span
                        key={`${col.name}-${i}`}
                        className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface py-1 pl-2 pr-1 text-[12px] font-medium text-ink"
                      >
                        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: col.color }} />
                        {col.name}
                        <button
                          type="button"
                          onClick={() => removeCol(i)}
                          className="flex h-4 w-4 items-center justify-center rounded text-muted transition-colors hover:bg-[#E5E7EB] dark:hover:bg-[#1a1a1a] hover:text-ink"
                        >
                          <X size={11} />
                        </button>
                      </span>
                    ))}
                  </div>

                  <div className="mt-2.5 flex gap-2">
                    <input
                      ref={inputRef}
                      type="text"
                      placeholder="Add a column..."
                      value={newCol}
                      onChange={(e) => setNewCol(e.target.value)}
                      onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addCol(); } }}
                      className="flex-1 rounded-lg border border-input bg-card px-3 py-2 text-[13px] text-ink placeholder:text-faint focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/10"
                    />
                    <button
                      type="button"
                      onClick={addCol}
                      disabled={!newCol.trim()}
                      className="flex items-center gap-1.5 rounded-lg border border-line bg-card px-3 py-2 text-[13px] font-medium text-ink transition-colors hover:bg-surface disabled:opacity-40"
                    >
                      <Plus size={14} />
                      Add
                    </button>
                  </div>

                  {onOpenImport && (
                    <div className="mt-5 border-t border-line/60 pt-3.5 text-center">
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenImport();
                        }}
                        className="inline-flex items-center gap-1.5 text-[12px] font-medium text-brand transition-colors hover:underline"
                      >
                        <UploadCloud size={14} />
                        Already have a board? Import from Trello, Jira, Asana, or CSV
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="relative z-20 flex-shrink-0 flex items-center justify-end gap-2.5 rounded-b-2xl border-t border-line bg-surface px-6 py-4">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg px-4 py-2 text-[13px] font-medium text-muted transition-colors hover:bg-card hover:text-ink"
              >
                Cancel
              </button>

              {tab === "ai" ? (
                generatedPlan ? (
                  <button
                    type="button"
                    onClick={() => handleGenerateAI(true)}
                    disabled={aiLoading}
                    className="flex items-center gap-2 rounded-lg bg-brand px-5 py-2 text-[13px] font-semibold text-white shadow-sm transition-all hover:bg-blue-700 disabled:opacity-40"
                  >
                    {aiLoading ? (
                      <>
                        <Loader2 size={15} className="animate-spin" />
                        Creating Project...
                      </>
                    ) : (
                      <>
                        <ArrowRight size={15} />
                        Create This Board
                      </>
                    )}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleGenerateAI(false)}
                    disabled={!prompt.trim() || aiLoading}
                    className="flex items-center gap-2 rounded-lg bg-gradient-to-r from-brand to-indigo-600 px-5 py-2 text-[13px] font-semibold text-white shadow-sm transition-all hover:opacity-95 disabled:opacity-40"
                  >
                    {aiLoading ? (
                      <>
                        <Loader2 size={15} className="animate-spin" />
                        Architecting with AI...
                      </>
                    ) : (
                      <>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src="/images/relay-assistant-emblem.png" alt="Relay Assistant" className="h-4 w-4 object-contain brightness-0 invert" />
                        Generate with AI
                      </>
                    )}
                  </button>
                )
              ) : (
                <button
                  type="button"
                  onClick={submitManual}
                  disabled={!name.trim() || creating}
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
                      Create project
                    </>
                  )}
                </button>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
