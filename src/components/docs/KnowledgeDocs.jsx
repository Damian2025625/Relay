// Renders the subset of markdown that RELAY_DOCS actually uses:
//   # ## ### headings (with slug ids for the sidebar), - bullets (with 2-space
//   wrapped continuations), paragraphs, **bold**, "->" click-path arrows, and
//   keyboard shortcuts rendered as <kbd>.
//
// Deliberately hand-rolled instead of adding react-markdown: the source is a
// file we control, so a ~90-line parser covers100% of it with zero dependency.
// If the knowledge base ever grows tables or images, swap this for a real
// renderer rather than teaching the parser new tricks.
//
// Server-safe: no hooks, no "use client".
import { existsSync } from "node:fs";
import path from "node:path";
import { imagesFor } from "@/lib/docs-images";
import { slugify } from "@/lib/docs-slug";

// h2 sections rendered as a callout box instead of plain prose, keyed by the
// exact heading text in relay-knowledge.js. The AI still receives the same
// plain markdown — callouts are a presentation concern of this renderer only.
const CALLOUTS = {
  "Known limitations": "warning",
};

const CALLOUT_STYLE = {
  warning: "border-warning/30 bg-warning/[0.06] dark:border-amber-400/30 dark:bg-amber-400/[0.06]",
};

// Screenshots live in public/images/docs/. Entries whose file is absent are
// skipped, so the manifest can be written before the screenshots are captured.
const PUBLIC_DIR = path.join(process.cwd(), "public");

function available(heading) {
  return imagesFor(heading).filter((img) => existsSync(path.join(PUBLIC_DIR, img.src)));
}

function Figure({ img, id }) {
  return (
    <figure key={id} className="mt-5">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={img.src}
        alt={img.alt}
        loading="lazy"
        className="w-full rounded-lg border border-line bg-surface"
      />
      {img.caption && (
        <figcaption className="mt-2 text-[12px] leading-5 text-muted">
          {img.caption}
        </figcaption>
      )}
    </figure>
  );
}

// Keyboard shortcuts we style as real keys, matching the palette's <kbd> look.
// "Press ?" is split so only the key itself gets boxed, not the sentence.
const KBD_SPLIT = /(Ctrl\/Cmd\+[A-Za-z]|Press \?)/g;
const KBD_TEST = /^(Ctrl\/Cmd\+[A-Za-z]|Press \?)$/;

function Kbd({ children }) {
  return (
    <kbd className="mx-0.5 rounded border border-line bg-card px-1.5 py-0.5 font-sans text-[11px] font-semibold text-ink">
      {children}
    </kbd>
  );
}

// Bold + arrows inside a non-shortcut segment.
function renderRich(text, keyPrefix) {
  // "->" is how click paths are written in the source; show it as a real arrow.
  const withArrows = text.split("->").join(" → ");

  // **bold** segments
  const parts = withArrows.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    const key = `${keyPrefix}-${i}`;
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={key} className="font-semibold text-ink">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={key}>{part}</span>;
  });
}

function renderInline(text, keyPrefix) {
  const segments = text.split(KBD_SPLIT);
  return segments.map((seg, i) => {
    if (!seg) return null;
    const key = `${keyPrefix}-${i}`;
    if (KBD_TEST.test(seg)) {
      // "Press ?" -> literal "Press " followed by the boxed key.
      if (seg.startsWith("Press ")) {
        return (
          <span key={key}>
            Press <Kbd>?</Kbd>
          </span>
        );
      }
      return <Kbd key={key}>{seg}</Kbd>;
    }
    return <span key={key}>{renderRich(seg, `${key}-r`)}</span>;
  });
}

/**
 * Parse markdown into React elements.
 * @param {string} markdown
 */
