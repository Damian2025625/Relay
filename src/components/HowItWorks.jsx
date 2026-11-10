import Reveal from "./Reveal";

const steps = [
  {
    num: "01",
    title: "Create",
    body: "Spin up a task in one keystroke. Title, assignee, status — done before the meeting would have started.",
    img: "/images/step-create.png",
  },
  {
    num: "02",
    title: "Assign",
    body: "Drag a card to a teammate. They see it move the moment you drop it.",
    img: "/images/step-assign.png",
  },
  {
    num: "03",
    title: "Ship",
    body: "Move work to Done and watch the board stay in sync for everyone.",
    img: "/images/step-ship.png",
  },
];

export default function HowItWorks() {
  const [create, assign, ship] = steps;

  return (
    <section id="how-it-works" className="bg-surface py-20 lg:py-28">
      <div className="mx-auto w-full max-w-[1200px] px-6">
        <Reveal className="text-center">
          <p className="text-[13px] font-semibold uppercase tracking-[0.08em] text-brand">
            How it works
          </p>
          <h2 className="mt-2 text-[32px] font-bold leading-tight tracking-[-0.01em] text-ink lg:text-[40px]">
            From idea to shipped in three moves.
          </h2>
          <p className="mx-auto mt-1 max-w-[560px] text-[16px] leading-7 text-muted">
            Three steps. No setup, no standups, no lost context.
          </p>
        </Reveal>

        <div className="mt-14 grid gap-6 lg:grid-cols-5 lg:grid-rows-2">
          {/* 01 Create — big tile, left */}
          <Reveal className="lg:col-span-2 lg:row-span-2">
            <article className="relative h-full min-h-[420px] overflow-visible rounded-2xl border border-line bg-card p-8">
              <p className="text-[64px] font-extrabold leading-none text-brand/30">
                {create.num}
              </p>
              <h3 className="mt-4 text-xl font-bold text-ink">{create.title}</h3>
              <p className="mt-3 max-w-[36ch] text-[15px] leading-6 text-muted">
                {create.body}
              </p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={create.img}
                alt=""
                className="absolute bottom-[-24px] right-6 w-[280px] drop-shadow-[0_8px_24px_rgba(0,0,0,0.08)]"
              />
            </article>
          </Reveal>

          {/* 02 Assign — top right, art pops top-right */}
          <Reveal delay={0.08} className="lg:col-span-3">
            <article className="relative h-full min-h-[200px] overflow-visible rounded-2xl border border-line bg-card p-8">
              <p className="text-[64px] font-extrabold leading-none text-brand/30">
                {assign.num}
              </p>
              <h3 className="mt-4 text-xl font-bold text-ink">{assign.title}</h3>
              <p className="mt-3 max-w-[42ch] text-[15px] leading-6 text-muted">
                {assign.body}
              </p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={assign.img}
                alt=""
                className="absolute -right-6 -top-6 w-[180px] drop-shadow-[0_8px_24px_rgba(0,0,0,0.08)]"
              />
            </article>
          </Reveal>

          {/* 03 Ship — bottom right, art pops right */}
          <Reveal delay={0.16} className="lg:col-span-3">
            <article className="relative h-full min-h-[200px] overflow-visible rounded-2xl border border-line bg-card p-8">
              <p className="text-[64px] font-extrabold leading-none text-brand/30">
                {ship.num}
              </p>
              <h3 className="mt-4 text-xl font-bold text-ink">{ship.title}</h3>
              <p className="mt-3 max-w-[42ch] text-[15px] leading-6 text-muted">
                {ship.body}
              </p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={ship.img}
                alt=""
                className="absolute -right-4 -top-8 w-[170px] drop-shadow-[0_8px_24px_rgba(0,0,0,0.08)]"
              />
            </article>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
