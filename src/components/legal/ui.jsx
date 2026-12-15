// Presentational primitives for the legal pages (/terms, /privacy).
// Server-safe: no hooks, no client directive, so both pages stay static.
// One place to tune legal typography — edit here, both pages follow.

export function Lead({ children }) {
  return <p className="text-[15px] leading-7 text-ink">{children}</p>;
}

export function H2({ children, id }) {
  return (
    <h2
      id={id}
      className="mt-10 border-t border-line pt-8 text-[17px] font-bold tracking-[-0.01em] text-ink first:mt-0 first:border-t-0 first:pt-0"
    >
      {children}
    </h2>
  );
}

export function H3({ children }) {
  return <h3 className="mt-6 text-[14px] font-semibold text-ink">{children}</h3>;
}

export function P({ children }) {
  return <p className="mt-3 text-[14px] leading-[26px] text-muted">{children}</p>;
}

export function Ul({ children }) {
  return (
    <ul className="mt-3 list-disc space-y-2 pl-5 text-[14px] leading-[26px] text-muted marker:text-strong">
      {children}
    </ul>
  );
}

export function Li({ children }) {
  return <li>{children}</li>;
}

export function Strong({ children }) {
  return <strong className="font-semibold text-ink">{children}</strong>;
}