export function renderKnowledge(markdown) {
  const lines = markdown.split("\n");
  const out = [];
  let paragraph = [];
  let list = [];
  // Screenshots tagged after:"section" are held until the next heading closes
  // their section, so they land at the end of the prose rather than the top.
  let pendingSectionFigs = [];
  // While non-null, everything pushed goes into this buffer and is wrapped in
  // a callout box when the section ends (see CALLOUTS above).
  let calloutBuf = null;

  // Single funnel for emitted elements so callout buffering is transparent.
  const emit = (el) => {
    if (calloutBuf) calloutBuf.push(el);
    else out.push(el);
  };

  const closeCallout = () => {
    if (!calloutBuf) return;
    const kind = calloutBuf.calloutKind ?? "warning";
    const children = calloutBuf;
    calloutBuf = null;
    out.push(
      <aside
        key={`callout-${children.calloutKey}`}
        className={`mt-8 rounded-xl border p-5 ${CALLOUT_STYLE[kind]}`}
      >
        {children}
      </aside>,
    );
  };

  const openCallout = (headingText) => {
    const kind = CALLOUTS[headingText];
    if (!kind) return false;
    calloutBuf = [];
    calloutBuf.calloutKind = kind;
    calloutBuf.calloutKey = slugify(headingText);
    return true;
  };

  const flushSectionFigs = (tag) => {
    if (pendingSectionFigs.length === 0) return;
    const figs = pendingSectionFigs;
    pendingSectionFigs = [];
    figs.forEach((img, i) => emit(<Figure key={`sfig-${tag}-${i}`} img={img} id={`s-${tag}-${i}`} />));
  };

  const flushParagraph = (key) => {
    if (paragraph.length === 0) return;
    const text = paragraph.join(" ").trim();
    paragraph = [];
    if (text) {
      emit(
        <p key={`p-${key}`} className="mt-3 text-[14px] leading-[26px] text-muted">
          {renderInline(text, `p-${key}`)}
        </p>,
      );
    }
  };

  const flushList = (key) => {
    if (list.length === 0) return;
    const items = list;
    list = [];
    emit(
      <ul
        key={`ul-${key}`}
        className="mt-3 list-disc space-y-2 pl-5 text-[14px] leading-[26px] text-muted marker:text-strong"
      >
        {items.map((item, i) => (
          <li key={i}>{renderInline(item, `li-${key}-${i}`)}</li>
        ))}
      </ul>,
    );
  };

  const flushAll = (key) => {
    flushParagraph(key);
    flushList(key);
  };

  lines.forEach((raw, idx) => {
    const line = raw.replace(/\s+$/, "");
    const key = idx;

    // Blank line: end the current block.
    if (line === "") {
      flushAll(key);
      return;
    }

    // Headings always close whatever is open.
    if (line.startsWith("### ")) {
      flushAll(key);
      flushSectionFigs(key); // close the previous section first
      const text = line.slice(4);
      emit(
        <h3
          key={`h3-${key}`}
          id={slugify(text)}
          className="mt-8 scroll-mt-4 text-[15px] font-bold tracking-[-0.01em] text-ink"
        >
          {renderInline(text, `h3-${key}`)}
        </h3>,
      );
      // Screenshots that sit directly under their heading.
      const imgs = available(text);
      imgs
        .filter((img) => (img.after || "heading") === "heading")
        .forEach((img, i) => emit(<Figure key={`fig-${key}-${i}`} img={img} id={`${key}-${i}`} />));
      // Screenshots that belong at the end of this section.
      pendingSectionFigs = imgs.filter((img) => img.after === "section");
      return;
    }
    if (line.startsWith("## ")) {
      flushAll(key);
      flushSectionFigs(key);
      closeCallout(); // wrap the section that just ended
      const text = line.slice(3);
      openCallout(text); // if this heading is a callout, its box starts here
      emit(
        <h2
          key={`h2-${key}`}
          id={slugify(text)}
          className="mt-10 scroll-mt-4 border-t border-line pt-8 text-[17px] font-bold tracking-[-0.01em] text-ink first:mt-0 first:border-t-0 first:pt-0"
        >
          {renderInline(text, `h2-${key}`)}
        </h2>,
      );
      return;
    }
    if (line.startsWith("# ")) {
      flushAll(key);
      flushSectionFigs(key);
      closeCallout();
      const text = line.slice(2);
      emit(
        <h1
          key={`h1-${key}`}
          id={slugify(text)}
          className="scroll-mt-4 text-[28px] font-bold tracking-[-0.02em] text-ink"
        >
          {renderInline(text, `h1-${key}`)}
        </h1>,
      );
      return;
    }

    // Bullet, or a 2-space continuation of the bullet above it.
    if (line.startsWith("- ")) {
      flushParagraph(key);
      list.push(line.slice(2));
      return;
    }
    if (line.startsWith("  ") && list.length > 0) {
      list[list.length - 1] += " " + line.trim();
      return;
    }

    // Anything else is prose; a line ending a list starts a new paragraph.
    flushList(key);
    paragraph.push(line.trim());
  });

  flushAll("end");
  flushSectionFigs("end");
  closeCallout(); // document ended while a callout was open
  return out;
}
