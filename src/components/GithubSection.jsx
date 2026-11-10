import { GitPullRequest, GitMerge, GitBranch, CircleDot } from "lucide-react";
import Reveal from "./Reveal";

const steps = [
  {
    icon: GitPullRequest,
    title: "Link a PR",
    body: "Paste a GitHub pull request URL into any task. Relay fetches the status and shows it right on the card.",
  },
  {
    icon: CircleDot,
    title: "Status stays in sync",
    body: "Open, merged, closed. The pill on your card updates automatically. No more stale boards.",
  },
  {
    icon: GitMerge,
    title: "Auto-move on merge",
    body: "When the PR merges, the card moves to Done. The board keeps itself honest.",
  },
];

export default function GithubSection() {
  return (
    <section id="github" className="bg-surface py-20 lg:py-28">
      <div className="mx-auto w-full max-w-[1200px] px-6">
        <div className="grid items-center gap-14 lg:grid-cols-2 lg:gap-20">
          {/* Left: copy */}
          <div>
            <Reveal>
              <p className="text-[13px] font-semibold uppercase tracking-[0.08em] text-brand">
                GitHub Integration
              </p>
              <h2 className="mt-3 text-[32px] font-bold leading-tight tracking-[-0.01em] text-ink lg:text-[40px]">
                Link PRs.
                <br />
                Auto-move cards.
              </h2>
              <p className="mt-4 max-w-[480px] text-[16px] leading-7 text-muted">
                Connect a pull request to any task and watch the board keep
                itself up to date. No more manually dragging cards after you ship.
              </p>
            </Reveal>

            <div className="mt-10 flex flex-col gap-6">
              {steps.map((step, i) => (
                <Reveal key={step.title} delay={0.1 + i * 0.08}>
                  <div className="flex gap-4">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-card text-brand shadow-[0_1px_2px_rgba(0,0,0,0.06)]">
                      <step.icon size={18} />
                    </span>
                    <div>
                      <h3 className="text-[15px] font-bold text-ink">
                        {step.title}
                      </h3>
                      <p className="mt-1 max-w-[400px] text-[14px] leading-6 text-muted">
                        {step.body}
                      </p>
                    </div>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>

          {/* Right: visual mockup */}
          <Reveal delay={0.15}>
            <div className="relative">
              {/* Flow label */}
              <div className="mb-4 flex items-center gap-2 text-[13px] text-muted">
                <GitBranch size={14} />
                <span className="font-mono text-[12px]">feature/dashboard-ui</span>
              </div>

              {/* Task card with GitHub link */}
              <div className="rounded-2xl border border-line bg-card p-5 shadow-[0_8px_30px_rgba(0,0,0,0.06)]">
                <div className="flex items-start justify-between">
                  <p className="text-[15px] font-semibold text-ink">
                    Review dashboard design
                  </p>
                  <span className="rounded-full bg-purple-50 px-2.5 py-0.5 text-[11px] font-medium text-purple-600">
                    Review
                  </span>
                </div>

                {/* GitHub PR row */}
                <div className="mt-4 flex items-center gap-3 rounded-xl bg-surface px-3.5 py-3">
                  <GitPullRequest size={16} className="shrink-0 text-[#16A34A]" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-medium text-ink">
                      #42 Redesign dashboard layout
                    </p>
                    <p className="text-[11px] text-muted">
                      acme/relay · opened by ana
                    </p>
                  </div>
                  <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-green-50 px-2.5 py-1 text-[11px] font-semibold text-green-700">
                    <GitMerge size={12} />
                    Merged
                  </span>
                </div>

                {/* Auto-move indicator */}
                <div className="mt-4 flex items-center gap-3 border-t border-line pt-4">
                  <span className="rounded-full bg-column px-3 py-1 text-[12px] font-medium text-muted">
                    Review
                  </span>
                  <svg width="20" height="12" viewBox="0 0 20 12" fill="none">
                    <path d="M1 6h16m0 0l-4-4m4 4l-4 4" stroke="#9CA3AF" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  <span className="rounded-full bg-green-50 px-3 py-1 text-[12px] font-semibold text-green-700">
                    Done
                  </span>
                  <span className="ml-auto text-[11px] text-muted">
                    moved automatically
                  </span>
                </div>
              </div>

              {/* Second card peeking behind */}
              <div className="absolute -bottom-4 -right-4 -z-10 hidden w-[90%] rounded-2xl border border-line bg-card p-4 opacity-60 shadow-[0_4px_16px_rgba(0,0,0,0.04)] lg:block">
                <div className="flex items-center gap-3">
                  <GitPullRequest size={14} className="text-[#2563EB]" />
                  <span className="text-[12px] text-muted">#43 Add keyboard shortcuts</span>
                  <span className="ml-auto rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-medium text-blue-600">
                    Open
                  </span>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
