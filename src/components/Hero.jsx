import { ArrowRight, CirclePlay } from "lucide-react";
import Reveal from "./Reveal";
import HeroDashboard from "./HeroDashboard";

export default function Hero() {
  return (
    <section className="relative overflow-hidden bg-card pb-20 pt-20 lg:pb-28 lg:pt-24">
      {/* blue radial glow */}
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-[300px] h-[700px] w-[1400px] -translate-x-1/2 sm:top-[420px]"
        style={{
          background:
            "radial-gradient(50% 50% at 50% 50%, rgba(37, 99, 235, 0.12) 0%, rgba(37, 99, 235, 0) 70%)",
        }}
      />

      <div className="relative mx-auto w-full max-w-[1400px] px-6">
        <Reveal delay={0.05}>
          <h1 className="mt-8 text-center text-[34px] font-bold leading-[1.1] tracking-[-0.02em] text-ink sm:text-[56px] lg:text-[64px]">
            Keep work <span className="text-brand">moving</span>.
          </h1>
        </Reveal>

        <Reveal delay={0.1}>
          <p className="mx-auto mt-5 max-w-[660px] text-center text-[16px] leading-7 text-muted">
            Relay is the real-time task board for teams that ship. Create,
            assign, and track work in one place no refresh, no standups, no
            lost context.
          </p>
        </Reveal>

        <Reveal delay={0.15}>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-4">
            <a
              href="/signup"
              className="inline-flex h-[52px] items-center gap-2 rounded-[10px] bg-brand px-7 text-[13px] font-semibold text-white transition-colors hover:bg-blue-700"
            >
              Start for free
              <ArrowRight size={18} strokeWidth={2} />
            </a>
            <a
              href="#"
              className="inline-flex h-[52px] items-center gap-2 rounded-[10px] border border-line bg-card px-7 text-[13px] font-semibold text-ink transition-colors hover:border-gray-300"
            >
              <CirclePlay size={18} strokeWidth={2} />
              View live demo
            </a>
          </div>
        </Reveal>

        <Reveal delay={0.2}>
          <p className="mt-4 text-center text-[13px] text-muted">
            Free for up to 3 projects · No credit card required
          </p>
        </Reveal>

        <Reveal delay={0.25} className="mt-14">
          <div className="mx-auto w-full max-w-[1320px] overflow-hidden rounded-[14px] border border-line bg-card shadow-[0_24px_64px_rgba(0,0,0,0.12)]">
            <div className="flex h-11 items-center gap-2 border-b border-line bg-[#F9FAFB] px-4">
              <span className="h-2 w-2 rounded-full bg-[#F87171]" />
              <span className="h-2 w-2 rounded-full bg-[#FBBF24]" />
              <span className="h-2 w-2 rounded-full bg-[#34D399]" />
              <span className="mx-auto rounded-md bg-surface px-8 py-1 text-[12px] text-muted">
                relay.app/acme/sprint-4
              </span>
            </div>
            <HeroDashboard />
          </div>
        </Reveal>
      </div>
    </section>
  );
}
