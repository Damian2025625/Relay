"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  Sparkles,
  Send,
  Loader2,
  Trash2,
  Bot,
  User as UserIcon,
  HelpCircle,
  ChevronRight,
  Maximize2,
  Minimize2,
} from "lucide-react";
import Markdown from "./Markdown";

// Dynamically import the Orb component (canvas-based, client only)
const Orb = dynamic(() => import("@yogesharc/thinking-orbs").then((m) => m.Orb), {
  ssr: false,
  loading: () => <Loader2 size={20} className="animate-spin text-brand" />,
});

const STARTER_PROMPTS = [
  "What tasks are currently due or overdue?",
  "Analyze this project board and identify any bottlenecks",
  "Draft a standup update of what's in progress",
  "Help me break down our sprint goals into actionable steps",
];

export default function AIChatModal({
  open,
  onClose,
  user,
  workspaceId,
  workspaceName,
  boardId,
  boardName,
}) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const scrollRef = useRef(null);
  const inputRef = useRef(null);

  // Auto scroll to bottom of messages
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading]);

  // Focus input when opened
  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 150);
    }
  }, [open]);

  // Handle send message
  async function handleSend(textToSend = null) {
    const text = (textToSend || input).trim();
    if (!text || loading) return;

    const userMessage = { role: "user", content: text };
    const updatedMessages = [...messages, userMessage];

    setMessages(updatedMessages);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: updatedMessages,
          workspaceId,
          boardId,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to reach AI");
      }

      setMessages((prev) => [...prev, { role: "assistant", content: data.reply }]);
    } catch (err) {
      console.error("AI chat error:", err);
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: `⚠️ **Error:** ${err.message || "Could not complete request. Please check your API key."}`,
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function handleKeyDown(e) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }

  function clearChat() {
    setMessages([]);
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-end sm:justify-end sm:p-4 bg-black/30 backdrop-blur-[2px]"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className={`relative flex flex-col bg-card border border-line shadow-2xl overflow-hidden transition-all duration-200 ${
              expanded
                ? "w-full h-full sm:w-[720px] sm:h-[85vh] sm:rounded-2xl"
                : "w-full h-[90dvh] max-h-[90dvh] sm:w-[480px] sm:h-[640px] sm:rounded-2xl rounded-t-2xl"
            }`}
          >
            {/* Header */}
            <div className="flex shrink-0 items-center justify-between border-b border-line bg-gradient-to-r from-brand/[0.04] via-indigo-500/[0.03] to-surface px-4 py-3 sm:px-5">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-tr from-brand/10 to-indigo-500/10 p-0.5 shadow-sm">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/images/relay-assistant-emblem.png" alt="Relay Assistant" className="h-full w-full object-contain" />
                </span>
                <div>
                  <div className="flex items-center gap-1.5">
                    <h2 className="text-[14px] font-bold text-ink">Relay AI</h2>
                    <span className="rounded-full bg-brand/10 px-1.5 py-0.2 text-[9px] font-semibold text-brand">
                      Assistant
                    </span>
                  </div>
                  <p className="text-[11px] text-muted truncate max-w-[200px] sm:max-w-[260px]">
                    {boardName ? `Board: ${boardName}` : workspaceName || "Workspace"}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1">
                {messages.length > 0 && (
                  <button
                    type="button"
                    onClick={clearChat}
                    title="Clear conversation"
                    className="flex h-7 w-7 items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface hover:text-ink"
                  >
                    <Trash2 size={14} />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setExpanded(!expanded)}
                  title={expanded ? "Restore size" : "Expand"}
                  className="hidden sm:flex h-7 w-7 items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface hover:text-ink"
                >
                  {expanded ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  title="Close"
                  className="flex h-7 w-7 items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface hover:text-ink"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            {/* Message Area */}
            <div
              ref={scrollRef}
              className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4"
            >
              {messages.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-center py-8">
                  <span className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-tr from-brand/10 to-indigo-500/10 p-1 shadow-md mb-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src="/images/relay-assistant-emblem.png" alt="Relay Assistant" className="h-full w-full object-contain" />
                  </span>
                  <h3 className="text-[16px] font-bold text-ink">
                    Hello, {user?.name?.split(" ")[0] || "there"}!
                  </h3>
                  <p className="mt-1 text-[13px] text-muted max-w-[320px]">
                    I am connected to your live boards and tasks. Ask me anything or try one of these:
                  </p>

                  <div className="mt-5 w-full space-y-2">
                    {STARTER_PROMPTS.map((promptText, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => handleSend(promptText)}
                        className="flex w-full items-center justify-between gap-2 rounded-xl border border-line bg-card p-2.5 text-left text-[12px] text-ink transition-colors hover:border-brand/40 hover:bg-surface/80"
                      >
                        <span className="flex-1">{promptText}</span>
                        <ChevronRight size={14} className="shrink-0 text-muted" />
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                messages.map((m, idx) => {
                  const isUser = m.role === "user";
                  return (
                    <div
                      key={idx}
                      className={`flex items-start gap-2.5 ${isUser ? "flex-row-reverse" : "flex-row"}`}
                    >
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-bold overflow-hidden ${
                          isUser
                            ? "bg-brand text-white"
                            : "bg-surface border border-line p-0.5"
                        }`}
                      >
                        {isUser ? (
                          user?.name?.charAt(0)?.toUpperCase() || <UserIcon size={13} />
                        ) : (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src="/images/relay-assistant-emblem.png" alt="Relay Assistant" className="h-full w-full object-contain" />
                        )}
                      </span>

                      <div
                        className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed shadow-sm ${
                          isUser
                            ? "bg-brand text-white rounded-tr-sm"
                            : "bg-surface border border-line text-ink rounded-tl-sm"
                        }`}
                      >
                        {isUser ? (
                          <p className="whitespace-pre-wrap">{m.content}</p>
                        ) : (
                          <div className="prose prose-sm dark:prose-invert max-w-none text-[13px] leading-relaxed">
                            <Markdown content={m.content} />
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              )}

              {loading && (
                <div className="flex items-start gap-2.5">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full overflow-hidden bg-surface border border-line p-0.5">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src="/images/relay-assistant-emblem.png" alt="Relay Assistant" className="h-full w-full object-contain" />
                  </span>
                  <div className="flex items-center gap-2.5 rounded-2xl bg-surface border border-line px-3.5 py-2.5 text-[12px] text-muted rounded-tl-sm">
                    <Orb state="reasoning" size={24} speed={1} className="text-brand" />
                    <span className="text-[12.5px] font-medium text-muted">Relay AI is thinking…</span>
                  </div>
                </div>
              )}
            </div>

            {/* Input Bar */}
            <div className="shrink-0 border-t border-line bg-card p-3 sm:p-4 pb-[max(0.75rem,calc(env(safe-area-inset-bottom)+0.5rem))]">
              <div className="relative flex items-end gap-2 rounded-xl border border-input bg-surface p-2 focus-within:border-brand focus-within:ring-4 focus-within:ring-brand/10">
                <textarea
                  ref={inputRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  rows={1}
                  placeholder="Ask anything about your tasks, projects, or goals..."
                  className="max-h-32 flex-1 resize-none bg-transparent px-1 py-1 text-[13px] leading-5 text-ink placeholder:text-faint focus:outline-none"
                  style={{ minHeight: "24px" }}
                />

                <button
                  type="button"
                  onClick={() => handleSend()}
                  disabled={!input.trim() || loading}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand text-white transition-opacity hover:opacity-90 disabled:opacity-30"
                  title="Send message"
                >
                  <Send size={14} />
                </button>
              </div>

              <div className="mt-1.5 flex items-center justify-between px-1 text-[10px] text-muted">
                <span>Enter to send &bull; Shift + Enter for newline</span>
                <span className="hidden sm:inline">Context: Live board & tasks</span>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

