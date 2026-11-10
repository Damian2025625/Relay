/* ============================================================
   note-exporter.js
   Exports a Relay note (Tiptap HTML) to:
     - .docx   (real Word file, built with the `docx` package)
     - .html   (standalone, styled, print-ready)
     - .md     (GitHub-flavoured Markdown)
     - .txt    (plain text)
     - print / Save as PDF (hidden iframe, no popup blockers)
     - clipboard (rich text and markdown)

   Install once:  npm i docx
   `docx` is loaded lazily, so it never bloats the main bundle.
   ============================================================ */

/* ------------------------------------------------------------
   Shared helpers
   ------------------------------------------------------------ */

const esc = (s) =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

export function safeName(title) {
  const base = String(title || "Notes")
    .replace(/[\\/:*?"<>|]+/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
  return base || "Notes";
}

function exportedOn() {
  return new Date().toLocaleDateString(undefined, {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/** Inert parse: scripts and event handlers never run (unlike innerHTML on a detached div). */
export function parseHtml(html) {
  return new DOMParser().parseFromString(`<!doctype html><body>${html || ""}</body>`, "text/html");
}

const BLOCKED_TAGS = "script,style,iframe,object,embed,link,meta,base,form,noscript,template";

/** Strips scripts, event handlers and javascript: URLs. Mutates and returns the document. */
export function sanitizeDoc(doc) {
  doc.querySelectorAll(BLOCKED_TAGS).forEach((n) => n.remove());
  doc.body.querySelectorAll("*").forEach((el) => {
    for (const attr of [...el.attributes]) {
      const name = attr.name.toLowerCase();
      const val = attr.value.replace(/[\s\u0000-\u001f]+/g, "").toLowerCase();
      if (name.startsWith("on")) el.removeAttribute(attr.name);
      else if (
        (name === "href" || name === "src" || name === "xlink:href" || name === "action") &&
        /^(javascript|vbscript|data:text|data:application)/.test(val)
      ) {
        el.removeAttribute(attr.name);
      }
    }
  });
  return doc;
}

export function sanitizeHtml(html) {
  return sanitizeDoc(parseHtml(html)).body.innerHTML;
}

/**
 * Tiptap task items can arrive with a stray <input checked="false"> (the attribute
 * being present means "checked" in HTML). The source of truth is data-checked, so we
 * rebuild the checkbox from that.
 */
function normalizeTasks(doc) {
  doc.querySelectorAll('li[data-type="taskItem"]').forEach((li) => {
    const checked = li.getAttribute("data-checked") === "true";
    li.setAttribute("data-checked", checked ? "true" : "false");
    li.querySelectorAll("label").forEach((l) => l.remove());
    const box = doc.createElement("input");
    box.setAttribute("type", "checkbox");
    box.setAttribute("disabled", "");
    if (checked) box.setAttribute("checked", "");
    li.insertBefore(box, li.firstChild);
  });
}

function cleanDoc(content) {
  const doc = sanitizeDoc(parseHtml(content));
  normalizeTasks(doc);
  return doc;
}

/* ------------------------------------------------------------
   Standalone HTML (also used for printing)
   ------------------------------------------------------------ */

const EXPORT_CSS = `
:root{--ink:#111827;--muted:#6b7280;--line:#e5e7eb;--soft:#f3f4f6;--brand:#2563eb}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:#fff;color:var(--ink);font:16px/1.65 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Helvetica Neue",Arial,"Noto Sans",sans-serif}
.page{max-width:820px;margin:0 auto;padding:56px 44px 80px}
.doc-head{margin-bottom:28px;padding-bottom:16px;border-bottom:2px solid var(--line)}
.doc-title{margin:0;font-size:30px;line-height:1.2;letter-spacing:-.01em}
.doc-meta{margin:6px 0 0;color:var(--muted);font-size:13px}
h1,h2,h3,h4,h5,h6{line-height:1.3;margin:1.6em 0 .5em;font-weight:700}
h1{font-size:1.9em}h2{font-size:1.5em}h3{font-size:1.22em}h4{font-size:1.05em}h5,h6{font-size:1em}
.page>h1:first-of-type{margin-top:0}
p{margin:0 0 .85em}
ul,ol{margin:0 0 .85em;padding-left:1.6em}
li{margin:.2em 0}
li>p{margin:0 0 .25em}
ul[data-type="taskList"]{list-style:none;padding-left:0}
ul[data-type="taskList"] ul[data-type="taskList"]{padding-left:1.6em}
li[data-type="taskItem"]{display:flex;align-items:flex-start;gap:.6em}
li[data-type="taskItem"]>input{margin:.45em 0 0;flex:none;width:1em;height:1em;accent-color:var(--brand)}
li[data-type="taskItem"]>div{flex:1;min-width:0}
li[data-type="taskItem"][data-checked="true"]>div>p{text-decoration:line-through;color:var(--muted)}
a{color:var(--brand);text-decoration:underline;text-underline-offset:2px}
strong,b{font-weight:700}
mark{background:#fde68a;color:inherit;padding:0 .15em;border-radius:2px}
code{font:.9em/1.5 ui-monospace,SFMono-Regular,Consolas,"Liberation Mono",Menlo,monospace;background:var(--soft);padding:.1em .35em;border-radius:4px}
pre{margin:0 0 1em;padding:14px 16px;background:#0f172a;color:#e2e8f0;border-radius:8px;overflow-x:auto;white-space:pre-wrap;word-break:break-word}
pre code{background:none;padding:0;color:inherit;font-size:.88em}
blockquote{margin:0 0 1em;padding:.4em 0 .4em 1em;border-left:4px solid #cbd5e1;color:#475569}
blockquote>p:last-child{margin-bottom:0}
blockquote[data-callout]{--c:#2563eb;--bg:#eff6ff;border-left-color:var(--c);background:var(--bg);color:var(--ink);padding:.7em 1em;border-radius:0 8px 8px 0}
blockquote[data-callout="quote"]{font-style:italic;color:#475569}
blockquote[data-callout="note"]{--c:#0284c7;--bg:#f0f9ff}
blockquote[data-callout="important"]{--c:#7c3aed;--bg:#f5f3ff}
blockquote[data-callout="warning"]{--c:#d97706;--bg:#fffbeb}
blockquote[data-callout="critical"]{--c:#dc2626;--bg:#fef2f2}
blockquote[data-callout]:not([data-callout="quote"])::before{content:attr(data-callout);display:block;margin-bottom:.2em;color:var(--c);font-size:.72em;font-weight:700;letter-spacing:.08em;text-transform:uppercase}
hr{border:0;border-top:1px solid var(--line);margin:1.6em 0}
img{max-width:100%;height:auto;border-radius:6px}
table{border-collapse:collapse;width:100%;margin:0 0 1.1em;table-layout:fixed}
th,td{border:1px solid #d1d5db;padding:8px 10px;vertical-align:top;text-align:left;word-break:break-word}
th{background:var(--soft);font-weight:700}
td>p,th>p{margin:0}
td>p+p,th>p+p{margin-top:.4em}
@media (max-width:640px){.page{padding:28px 18px 56px}}
@page{size:A4;margin:18mm 16mm}
@media print{
  *{-webkit-print-color-adjust:exact;print-color-adjust:exact}
  body{font-size:11.5pt}
  .page{max-width:none;padding:0}
  h1,h2,h3,h4{break-after:avoid;page-break-after:avoid}
  tr,pre,img,blockquote,li{break-inside:avoid;page-break-inside:avoid}
  a{color:inherit}
}
`;

export function buildStandaloneHtml({ title, content }) {
  const doc = cleanDoc(content);
  const t = title || "Notes";
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(t)}</title>
<style>${EXPORT_CSS}</style>
</head>
<body>
<main class="page">
<header class="doc-head"><h1 class="doc-title">${esc(t)}</h1><p class="doc-meta">Exported ${esc(exportedOn())}</p></header>
${doc.body.innerHTML}
</main>
</body>
</html>`;
}

export function exportHtml({ title, content }) {
  const html = buildStandaloneHtml({ title, content });
  downloadBlob(new Blob([html], { type: "text/html;charset=utf-8" }), `${safeName(title)}.html`);
}

/* ------------------------------------------------------------
   Print / Save as PDF
   ------------------------------------------------------------ */

function waitForImages(d, timeout = 5000) {
  const pending = [...d.images].filter((img) => !img.complete);
  if (!pending.length) return Promise.resolve();
  return Promise.race([
    Promise.all(
      pending.map(
        (img) =>
          new Promise((res) => {
            img.addEventListener("load", res, { once: true });
            img.addEventListener("error", res, { once: true });
          })
      )
    ),
    new Promise((res) => setTimeout(res, timeout)),
  ]);
}

export function printNote({ title, content }) {
  const html = buildStandaloneHtml({ title, content });
  const iframe = document.createElement("iframe");
  iframe.setAttribute("aria-hidden", "true");
  Object.assign(iframe.style, {
    position: "fixed",
    right: "0",
    bottom: "0",
    width: "0",
    height: "0",
    border: "0",
    visibility: "hidden",
  });

  const prevTitle = document.title;
  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    document.title = prevTitle;
    setTimeout(() => iframe.remove(), 500);
  };

  iframe.onload = async () => {
    const w = iframe.contentWindow;
    if (!w) return cleanup();
    try {
      await waitForImages(w.document);
    } catch {}
    // Browsers name the PDF after the page title
    document.title = safeName(title);
    w.onafterprint = cleanup;
    w.focus();
    w.print();
    setTimeout(cleanup, 120000);
  };

  document.body.appendChild(iframe);
  iframe.srcdoc = html;
}

/* ------------------------------------------------------------
   Markdown and plain text (one walker, two formats)
   ------------------------------------------------------------ */

const BLOCK_TAGS = new Set([
  "P", "DIV", "H1", "H2", "H3", "H4", "H5", "H6", "UL", "OL", "LI", "BLOCKQUOTE", "PRE",
  "TABLE", "HR", "SECTION", "ARTICLE", "MAIN", "HEADER", "FOOTER", "FIGURE", "FIGCAPTION",
]);

function wrapMark(mark, inner) {
  const m = inner.match(/^(\s*)([\s\S]*?)(\s*)$/);
  if (!m[2]) return inner;
  return m[1] + mark + m[2] + mark + m[3];
}

const MD = {
  text: (s) =>
    s
      .replace(/([\\`*\[\]])/g, "\\$1")
      .replace(/(^|[^\w])_|_(?=[^\w]|$)/g, (m) => m.replace("_", "\\_")),
  strong: (s) => wrapMark("**", s),
  em: (s) => wrapMark("*", s),
  strike: (s) => wrapMark("~~", s),
  underline: (s) => wrapMark("", `<u>${s}</u>`),
  sub: (s) => `<sub>${s}</sub>`,
  sup: (s) => `<sup>${s}</sup>`,
  mark: (s) => `<mark>${s}</mark>`,
  code: (s) => {
    const fence = s.includes("`") ? "``" : "`";
    return fence + (s.startsWith("`") || s.endsWith("`") ? ` ${s} ` : s) + fence;
  },
  link: (text, href) => `[${text}](${href})`,
  image: (alt, src) => `![${alt}](${src})`,
  br: "  \n",
  heading: (level, text) => `${"#".repeat(level)} ${text}\n\n`,
  codeBlock: (lang, text) => "```" + lang + "\n" + text + "\n```\n\n",
  quote: (text, kind) => {
    const alert = { note: "NOTE", important: "IMPORTANT", warning: "WARNING", critical: "CAUTION" }[kind];
    const lines = (alert ? [`[!${alert}]`] : []).concat(text.trim().split("\n"));
    return lines.map((l) => (l ? `> ${l}` : ">")).join("\n") + "\n\n";
  },
  hr: "---\n\n",
  task: (checked) => (checked ? "[x] " : "[ ] "),
  cell: (s) => s.trim().replace(/\|/g, "\\|").replace(/\n+/g, "<br>"),
  table: (rows) => {
    if (!rows.length) return "";
    const cols = Math.max(...rows.map((r) => r.length));
    const pad = (r) => Array.from({ length: cols }, (_, i) => r[i] ?? "");
    const line = (r) => `| ${pad(r).join(" | ")} |`;
    const sep = `| ${Array(cols).fill("---").join(" | ")} |`;
    return [line(rows[0]), sep, ...rows.slice(1).map(line)].join("\n") + "\n\n";
  },
};

const TXT = {
  text: (s) => s,
  strong: (s) => s,
  em: (s) => s,
  strike: (s) => s,
  underline: (s) => s,
  sub: (s) => s,
  sup: (s) => s,
  mark: (s) => s,
  code: (s) => s,
  link: (text, href) => (text.trim() === href ? href : `${text} (${href})`),
  image: (alt, src) => (alt ? `[Image: ${alt}]` : src.startsWith("data:") ? "[Image]" : `[Image: ${src}]`),
  br: "\n",
  heading: (level, text) => (level <= 2 ? `${text.toUpperCase()}\n${(level === 1 ? "=" : "-").repeat(Math.min(text.length, 60))}\n\n` : `${text}\n\n`),
  codeBlock: (_lang, text) => text.split("\n").map((l) => `    ${l}`).join("\n") + "\n\n",
  quote: (text, kind) => {
    const label = { note: "NOTE", important: "IMPORTANT", warning: "WARNING", critical: "CRITICAL" }[kind];
    const lines = (label ? [`${label}:`] : []).concat(text.trim().split("\n"));
    return lines.map((l) => `| ${l}`).join("\n") + "\n\n";
  },
  hr: "----------------------------------------\n\n",
  task: (checked) => (checked ? "[x] " : "[ ] "),
  cell: (s) => s.replace(/\n+/g, " ").trim(),
  table: (rows) => rows.map((r) => r.join("\t")).join("\n") + "\n\n",
};

function convert(html, fmt) {
  const doc = sanitizeDoc(parseHtml(html));

  const inline = (node) => {
    if (node.nodeType === 3) return fmt.text(node.nodeValue.replace(/\s+/g, " "));
    if (node.nodeType !== 1) return "";
    const tag = node.tagName;
    const kids = () => [...node.childNodes].map(inline).join("");
    switch (tag) {
      case "BR": return fmt.br;
      case "STRONG": case "B": return fmt.strong(kids());
      case "EM": case "I": return fmt.em(kids());
      case "S": case "DEL": case "STRIKE": return fmt.strike(kids());
      case "U": return fmt.underline(kids());
      case "SUB": return fmt.sub(kids());
      case "SUP": return fmt.sup(kids());
      case "MARK": return fmt.mark(kids());
      case "CODE": return fmt.code(node.textContent);
      case "A": {
        const href = node.getAttribute("href");
        const inner = kids();
        return href ? fmt.link(inner, href) : inner;
      }
      case "IMG": return fmt.image(node.getAttribute("alt") || "", node.getAttribute("src") || "");
      case "INPUT": case "LABEL": return "";
      default: return kids();
    }
  };

  const listItemParts = (li) => {
    const parts = { paras: [], lists: [], others: [] };
    let buf = [];
    const flush = () => {
      const t = buf.map(inline).join("").trim();
      if (t) parts.paras.push(t);
      buf = [];
    };
    const walk = (parent) => {
      for (const c of parent.childNodes) {
        if (c.nodeType === 1 && c.tagName === "LABEL") continue;
        if (c.nodeType === 1 && c.tagName === "INPUT") continue;
        if (c.nodeType === 1 && (c.tagName === "UL" || c.tagName === "OL")) { flush(); parts.lists.push(c); }
        else if (c.nodeType === 1 && ["PRE", "BLOCKQUOTE", "TABLE"].includes(c.tagName)) { flush(); parts.others.push(c); }
        else if (c.nodeType === 1 && c.tagName === "DIV") { flush(); walk(c); flush(); }
        else if (c.nodeType === 1 && c.tagName === "P") { flush(); parts.paras.push(inline(c).trim()); }
        else buf.push(c);
      }
      flush();
    };
    walk(li);
    return parts;
  };

  const list = (el, indent) => {
    const ordered = el.tagName === "OL";
    let n = parseInt(el.getAttribute("start") || "1", 10) || 1;
    let out = "";
    for (const li of el.children) {
      if (li.tagName !== "LI") continue;
      const isTask = li.getAttribute("data-type") === "taskItem";
      const checked = li.getAttribute("data-checked") === "true";
      const marker = ordered ? `${n++}. ` : "- ";
      const cont = indent + " ".repeat(marker.length);
      const { paras, lists, others } = listItemParts(li);
      const first = (isTask ? fmt.task(checked) : "") + (paras[0] || "");
      out += indent + marker + first + "\n";
      for (const p of paras.slice(1)) out += cont + p + "\n";
      for (const o of others) {
        out += block(o).trimEnd().split("\n").map((l) => cont + l).join("\n") + "\n";
      }
      for (const l of lists) out += list(l, cont);
    }
    return out;
  };

  const table = (el) => {
    const rows = [];
    const grab = (tr) => rows.push([...tr.children].filter((c) => /^(TD|TH)$/.test(c.tagName)).map((c) => fmt.cell(blocks(c))));
    for (const c of el.children) {
      if (c.tagName === "TR") grab(c);
      else if (/^(THEAD|TBODY|TFOOT)$/.test(c.tagName)) [...c.children].forEach((tr) => tr.tagName === "TR" && grab(tr));
    }
    return fmt.table(rows);
  };

  const block = (el) => {
    const tag = el.tagName;
    if (/^H[1-6]$/.test(tag)) return fmt.heading(Number(tag[1]), inline(el).trim());
    if (tag === "P") {
      const t = inline(el).trim();
      return t ? t + "\n\n" : "";
    }
    if (tag === "UL" || tag === "OL") return list(el, "") + "\n";
    if (tag === "BLOCKQUOTE") return fmt.quote(blocks(el), el.getAttribute("data-callout") || "quote");
    if (tag === "PRE") {
      const code = el.querySelector("code");
      const lang = ((code?.getAttribute("class") || "").match(/language-([\w+-]+)/) || [])[1] || "";
      return fmt.codeBlock(lang, (code || el).textContent.replace(/\n$/, ""));
    }
    if (tag === "TABLE") return table(el);
    if (tag === "HR") return fmt.hr;
    return blocks(el);
  };

  const blocks = (parent) => {
    let out = "";
    let buf = [];
    const flush = () => {
      const t = buf.map(inline).join("").trim();
      if (t) out += t + "\n\n";
      buf = [];
    };
    for (const c of parent.childNodes) {
      if (c.nodeType === 1 && BLOCK_TAGS.has(c.tagName)) { flush(); out += block(c); }
      else buf.push(c);
    }
    flush();
    return out;
  };

  return blocks(doc.body).replace(/\n{3,}/g, "\n\n").trim() + "\n";
}

export const htmlToMarkdown = (html) => convert(html, MD);
export const htmlToPlainText = (html) => convert(html, TXT);

export function exportMarkdown({ title, content }) {
  const md = `# ${title || "Notes"}\n\n${htmlToMarkdown(content)}`;
  downloadBlob(new Blob([md], { type: "text/markdown;charset=utf-8" }), `${safeName(title)}.md`);
}

export function exportPlainText({ title, content }) {
  const txt = `${(title || "Notes").toUpperCase()}\n${"=".repeat(Math.min((title || "Notes").length, 60))}\n\n${htmlToPlainText(content)}`;
  downloadBlob(new Blob([txt], { type: "text/plain;charset=utf-8" }), `${safeName(title)}.txt`);
}

/* ------------------------------------------------------------
   Clipboard
   ------------------------------------------------------------ */

/** Word, Gmail and Docs ignore <style> blocks on paste, so tables and code need inline styles. */
function inlineStylesForPaste(doc) {
  doc.querySelectorAll("table").forEach((t) => t.setAttribute("style", "border-collapse:collapse;width:100%"));
  doc.querySelectorAll("th,td").forEach((c) => {
    const th = c.tagName === "TH";
    c.setAttribute("style", `border:1px solid #d1d5db;padding:6px 10px;vertical-align:top;${th ? "background:#f3f4f6;font-weight:bold;" : ""}`);
  });
  doc.querySelectorAll("pre").forEach((p) => p.setAttribute("style", "background:#f3f4f6;padding:10px 12px;font-family:Consolas,monospace;white-space:pre-wrap"));
  doc.querySelectorAll("code").forEach((c) => {
    if (c.parentElement?.tagName !== "PRE") c.setAttribute("style", "background:#f3f4f6;font-family:Consolas,monospace");
  });
  const calloutColors = { quote: "#2563eb", note: "#0284c7", important: "#7c3aed", warning: "#d97706", critical: "#dc2626" };
  doc.querySelectorAll("blockquote").forEach((b) => {
    const c = calloutColors[b.getAttribute("data-callout")] || "#cbd5e1";
    b.setAttribute("style", `border-left:4px solid ${c};margin:0;padding-left:12px;color:#334155`);
  });
  doc.querySelectorAll("mark").forEach((m) => {
    if (!m.getAttribute("style")) m.setAttribute("style", "background:#fde68a");
  });
  // Task checkboxes paste as text so they survive every target app
  doc.querySelectorAll('li[data-type="taskItem"]').forEach((li) => {
    const checked = li.getAttribute("data-checked") === "true";
    li.querySelectorAll("input").forEach((i) => i.replaceWith(doc.createTextNode(checked ? "\u2611 " : "\u2610 ")));
    li.setAttribute("style", "list-style:none");
  });
}

export async function copyRichText({ content }) {
  const doc = cleanDoc(content);
  inlineStylesForPaste(doc);
  const html = doc.body.innerHTML;
  const text = htmlToPlainText(content);
  try {
    if (navigator.clipboard?.write && typeof ClipboardItem !== "undefined") {
      await navigator.clipboard.write([
        new ClipboardItem({
          "text/html": new Blob([html], { type: "text/html" }),
          "text/plain": new Blob([text], { type: "text/plain" }),
        }),
      ]);
      return true;
    }
  } catch {}
  try {
    const holder = document.createElement("div");
    holder.contentEditable = "true";
    holder.style.cssText = "position:fixed;left:-9999px;top:0;opacity:0";
    holder.innerHTML = html;
    document.body.appendChild(holder);
    const range = document.createRange();
    range.selectNodeContents(holder);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    const ok = document.execCommand("copy");
    sel.removeAllRanges();
    holder.remove();
    return ok;
  } catch {
    return false;
  }
}

export async function copyMarkdownText({ title, content }) {
  const md = `# ${title || "Notes"}\n\n${htmlToMarkdown(content)}`;
  try {
    await navigator.clipboard.writeText(md);
    return true;
  } catch {
    return false;
  }
}

/* ------------------------------------------------------------
   Word (.docx)
   ------------------------------------------------------------ */

const FONT = "Calibri";
const MONO = "Consolas";
const C = {
  text: "1F2937",
  muted: "6B7280",
  faint: "9CA3AF",
  line: "D1D5DB",
  soft: "F3F4F6",
  link: "2563EB",
  heading: "111827",
  mark: "FDE68A",
};
const PAGE = { width: 11906, height: 16838, margin: 1440 }; // A4, 1 inch margins
const CONTENT_WIDTH = PAGE.width - PAGE.margin * 2; // 9026 DXA
const MAX_IMG_PX = 600;

const CALLOUTS = {
  quote: { color: "2563EB", fill: "EFF6FF", label: null, italic: true },
  note: { color: "0284C7", fill: "F0F9FF", label: "Note" },
  important: { color: "7C3AED", fill: "F5F3FF", label: "Important" },
  warning: { color: "D97706", fill: "FFFBEB", label: "Warning" },
  critical: { color: "DC2626", fill: "FEF2F2", label: "Critical" },
};

const LIST_TYPES = {
  a: "lowerLetter", "lower-alpha": "lowerLetter", "lower-latin": "lowerLetter",
  A: "upperLetter", "upper-alpha": "upperLetter", "upper-latin": "upperLetter",
  i: "lowerRoman", "lower-roman": "lowerRoman",
  I: "upperRoman", "upper-roman": "upperRoman",
  "1": "decimal", decimal: "decimal",
};

const NAMED_COLORS = {
  black: "000000", white: "FFFFFF", red: "DC2626", green: "16A34A", blue: "2563EB",
  yellow: "FACC15", orange: "EA580C", purple: "9333EA", gray: "6B7280", grey: "6B7280",
  pink: "DB2777", teal: "0D9488", cyan: "0891B2", brown: "92400E",
};

function parseStyle(str) {
  const out = {};
  String(str || "")
    .split(";")
    .forEach((decl) => {
      const i = decl.indexOf(":");
      if (i > 0) out[decl.slice(0, i).trim().toLowerCase()] = decl.slice(i + 1).trim();
    });
  return out;
}

function cssColor(v) {
  if (!v) return undefined;
  const s = v.trim().toLowerCase();
  if (NAMED_COLORS[s]) return NAMED_COLORS[s];
  let m = s.match(/^#([0-9a-f]{3})$/);
  if (m) return m[1].split("").map((c) => c + c).join("").toUpperCase();
  m = s.match(/^#([0-9a-f]{6})/);
  if (m) return m[1].toUpperCase();
  m = s.match(/^rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)(?:[,\s/]+([\d.]+%?))?\s*\)/);
  if (m) {
    const alpha = m[4] === undefined ? 1 : m[4].endsWith("%") ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
    if (alpha === 0) return undefined;
    // Word has no alpha, so blend the colour onto white (a translucent cell tint stays a soft tint)
    return [m[1], m[2], m[3]]
      .map((n) => Math.round(255 + (Math.min(255, Number(n)) - 255) * Math.min(1, alpha)).toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase();
  }
  return undefined;
}

/** CSS font-size to Word half-points */
function cssSize(v) {
  if (!v) return undefined;
  const m = v.trim().toLowerCase().match(/^([\d.]+)(px|pt|em|rem)$/);
  if (!m) return undefined;
  const n = parseFloat(m[1]);
  const pt = m[2] === "px" ? n * 0.75 : m[2] === "pt" ? n : n * 12;
  return Math.max(8, Math.round(pt * 2));
}

function cssFont(v) {
  if (!v) return undefined;
  const first = v.split(",")[0].replace(/["']/g, "").trim();
  if (!first || /^(inherit|initial|unset|sans-serif|serif|system-ui|-apple-system)$/i.test(first)) return undefined;
  return first;
}

/* --- image helpers (pure JS, work in browser and node) --- */

function sniffImage(b) {
  if (b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "png";
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8) return "jpg";
  if (b.length > 6 && b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46) return "gif";
  if (b.length > 2 && b[0] === 0x42 && b[1] === 0x4d) return "bmp";
  return null;
}

function imageSize(b, type) {
  try {
    if (type === "png") return { width: ((b[16] << 24) | (b[17] << 16) | (b[18] << 8) | b[19]) >>> 0, height: ((b[20] << 24) | (b[21] << 16) | (b[22] << 8) | b[23]) >>> 0 };
    if (type === "gif") return { width: b[6] | (b[7] << 8), height: b[8] | (b[9] << 8) };
    if (type === "bmp") return { width: b[18] | (b[19] << 8) | (b[20] << 16), height: Math.abs((b[22] | (b[23] << 8) | (b[24] << 16)) << 0) };
    if (type === "jpg") {
      let i = 2;
      while (i < b.length) {
        if (b[i] !== 0xff) { i++; continue; }
        const marker = b[i + 1];
        if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
          return { height: (b[i + 5] << 8) | b[i + 6], width: (b[i + 7] << 8) | b[i + 8] };
        }
        i += 2 + ((b[i + 2] << 8) | b[i + 3]);
      }
    }
  } catch {}
  return null;
}

/** webp / svg are not supported by Word through docx, so redraw them as PNG (browser only). */
async function rasterizeToPng(blob) {
  if (typeof document === "undefined") return null;
  const url = URL.createObjectURL(blob);
  try {
    const img = await new Promise((res, rej) => {
      const el = new Image();
      el.onload = () => res(el);
      el.onerror = rej;
      el.src = url;
    });
    const w = img.naturalWidth || 600;
    const h = img.naturalHeight || 400;
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    canvas.getContext("2d").drawImage(img, 0, 0, w, h);
    const png = await new Promise((res) => canvas.toBlob(res, "image/png"));
    return png ? new Uint8Array(await png.arrayBuffer()) : null;
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function loadImage(el) {
  const src = el.getAttribute("src") || "";
  if (!src) return null;
  try {
    let bytes;
    let blob;
    if (src.startsWith("data:")) {
      const comma = src.indexOf(",");
      const meta = src.slice(5, comma);
      const payload = src.slice(comma + 1);
      if (/;base64/i.test(meta)) {
        const bin = atob(payload);
        bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
      } else {
        bytes = new TextEncoder().encode(decodeURIComponent(payload));
      }
      blob = typeof Blob !== "undefined" ? new Blob([bytes], { type: meta.split(";")[0] }) : null;
    } else {
      const res = await fetch(src, { credentials: "same-origin" });
      if (!res.ok) return null;
      blob = await res.blob();
      bytes = new Uint8Array(await blob.arrayBuffer());
    }
    let type = sniffImage(bytes);
    if (!type && blob) {
      const png = await rasterizeToPng(blob);
      if (png) { bytes = png; type = "png"; }
    }
    if (!type) return null;
    const natural = imageSize(bytes, type) || { width: 400, height: 300 };
    const style = parseStyle(el.getAttribute("style"));
    const rawW = String(el.getAttribute("width") || style.width || "");
    const rawH = String(el.getAttribute("height") || style.height || "");
    const usable = (v) => v && !v.includes("%") && !/auto/.test(v);
    let w = usable(rawW) ? parseFloat(rawW) : natural.width;
    let h = usable(rawH) ? parseFloat(rawH) : (w * natural.height) / natural.width;
    if (w > MAX_IMG_PX) { h = (h * MAX_IMG_PX) / w; w = MAX_IMG_PX; }
    return { data: bytes, type, width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) };
  } catch {
    return null;
  }
}

/* --- the converter --- */

export async function buildDocx(d, { title, content }) {
  const {
    Document, Paragraph, TextRun, HeadingLevel, AlignmentType, LevelFormat, Table, TableRow,
    TableCell, WidthType, BorderStyle, ShadingType, ExternalHyperlink, ImageRun, Footer, PageNumber,
  } = d;

  const doc = cleanDoc(content);

  // Pre-load every image once (async), then build synchronously
  const imageMap = new Map();
  await Promise.all(
    [...doc.body.querySelectorAll("img")].map(async (img) => {
      imageMap.set(img, await loadImage(img));
    })
  );

  const numberedRefs = [];
  const newNumberRef = (level, format, start) => {
    const ref = `num-${numberedRefs.length}`;
    numberedRefs.push({ reference: ref, level, format, start });
    return ref;
  };

  const NONE = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
  const thin = { style: BorderStyle.SINGLE, size: 4, color: C.line };

  /* ---------- inline runs ---------- */

  const baseStyle = (ctx) => {
    const s = {};
    if (ctx.quote?.italic) { s.italics = true; s.color = C.muted; }
    if (ctx.listItem?.done) { s.strike = true; s.color = C.faint; }
    if (ctx.bold) s.bold = true;
    return s;
  };

  const makeRun = (text, st) => {
    const opts = { text };
    if (st.bold) opts.bold = true;
    if (st.italics) opts.italics = true;
    if (st.underline) opts.underline = { type: "single" };
    if (st.strike) opts.strike = true;
    if (st.color) opts.color = st.color;
    if (st.size) opts.size = st.size;
    if (st.font) opts.font = st.font;
    if (st.sup) opts.superScript = true;
    if (st.sub) opts.subScript = true;
    if (st.fill) opts.shading = { type: ShadingType.CLEAR, fill: st.fill, color: "auto" };
    return new TextRun(opts);
  };

  const inlineRuns = (node, st, out) => {
    if (node.nodeType === 3) {
      const text = node.nodeValue.replace(/[\r\n\t]+/g, " ").replace(/ {2,}/g, " ");
      if (text) out.push(makeRun(text, st));
      return;
    }
    if (node.nodeType !== 1) return;
    const tag = node.tagName;
    if (tag === "INPUT" || tag === "LABEL") return;
    if (tag === "BR") { out.push(new TextRun({ break: 1 })); return; }
    if (tag === "IMG") {
      const info = imageMap.get(node);
      if (info) {
        out.push(new ImageRun({
          type: info.type,
          data: info.data,
          transformation: { width: info.width, height: info.height },
          altText: { title: node.getAttribute("alt") || "Image", description: node.getAttribute("alt") || "Image", name: "image" },
        }));
      } else {
        out.push(makeRun(`[Image${node.getAttribute("alt") ? `: ${node.getAttribute("alt")}` : ""}]`, { ...st, italics: true, color: C.muted }));
      }
      return;
    }

    const next = { ...st };
    switch (tag) {
      case "STRONG": case "B": next.bold = true; break;
      case "EM": case "I": next.italics = true; break;
      case "U": next.underline = true; break;
      case "S": case "DEL": case "STRIKE": next.strike = true; break;
      case "SUB": next.sub = true; break;
      case "SUP": next.sup = true; break;
      case "CODE": next.font = MONO; next.fill = C.soft; next.size = next.size || 20; break;
      case "MARK": next.fill = cssColor(parseStyle(node.getAttribute("style"))["background-color"]) || cssColor(node.getAttribute("data-color")) || C.mark; break;
      case "A": next.color = C.link; next.underline = true; break;
      default: break;
    }
    const css = parseStyle(node.getAttribute("style"));
    if (css.color) next.color = cssColor(css.color) || next.color;
    if (css["background-color"] && tag !== "MARK") next.fill = cssColor(css["background-color"]) || next.fill;
    if (css["font-size"]) next.size = cssSize(css["font-size"]) || next.size;
    if (css["font-family"]) next.font = cssFont(css["font-family"]) || next.font;
    if (/bold|[6-9]00/.test(css["font-weight"] || "")) next.bold = true;
    if (/italic/.test(css["font-style"] || "")) next.italics = true;
    const deco = css["text-decoration"] || css["text-decoration-line"] || "";
    if (/underline/.test(deco)) next.underline = true;
    if (/line-through/.test(deco)) next.strike = true;

    if (tag === "A" && node.getAttribute("href")) {
      const kids = [];
      node.childNodes.forEach((c) => inlineRuns(c, next, kids));
      if (kids.length) out.push(new ExternalHyperlink({ link: node.getAttribute("href"), children: kids }));
      return;
    }
    node.childNodes.forEach((c) => inlineRuns(c, next, out));
  };

  const runsOf = (el, ctx, extraStyle = {}) => {
    const out = [];
    const st = { ...baseStyle(ctx), ...extraStyle };
    el.childNodes.forEach((c) => inlineRuns(c, st, out));
    return out;
  };

  /* ---------- paragraph builder ---------- */

  const alignOf = (el) => {
    const a = (parseStyle(el.getAttribute?.("style"))["text-align"] || el.getAttribute?.("align") || "").toLowerCase();
    return { center: AlignmentType.CENTER, right: AlignmentType.RIGHT, justify: AlignmentType.JUSTIFIED, left: AlignmentType.LEFT }[a];
  };

  // Tiptap's LineHeight lives on a <span> inside the paragraph, so look there as well
  const lineHeightOf = (el) => {
    const direct = parseStyle(el.getAttribute?.("style"))["line-height"];
    if (direct) return direct;
    const span = el.querySelector?.('[style*="line-height"]');
    return span ? parseStyle(span.getAttribute("style"))["line-height"] : undefined;
  };

  const spacingOf = (el, fallback) => {
    const lh = lineHeightOf(el);
    let line;
    if (lh) {
      const n = parseFloat(lh);
      if (/%$/.test(lh)) line = Math.round((n / 100) * 240);
      else if (/^[\d.]+$/.test(lh)) line = Math.round(n * 240);
    }
    return { ...fallback, ...(line ? { line } : {}) };
  };

  /** First paragraph of a list item gets the bullet / number / checkbox; later ones are just indented. */
  const applyListMarker = (runs, ctx, props) => {
    const li = ctx.listItem;
    if (!li) return;
    if (!li.used) {
      li.used = true;
      if (li.task) {
        runs.unshift(new TextRun({ text: li.checked ? "\u2611  " : "\u2610  ", font: "Segoe UI Symbol", color: li.checked ? C.faint : C.text }));
        props.indent = { left: 540 + li.level * 360, hanging: 360 };
      } else {
        props.numbering = { reference: li.ref, level: Math.min(li.level, 5) };
      }
    } else {
      props.indent = { left: li.task ? 540 + li.level * 360 : 720 + li.level * 360 };
    }
  };

  const para = (runs, el, ctx, extra = {}) => {
    const props = { ...extra };
    props.alignment = props.alignment || alignOf(el);
    props.spacing = spacingOf(el, props.spacing || { after: 120, line: 276 });
    applyListMarker(runs, ctx, props);
    if (ctx.quote) {
      const q = ctx.quote;
      if (q.label && !q.labelUsed) {
        q.labelUsed = true;
        runs.unshift(new TextRun({ text: `${q.label.toUpperCase()}   `, bold: true, size: 18, color: q.color }));
      }
      props.border = { left: { style: BorderStyle.SINGLE, size: 24, color: q.color, space: 10 } };
      props.shading = { type: ShadingType.CLEAR, fill: q.fill, color: "auto" };
      props.indent = { left: (props.indent?.left || 0) + 360, right: 120 };
    }
    const ml = parseFloat(parseStyle(el.getAttribute?.("style"))["margin-left"]);
    if (ml > 0 && !props.numbering) props.indent = { left: (props.indent?.left || 0) + Math.round(ml * 15) };
    return new Paragraph({ ...props, children: runs });
  };

  /* ---------- block walker ---------- */

  const blocks = (parent, ctx, out) => {
    let buf = [];
    const flush = () => {
      if (!buf.length) return;
      const runs = [];
      const st = baseStyle(ctx);
      buf.forEach((n) => inlineRuns(n, st, runs));
      buf = [];
      if (runs.length) out.push(para(runs, parent, ctx));
    };

    for (const c of parent.childNodes) {
      if (c.nodeType === 3) {
        if (c.nodeValue.trim()) buf.push(c);
        continue;
      }
      if (c.nodeType !== 1) continue;
      const tag = c.tagName;

      if (/^H[1-6]$/.test(tag)) {
        flush();
        const level = Number(tag[1]);
        const runs = runsOf(c, ctx);
        const hp = {
          heading: [HeadingLevel.HEADING_1, HeadingLevel.HEADING_2, HeadingLevel.HEADING_3, HeadingLevel.HEADING_4, HeadingLevel.HEADING_5, HeadingLevel.HEADING_6][level - 1],
          alignment: alignOf(c),
        };
        applyListMarker(runs, ctx, hp); // a heading inside a list item still carries the bullet or number
        out.push(new Paragraph({ ...hp, children: runs }));
      } else if (tag === "P") {
        flush();
        out.push(para(runsOf(c, ctx), c, ctx));
      } else if (tag === "UL" || tag === "OL") {
        flush();
        list(c, ctx, out);
      } else if (tag === "BLOCKQUOTE") {
        flush();
        const kind = CALLOUTS[c.getAttribute("data-callout")] ? c.getAttribute("data-callout") : "quote";
        blocks(c, { ...ctx, quote: { ...CALLOUTS[kind], labelUsed: false } }, out);
      } else if (tag === "PRE") {
        flush();
        codeBlock(c, out);
      } else if (tag === "TABLE") {
        flush();
        table(c, out);
      } else if (tag === "HR") {
        flush();
        out.push(new Paragraph({
          spacing: { before: 160, after: 160 },
          border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: C.line, space: 1 } },
          children: [],
        }));
      } else if (tag === "IMG") {
        buf.push(c);
      } else if (tag === "LABEL" || tag === "INPUT") {
        continue;
      } else if (["DIV", "SECTION", "ARTICLE", "MAIN", "HEADER", "FOOTER", "FIGURE", "FIGCAPTION", "LI"].includes(tag)) {
        flush();
        blocks(c, ctx, out);
      } else {
        buf.push(c); // span, strong, a, br...
      }
    }
    flush();
  };

  const codeBlock = (pre, out) => {
    const text = (pre.querySelector("code") || pre).textContent.replace(/\n$/, "");
    const lines = text.split("\n");
    lines.forEach((line, i) => {
      out.push(new Paragraph({
        shading: { type: ShadingType.CLEAR, fill: C.soft, color: "auto" },
        spacing: { before: 0, after: i === lines.length - 1 ? 160 : 0, line: 260 },
        indent: { left: 120, right: 120 },
        border: {
          left: { style: BorderStyle.SINGLE, size: 12, color: C.line, space: 6 },
        },
        children: [new TextRun({ text: line || " ", font: MONO, size: 19, color: C.text })],
      }));
    });
  };

  const list = (el, ctx, out) => {
    const level = (ctx.listLevel ?? -1) + 1;
    const isTaskList = el.getAttribute("data-type") === "taskList";
    const ordered = el.tagName === "OL";
    let ref = null;
    if (!isTaskList) {
      if (ordered) {
        const css = parseStyle(el.getAttribute("style"));
        const fmt = LIST_TYPES[el.getAttribute("type")] || LIST_TYPES[(css["list-style-type"] || "").toLowerCase()] || null;
        const start = parseInt(el.getAttribute("start") || "1", 10);
        ref = newNumberRef(Math.min(level, 5), fmt, Number.isFinite(start) && start > 0 ? start : 1);
      } else {
        ref = "bullets";
      }
    }
    for (const li of el.children) {
      if (li.tagName !== "LI") continue;
      const task = isTaskList || li.getAttribute("data-type") === "taskItem";
      const checked = li.getAttribute("data-checked") === "true";
      const item = { used: false, task, checked, done: task && checked, level, ref: ref || "bullets" };
      const inner = { ...ctx, listLevel: level, listItem: item };
      blocks(li, inner, out);
      if (!item.used) {
        // empty item still gets its marker
        out.push(para([], li, inner));
      }
    }
  };

  const table = (el, out) => {
    const rows = [];
    for (const c of el.children) {
      if (c.tagName === "TR") rows.push(c);
      else if (/^(THEAD|TBODY|TFOOT)$/.test(c.tagName)) [...c.children].forEach((tr) => tr.tagName === "TR" && rows.push(tr));
    }
    if (!rows.length) return;
    const span = (cell) => Math.max(1, parseInt(cell.getAttribute("colspan") || "1", 10) || 1);
    const cols = Math.max(1, ...rows.map((r) => [...r.children].filter((c) => /^(TD|TH)$/.test(c.tagName)).reduce((n, c) => n + span(c), 0)));

    // Honour columns the user dragged to a custom width (Tiptap stores px in data-colwidth)
    let widths = Array(cols).fill(null);
    let at = 0;
    [...rows[0].children].filter((c) => /^(TD|TH)$/.test(c.tagName)).forEach((cell) => {
      const cw = (cell.getAttribute("data-colwidth") || "").split(",").map(Number);
      for (let i = 0; i < span(cell); i++) widths[at + i] = cw[i] > 0 ? cw[i] : null;
      at += span(cell);
    });
    let colWs;
    if (widths.every((w) => w)) {
      colWs = widths.map((px) => Math.round(px * 15));
      const sum = colWs.reduce((a, b) => a + b, 0);
      if (sum > CONTENT_WIDTH) colWs = colWs.map((w) => Math.floor((w * CONTENT_WIDTH) / sum));
    } else {
      colWs = Array(cols).fill(Math.floor(CONTENT_WIDTH / cols));
    }
    const tableW = colWs.reduce((a, b) => a + b, 0);

    const trs = rows.map((tr) => {
      const cells = [...tr.children].filter((c) => /^(TD|TH)$/.test(c.tagName));
      let colAt = 0;
      return new TableRow({
        children: cells.map((cell) => {
          const isHead = cell.tagName === "TH";
          const cs = span(cell);
          const startCol = colAt;
          colAt += cs;
          const cellW = colWs.slice(startCol, startCol + cs).reduce((a, b) => a + b, 0) || colWs[0];
          const kids = [];
          blocks(cell, { bold: isHead }, kids);
          if (!kids.length) kids.push(new Paragraph({ children: [] }));
          const css = parseStyle(cell.getAttribute("style"));
          const fill = cssColor(css["background-color"]) || (isHead ? C.soft : undefined);
          const rs = parseInt(cell.getAttribute("rowspan") || "1", 10) || 1;
          const bw = parseFloat(css["border-width"]);
          const bc = cssColor(css["border-color"]);
          const edge = bw > 0 || bc ? { style: BorderStyle.SINGLE, size: Math.max(2, Math.round((bw > 0 ? bw : 1) * 6)), color: bc || C.line } : thin;
          return new TableCell({
            width: { size: cellW, type: WidthType.DXA },
            columnSpan: cs > 1 ? cs : undefined,
            rowSpan: rs > 1 ? rs : undefined,
            margins: { top: 80, bottom: 80, left: 120, right: 120 },
            borders: { top: edge, bottom: edge, left: edge, right: edge },
            shading: fill ? { type: ShadingType.CLEAR, fill, color: "auto" } : undefined,
            children: kids,
          });
        }),
      });
    });

    out.push(new Table({
      width: { size: tableW, type: WidthType.DXA },
      columnWidths: colWs,
      rows: trs,
    }));
    out.push(new Paragraph({ spacing: { after: 120 }, children: [] }));
  };

  /* ---------- assemble ---------- */

  const body = [];
  blocks(doc.body, {}, body);

  const FORMATS = {
    decimal: LevelFormat.DECIMAL, lowerLetter: LevelFormat.LOWER_LETTER, upperLetter: LevelFormat.UPPER_LETTER,
    lowerRoman: LevelFormat.LOWER_ROMAN, upperRoman: LevelFormat.UPPER_ROMAN,
  };
  const levels = (kind, override) =>
    Array.from({ length: 6 }, (_, i) => {
      const own = override && override.level === i;
      return {
        level: i,
        format: kind === "bullet" ? LevelFormat.BULLET : own && override.format ? FORMATS[override.format] : [LevelFormat.DECIMAL, LevelFormat.LOWER_LETTER, LevelFormat.LOWER_ROMAN][i % 3],
        text: kind === "bullet" ? ["\u2022", "\u25E6", "\u25AA", "\u2022", "\u25E6", "\u25AA"][i] : `%${i + 1}.`,
        start: own && override.start ? override.start : undefined,
        alignment: AlignmentType.LEFT,
        style: { paragraph: { indent: { left: 720 + i * 360, hanging: 360 } } },
      };
    });

  const headStyle = (id, name, size, before, after, outlineLevel) => ({
    id,
    name,
    basedOn: "Normal",
    next: "Normal",
    quickFormat: true,
    run: { font: FONT, size, bold: true, color: C.heading },
    paragraph: { spacing: { before, after }, keepNext: true, outlineLevel },
  });

  const t = title || "Notes";
  const header = [
    new Paragraph({
      spacing: { after: 60 },
      children: [new TextRun({ text: t, bold: true, size: 44, color: C.heading, font: FONT })],
    }),
    new Paragraph({
      spacing: { after: 280 },
      border: { bottom: { style: BorderStyle.SINGLE, size: 8, color: C.line, space: 8 } },
      children: [new TextRun({ text: `Exported ${exportedOn()}`, size: 20, color: C.muted, font: FONT })],
    }),
  ];

  return new Document({
    creator: "Relay",
    title: t,
    description: "Exported from Relay",
    styles: {
      default: { document: { run: { font: FONT, size: 22, color: C.text } } },
      paragraphStyles: [
        headStyle("Heading1", "Heading 1", 36, 360, 140, 0),
        headStyle("Heading2", "Heading 2", 30, 300, 120, 1),
        headStyle("Heading3", "Heading 3", 26, 240, 100, 2),
        headStyle("Heading4", "Heading 4", 24, 200, 80, 3),
        headStyle("Heading5", "Heading 5", 22, 180, 60, 4),
        headStyle("Heading6", "Heading 6", 22, 160, 60, 5),
      ],
    },
    numbering: {
      config: [
        { reference: "bullets", levels: levels("bullet") },
        ...numberedRefs.map((r) => ({ reference: r.reference, levels: levels("number", r) })),
      ],
    },
    sections: [
      {
        properties: {
          page: {
            size: { width: PAGE.width, height: PAGE.height },
            margin: { top: PAGE.margin, right: PAGE.margin, bottom: PAGE.margin, left: PAGE.margin },
          },
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [new TextRun({ children: ["Page ", PageNumber.CURRENT, " of ", PageNumber.TOTAL_PAGES], size: 18, color: C.faint, font: FONT })],
              }),
            ],
          }),
        },
        children: [...header, ...body],
      },
    ],
  });
}

export async function exportWord({ title, content }) {
  const d = await import("docx");
  const document = await buildDocx(d, { title, content });
  const blob = await d.Packer.toBlob(document);
  downloadBlob(blob, `${safeName(title)}.docx`);
}