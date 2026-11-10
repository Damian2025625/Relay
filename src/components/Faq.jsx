"use client";

import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Minus, Plus } from "lucide-react";
import Reveal from "./Reveal";

const faqs = [
  {
    q: "What is Relay?",
    a: "Relay is a real-time task board for teams. Create, assign, and track work on a live kanban board. Every change syncs instantly for everyone, with multiplayer cursors built in.",
  },
  {
    q: "Is Relay free?",
    a: "Yes, Relay is free for up to 3 projects with unlimited teammates. Paid plans add unlimited projects, roles, and priority support when you're ready.",
  },
  {
    q: "How is Relay different from Trello or Jira?",
    a: "Relay is built multiplayer-first: live cursors, instant card moves, and keyboard-first flows with zero loading spinners. No plugins, no configuration marathon. Open a board and work.",
  },
  {
    q: "Do my teammates need an account?",
    a: "You can invite teammates by email, or share a board link with view-only access. A free account takes about ten seconds. No credit card required.",
  },
  {
    q: "Can I use Relay on mobile?",
    a: "Yes. The mobile view keeps the essentials: stats, your columns as pills, and full-width task cards. You can check and update work from anywhere.",
  },
];

export default function Faq() {
  const [open, setOpen] = useState(null);
  const reduce = useReducedMotion();

  return (
    <section id="faq" className="bg-card py-20 lg:py-28">
      <div className="mx-auto w-full max-w-[1200px] px-6">
        <Reveal className="text-center">
          <p className="text-[13px] font-semibold uppercase tracking-[0.08em] text-brand">
            FAQ
          </p>
          <h2 className="mt-3 text-[32px] font-bold leading-tight tracking-[-0.01em] text-ink lg:text-[40px]">
            Questions, answered.
          </h2>
        </Reveal>

        <Reveal delay={0.1} className="mx-auto mt-12 max-w-[800px]">
          <div className="flex flex-col gap-3">
            {faqs.map((faq, i) => {
              const isOpen = open === i;
              return (
                <div key={faq.q} className="overflow-hidden rounded-xl border border-line bg-card">
                  <button
                    type="button"
                    onClick={() => setOpen(isOpen ? null : i)}
                    aria-expanded={isOpen}
                    className="flex w-full items-center justify-between px-6 py-5 text-left"
                  >
                    <span className="text-[16px] font-semibold text-ink">
                      {faq.q}
                    </span>
                    <motion.span
                      animate={{ rotate: isOpen ? 180 : 0 }}
                      transition={{ duration: 0.25, ease: "easeInOut" }}
                      className="shrink-0"
                    >
                      {isOpen ? (
                        <Minus size={20} className="text-muted" />
                      ) : (
                        <Plus size={20} className="text-muted" />
                      )}
                    </motion.span>
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={reduce ? false : { height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={reduce ? undefined : { height: 0, opacity: 0 }}
                        transition={{
                          height: { duration: 0.3, ease: [0.4, 0, 0.2, 1] },
                          opacity: { duration: 0.2, delay: reduce ? 0 : 0.05 },
                        }}
                      >
                        <p className="px-6 pb-5 text-[15px] leading-6 text-muted">
                          {faq.a}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </Reveal>
      </div>
    </section>
  );
}
