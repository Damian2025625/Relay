import Reveal from "./Reveal";

const cards = [
  {
    img: "/images/feature-board.png",
    title: "Real-time board",
    body: "Every move syncs instantly. Cards fly, cursors follow, counts update. No refresh, ever.",
  },
  {
    img: "/images/feature-keyboard.png",
    title: "Keyboard-first",
    body: "C to create, / to search, G+D to jump between views. Every action has a key.",
  },
  {
    img: "/images/feature-presence.png",
    title: "Presence built in",
    body: "See who's online, who's dragging what, and where. Like you're sharing one desk.",
  },
];

export default function Features() {
  return (
    <section id="features" className="bg-card py-20 lg:py-28">
      <div className="mx-auto w-full max-w-[1200px] px-6">
        <Reveal className="text-center">
          <p className="text-[13px] font-semibold uppercase tracking-[0.08em] text-brand">
            Features
          </p>
          <h2 className="mt-2 text-[32px] font-bold leading-tight tracking-[-0.01em] text-ink lg:text-[40px]">
           Everthing your sprint needs.
          </h2>
          <p className="mx-auto mt-1 max-w-[660px] text-center text-[16px] leading-7 text-muted">
            Built for speed, designed for focus.
          </p>
        </Reveal>

        <div className="mt-14 grid gap-8 md:grid-cols-3">
          {cards.map((card, i) => (
            <Reveal key={card.title} delay={i * 0.08}>
              <article className="flex h-full flex-col items-center rounded-2xl bg-card p-6 text-center sm:p-8">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={card.img}
                  alt=""
                  className="h-[250px] w-full object-contain"
                />
                <h3 className="mt-6 text-xl font-bold text-ink">{card.title}</h3>
                <p className="mt-3 text-[15px] leading-6 text-muted">
                  {card.body}
                </p>
              </article>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
