import { GitPullRequest, GitMerge, ArrowUpRight, Bell, CalendarDays, Link2 } from "lucide-react";
import Reveal from "./Reveal";

function GithubLogo() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className="h-6 w-6">
      <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2z" />
    </svg>
  );
}

function FigmaLogo() {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6">
      <path d="M8 24c2.208 0 4-1.792 4-4v-4H8c-2.208 0-4 1.792-4 4s1.792 4 4 4z" fill="#0ACF83" />
      <path d="M4 12c0-2.208 1.792-4 4-4h4v8H8c-2.208 0-4-1.792-4-4z" fill="#A259FF" />
      <path d="M4 4c0-2.208 1.792-4 4-4h4v8H8C5.792 8 4 6.208 4 4z" fill="#F24E1E" />
      <path d="M12 0h4c2.208 0 4 1.792 4 4s-1.792 4-4 4h-4V0z" fill="#FF7262" />
      <path d="M20 12c0 2.208-1.792 4-4 4s-4-1.792-4-4 1.792-4 4-4 4 1.792 4 4z" fill="#1ABCFE" />
    </svg>
  );
}

function SlackLogo() {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6">
      <path d="M5.042 15.165a2.528 2.528 0 0 1-2.52 2.523A2.528 2.528 0 0 1 0 15.165a2.527 2.527 0 0 1 2.522-2.52h2.52v2.52zM6.313 15.165a2.527 2.527 0 0 1 2.521-2.52 2.527 2.527 0 0 1 2.521 2.52v6.313A2.528 2.528 0 0 1 8.834 24a2.528 2.528 0 0 1-2.521-2.522v-6.313zM8.834 5.042a2.528 2.528 0 0 1-2.521-2.52A2.528 2.528 0 0 1 8.834 0a2.528 2.528 0 0 1 2.521 2.522v2.52H8.834zM8.834 6.313a2.528 2.528 0 0 1 2.521 2.521 2.528 2.528 0 0 1-2.521 2.521H2.522A2.528 2.528 0 0 1 0 8.834a2.528 2.528 0 0 1 2.522-2.521h6.312zM18.956 8.834a2.528 2.528 0 0 1 2.522-2.521A2.528 2.528 0 0 1 24 8.834a2.528 2.528 0 0 1-2.522 2.521h-2.522V8.834zM17.688 8.834a2.528 2.528 0 0 1-2.523 2.521 2.527 2.527 0 0 1-2.52-2.521V2.522A2.527 2.527 0 0 1 15.165 0a2.528 2.528 0 0 1 2.523 2.522v6.312zM15.165 18.956a2.528 2.528 0 0 1 2.523 2.522A2.528 2.528 0 0 1 15.165 24a2.527 2.527 0 0 1-2.52-2.522v-2.522h2.52zM15.165 17.688a2.527 2.527 0 0 1-2.52-2.523 2.526 2.526 0 0 1 2.52-2.52h6.313A2.527 2.527 0 0 1 24 15.165a2.528 2.528 0 0 1-2.522 2.523h-6.313z" fill="#611F69" />
    </svg>
  );
}

function GoogleCalendarLogo() {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6">
      <rect x="2" y="2" width="20" height="20" rx="4" fill="#fff" stroke="#DADCE0" strokeWidth="1" />
      <path d="M2 6a4 4 0 0 1 4-4h12a4 4 0 0 1 4 4v2H2V6z" fill="#4285F4" />
      <rect x="2" y="8" width="20" height="14" rx="0" fill="#fff" />
      <path d="M2 8h20v0a0 0 0 0 1 0 0v0H2z" fill="#fff" />
      <text x="12" y="19" textAnchor="middle" fontSize="10" fontWeight="bold" fill="#4285F4">31</text>
    </svg>
  );
}

function LinearLogo() {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6">
      <rect width="24" height="24" rx="5" fill="#5E6AD2" />
      <path d="M4.5 14.5L14.5 4.5C15.5 5.2 19 8 19 12C19 16 15.5 19 11 19C7.5 19 5 17 4.5 14.5Z" fill="white" />
      <path d="M4 11L11 4C7 4 4 7 4 11Z" fill="white" opacity="0.5" />
    </svg>
  );
}

