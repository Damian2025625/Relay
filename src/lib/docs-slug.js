// Heading ids and TOC extraction for /docs.
//
// Kept in its own client-safe module (no node:fs, no JSX) because it is
// imported by both the server renderer (KnowledgeDocs.jsx) and the client
// sidebar (DocsToc.jsx) — the two must agree on ids byte-for-byte, so they
// both go through slugify() here rather than duplicating the logic.

/**
 * Slugify a heading into a URL fragment id.
 * "Navigation (left sidebar)" -> "navigation-left-sidebar"
 * @param {string} text
 */
export function slugify(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

/**
 * Extract headings from the docs markdown for the table of contents.
 * Only #, ## and ### are headings in our subset — matches KnowledgeDocs.
 *
 * @param {string} markdown
 * @returns {Array<{level:number,id:string,text:string}>}
 */
export function docSections(markdown) {
  const out = [];
  for (const raw of markdown.split("\n")) {
    const m = /^(#{1,3}) (.+)$/.exec(raw.trimEnd());
    if (!m) continue;
    const text = m[2].trim();
    out.push({ level: m[1].length, id: slugify(text), text });
  }
  return out;
}
