"use client";

import { useEffect, useState } from "react";

// Sticky "On this page" sidebar for /docs, with scrollspy: the section you are
// reading stays highlighted as you scroll. Two renderings of the same list:
//   - mobile: a collapsible <details> at the top of the page
//   - desktop (lg+): a sticky nav column beside the article
//
// Derived from research into how Linear / GitHub / Tailwind structure long
// docs pages: a persistent section index is the single biggest usability win
// once a page runs past a few screens.

const OFFSET = 96; // px from the top of the viewport that counts as "reading line"

/**
 * @param {{sections: Array<{level:number,id:string,text:string}>}} props
 *   sections should include every heading the renderer gives an id to,
 *   in document order (level 1 = page title, skipped in the list).
 */
export default function DocsToc({ sections }) {
  const items = sections.filter((s) => s.level > 1);
  const [active, setActive] = useState(items[0]?.id ?? "");

  useEffect(() => {
    if (items.length === 0) return;

    const update = () => {
      // Last heading whose top has passed the reading line wins. Deterministic
      // at both ends of the page (first item at top, last item at bottom),
      // unlike IntersectionObserver which goes blank between tall sections.
      let current = items[0].id;
      for (const item of items) {
        const el = document.getElementById(item.id);
        if (el && el.getBoundingClientRect().top <= OFFSET) current = item.id;
      }
      setActive(current);
    };

    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sections]);

  const go = (e, id) => {
    e.preventDefault();
    const el = document.getElementById(id);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "start" });
    // Keep the URL shareable without the browser's own instant jump.
    history.replaceState(null, "", `#${id}`);
    setActive(id);
  };

  const list = (
    <ul className="space-y-1">
      {items.map((item) => {
        const isActive = item.id === active;
        const isGroup = item.level === 2;
        return (
          <li key={item.id}>
            <a
              href={`#${item.id}`}
              onClick={(e) => go(e, item.id)}
              aria-current={isActive ? "true" : undefined}
              className={[
                "block rounded-md border-l-2 py-1.5 text-[13px] leading-5 transition-colors",
                isGroup ? "pl-3 font-semibold" : "pl-4",
                isActive
                  ? "border-brand bg-brand/5 text-ink"
                  : "border-transparent text-muted hover:border-line hover:text-ink",
                isGroup ? "" : "ml-1",
              ].join(" ")}
            >
              {item.text}
            </a>
          </li>
        );
      })}
    </ul>
  );

  return (
    <>
      {/* Mobile: collapsed by default so it never buries the content. */}
      <details className="mb-6 rounded-xl border border-line bg-card px-4 py-3 lg:hidden">
        <summary className="cursor-pointer list-none text-[13px] font-semibold text-ink">
          On this page
        </summary>
        <nav aria-label="On this page" className="mt-3">
          {list}
        </nav>
      </details>

      {/* Desktop: sticky beside the article while the article scrolls. */}
      <nav
        aria-label="On this page"
        className="hidden lg:block lg:sticky lg:top-8 lg:self-start"
      >
        <p className="mb-3 text-[11px] font-bold uppercase tracking-wider text-faint">
          On this page
        </p>
        {list}
      </nav>
    </>
  );
}