const others = [
  {
    logo: <FigmaLogo />,
    name: "Figma",
    desc: "Paste a Figma link. See the design inline on your card.",
    preview: (
      <div className="mt-5 flex items-center gap-2.5 rounded-xl border border-line bg-surface px-3.5 py-2.5">
        <span className="h-8 w-8 shrink-0 rounded-lg bg-gradient-to-br from-[#F24E1E] to-[#A259FF]" />
        <div className="min-w-0">
          <p className="text-[12px] font-medium text-ink">Dashboard v3</p>
          <p className="text-[11px] text-muted">Figma design</p>
        </div>
      </div>
    ),
  },
  {
    logo: <SlackLogo />,
    name: "Slack",
    desc: "Get notified in your channel when tasks move, comments land, or deadlines approach.",
    preview: (
      <div className="mt-5 flex items-center gap-2.5 rounded-xl border border-line bg-surface px-3.5 py-2.5">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#611F69]/10">
          <Bell size={14} className="text-[#611F69]" />
        </span>
        <div className="min-w-0">
          <p className="text-[12px] font-medium text-ink">#relay</p>
          <p className="text-[11px] text-muted">API Integration → Done</p>
        </div>
      </div>
    ),
  },
  {
    logo: <GoogleCalendarLogo />,
    name: "Google Calendar",
    desc: "Due dates appear as calendar events automatically.",
    preview: (
      <div className="mt-5 flex items-center gap-2.5 rounded-xl border border-line bg-surface px-3.5 py-2.5">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#4285F4]/10">
          <CalendarDays size={14} className="text-[#4285F4]" />
        </span>
        <div className="min-w-0">
          <p className="truncate text-[12px] font-medium text-ink">Sprint 4 review</p>
          <p className="text-[11px] text-muted">Oct 10, 2:00 PM</p>
        </div>
      </div>
    ),
  },
  {
    logo: <LinearLogo />,
    name: "Linear",
    desc: "Import issues from Linear and keep both boards in sync automatically.",
    preview: (
      <div className="mt-5 flex items-center gap-2.5 rounded-xl border border-line bg-surface px-3.5 py-2.5">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#5E6AD2]/10">
          <Link2 size={14} className="text-[#5E6AD2]" />
        </span>
        <div className="min-w-0">
          <p className="text-[12px] font-medium text-ink">ENG-142</p>
          <p className="text-[11px] text-muted">Sync board state</p>
        </div>
      </div>
    ),
  },
];

export default function Integrations() {
  return (
    <section id="integrations" className="bg-surface py-14 sm:py-20 lg:py-28">
      <div className="mx-auto w-full max-w-[1200px] px-6">
        <Reveal className="text-center">
          <p className="text-[13px] font-semibold uppercase tracking-[0.08em] text-brand">
            Integrations
          </p>
          <h2 className="mt-3 text-[28px] font-bold leading-tight tracking-[-0.01em] text-ink sm:text-[32px] lg:text-[40px]">
            Works with your stack.
          </h2>
          <p className="mx-auto mt-4 max-w-[520px] text-[16px] leading-7 text-muted">
            Connect the tools you already use. Relay keeps everything in sync
            so your board never goes stale.
          </p>
        </Reveal>

        <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {/* GitHub — featured */}
          <Reveal className="min-w-0 sm:col-span-2">
            <article className="group flex h-full flex-col gap-6 rounded-2xl bg-ink p-6 text-white transition-shadow duration-300 hover:shadow-[0_16px_48px_rgba(0,0,0,0.2)] dark:text-black md:flex-row md:items-center md:gap-8 md:p-8">
              <div className="flex flex-1 flex-col">
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-card/10">
                    <GithubLogo />
                  </span>
                  <div>
                    <h3 className="text-[18px] font-bold">GitHub</h3>
                    <span className="mt-0.5 inline-block rounded-full bg-card/15 px-2 py-0.5 text-[11px] font-medium text-white/80 dark:text-black/80">
                      Most popular
                    </span>
                  </div>
                </div>
                <p className="mt-5 max-w-[320px] text-[15px] leading-6 text-white/70 dark:text-black/70">
                  Link a pull request to any task. When the PR merges, the card
                  moves to Done automatically. The board keeps itself honest.
                </p>
                <span className="mt-6 inline-flex w-fit items-center gap-1.5 rounded-lg bg-card px-4 py-2 text-[13px] font-semibold text-ink transition-transform duration-200 group-hover:scale-[1.02]">
                  <GitMerge size={14} />
                  See how it works
                  <ArrowUpRight size={14} />
                </span>
              </div>

              <div className="flex flex-1 items-center">
                <div className="w-full space-y-2.5">
                  <div className="rounded-xl bg-card/10 p-3.5 backdrop-blur">
                    <div className="flex items-center gap-2.5">
                      <GitPullRequest size={15} className="shrink-0 text-green-400" />
                      <span className="min-w-0 flex-1 truncate text-[13px] font-medium">
                        #42 Redesign dashboard layout
                      </span>
                      <span className="shrink-0 rounded-full bg-green-500/20 px-2 py-0.5 text-[10px] font-semibold text-green-400">
                        Merged
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 px-3">
                    <div className="h-px flex-1 bg-card/10" />
                    <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                      <path d="M7 2v10m0 0l-3-3m3 3l3-3" stroke="rgba(255,255,255,0.3)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    <div className="h-px flex-1 bg-card/10" />
                  </div>
                  <div className="flex items-center gap-2.5 rounded-xl bg-card/10 p-3.5">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-green-500/20">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#4ADE80" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M20 6L9 17l-5-5" />
                      </svg>
                    </span>
                    <span className="text-[13px] font-medium">Card moved to Done</span>
                    <span className="ml-auto text-[11px] text-white/40 dark:text-black/40">automatically</span>
                  </div>
                </div>
              </div>
            </article>
          </Reveal>

          {/* Other integrations */}
          {others.map((item, i) => (
            <Reveal key={item.name} delay={0.06 + i * 0.06} className="min-w-0">
              <article className="group flex h-full flex-col rounded-2xl bg-card p-6 shadow-[0_1px_3px_rgba(0,0,0,0.04)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_12px_40px_rgba(0,0,0,0.08)]">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-surface">
                  {item.logo}
                </span>
                <h3 className="mt-4 text-[15px] font-bold text-ink">{item.name}</h3>
                <p className="mt-1.5 text-[14px] leading-6 text-muted">{item.desc}</p>
                {item.preview}
              </article>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
