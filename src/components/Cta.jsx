import Link from "next/link";
import { ArrowRight, CirclePlay } from "lucide-react";
import Reveal from "./Reveal";

export default function Cta() {
  return (
    <section id="cta" className="bg-card pb-20 lg:pb-28">
      <div className="mx-auto w-full max-w-[1200px] px-6">
        <Reveal>
          <div className="rounded-3xl bg-brand px-6 py-14 text-center sm:px-8 sm:py-16 lg:py-20">
            <h2 className="mx-auto max-w-[640px] text-[32px] font-bold leading-tight tracking-[-0.01em] text-white lg:text-[40px]">
              Ready to keep work moving?
            </h2>
            <p className="mx-auto mt-4 max-w-[520px] text-[15px] leading-7 text-white/80">
              Set up your first board in under a minute. Free for up to 3
              projects — no credit card required.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
              <Link
                href="/signup"
                className="inline-flex h-[52px] items-center gap-2 rounded-[10px] bg-card px-7 text-[13px] font-semibold text-brand transition-colors hover:bg-gray-50 dark:hover:bg-white/10"
              >
                Start for free
                <ArrowRight size={18} strokeWidth={2} />
              </Link>
              <Link
                href=""
                className="inline-flex h-[52px] items-center gap-2 rounded-[10px] border border-white/50 px-7 text-[13px] font-semibold text-white transition-colors hover:bg-card/10"
              >
                <CirclePlay size={18} strokeWidth={2} />
                View live demo
              </Link>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
