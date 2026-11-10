"use client";

import { Fragment } from "react";
import { Info, AlertTriangle, AlertOctagon, AlertCircle, Quote } from "lucide-react";

function escapeHtml(str) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function safeUrl(url) {
  if (!url) return "#";
  if (url.startsWith("/") || url.startsWith("#")) return url;
  try {
    const u = new URL(url);
    if (u.protocol === "http:" || u.protocol === "https:" || u.protocol === "mailto:") {
      return u.href;
    }
  } catch {}
  return "#";
}

export function renderInline(text, keyBase = "i") {
  // First, extract inline code spans so formatting doesn't run inside them
  const parts = [];
  const codeRe = /`([^`]+)`/g;
  let last = 0;
  let m;
  while ((m = codeRe.exec(text))) {
    if (m.index > last) parts.push({ type: "text", value: text.slice(last, m.index) });
    parts.push({ type: "code", value: m[1] });
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push({ type: "text", value: text.slice(last) });

  return parts.map((part, i) => {
    const key = `${keyBase}-${i}`;
    if (part.type === "code") {
      return (
        <code
          key={key}
          className="rounded bg-surface px-1.5 py-0.5 font-mono text-[0.88em] font-medium text-brand dark:text-blue-400 border border-line/60"
        >
          {part.value}
        </code>
      );
    }

    let s = part.value;
    const nodes = [];

    // Match bold, italic, underline (<u> or ++), strikethrough (~~), highlight (== or <mark>), links
    const inlineRe =
      /(\*\*([^*]+)\*\*)|(\*([^*]+)\*)|(__([^_]+)__)|(_([^_]+)_)|(~~([^~]+)~~)|(<u>([^<]+)<\/u>)|(\+\+([^+]+)\+\+)|(==([^=]+)==)|(<mark>([^<]+)<\/mark>)|(\[([^\]]+)\]\(([^)\s]+)\))/g;

    let lastIdx = 0;
    let im;
    while ((im = inlineRe.exec(s))) {
      if (im.index > lastIdx) {
        nodes.push(
          <Fragment key={`${key}-t${lastIdx}`}>{s.slice(lastIdx, im.index)}</Fragment>
        );
      }

      if (im[2] !== undefined) {
        // **bold**
        nodes.push(<strong key={`${key}-b${im.index}`} className="font-bold text-ink">{im[2]}</strong>);
      } else if (im[4] !== undefined) {
        // *italic*
        nodes.push(<em key={`${key}-i${im.index}`} className="italic">{im[4]}</em>);
      } else if (im[6] !== undefined) {
        // __bold__
        nodes.push(<strong key={`${key}-b${im.index}`} className="font-bold text-ink">{im[6]}</strong>);
      } else if (im[8] !== undefined) {
        // _italic_
        nodes.push(<em key={`${key}-i${im.index}`} className="italic">{im[8]}</em>);
      } else if (im[10] !== undefined) {
        // ~~strikethrough~~ (with explicit line-through styling)
        nodes.push(
          <del
            key={`${key}-s${im.index}`}
            className="line-through text-muted/70 decoration-muted"
          >
            {im[10]}
          </del>
        );
      } else if (im[12] !== undefined) {
        // <u>underline</u>
        nodes.push(
          <u key={`${key}-u${im.index}`} className="underline underline-offset-2 decoration-ink/60">
            {im[12]}
          </u>
        );
      } else if (im[14] !== undefined) {
        // ++underline++
        nodes.push(
          <u key={`${key}-u${im.index}`} className="underline underline-offset-2 decoration-ink/60">
            {im[14]}
          </u>
        );
      } else if (im[16] !== undefined) {
        // ==highlight==
        nodes.push(
          <mark
            key={`${key}-h${im.index}`}
            className="rounded bg-amber-200/70 dark:bg-amber-400/25 px-1 py-0.5 text-ink font-medium"
          >
            {im[16]}
          </mark>
        );
      } else if (im[18] !== undefined) {
        // <mark>highlight</mark>
        nodes.push(
          <mark
            key={`${key}-h${im.index}`}
            className="rounded bg-amber-200/70 dark:bg-amber-400/25 px-1 py-0.5 text-ink font-medium"
          >
            {im[18]}
          </mark>
        );
      } else if (im[20] !== undefined) {
        // [text](url)
        nodes.push(
          <a
            key={`${key}-a${im.index}`}
            href={safeUrl(im[21])}
            target="_blank"
            rel="noopener noreferrer"
            className="text-brand underline underline-offset-2 hover:text-blue-700 font-medium"
          >
            {im[20]}
          </a>
        );
      }
      lastIdx = im.index + im[0].length;
    }
    if (lastIdx < s.length) {
      nodes.push(<Fragment key={`${key}-t${lastIdx}`}>{s.slice(lastIdx)}</Fragment>);
    }
    return <Fragment key={key}>{nodes}</Fragment>;
  });
}

function parseBlocks(src) {
  const lines = src.replace(/\r\n?/g, "\n").split("\n");
  const blocks = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Fenced Code Block
    if (line.startsWith("```")) {
      const lang = line.slice(3).trim();
      const buf = [];
      i++;
      while (i < lines.length && !lines[i].startsWith("```")) {
        buf.push(lines[i]);
        i++;
      }
      i++;
      blocks.push({ type: "codeblock", lang, value: buf.join("\n") });
      continue;
    }

    // Horizontal Rule (---, ***, ___)
    if (/^(---|___|\*\*\*)\s*$/.test(line)) {
      blocks.push({ type: "hr" });
      i++;
      continue;
    }

    // Headings (H1 to H4)
    const h = line.match(/^(#{1,4})\s+(.*)$/);
    if (h) {
      blocks.push({ type: "heading", level: h[1].length, value: h[2] });
      i++;
      continue;
    }

    // Callout / Alert block: > [!NOTE], > [!TIP], > [!WARNING], > [!IMPORTANT]
    const calloutMatch = line.match(/^>\s*\[!(NOTE|TIP|WARNING|IMPORTANT|CAUTION)\]\s*(.*)$/i);
    if (calloutMatch) {
      const calloutType = calloutMatch[1].toUpperCase();
      const firstLine = calloutMatch[2];
      const buf = firstLine ? [firstLine] : [];
      i++;
      while (i < lines.length && lines[i].startsWith(">")) {
        buf.push(lines[i].replace(/^>\s?/, ""));
        i++;
      }
      blocks.push({
        type: "callout",
        calloutType,
        value: buf.join(" ").trim(),
      });
      continue;
    }

    // Standard Blockquote
    if (line.startsWith(">")) {
      const buf = [];
      while (i < lines.length && lines[i].startsWith(">")) {
        buf.push(lines[i].replace(/^>\s?/, ""));
        i++;
      }
      blocks.push({ type: "quote", value: buf.join("\n") });
      continue;
    }

    // Table detection: line with pipes | A | B | followed by separator | --- | --- |
    if (line.includes("|") && i + 1 < lines.length && /^\s*\|?\s*:?-+:?\s*\|/.test(lines[i + 1])) {
      const headerLine = line;
      const rows = [];
      i += 2; // skip header and separator
      while (i < lines.length && lines[i].includes("|") && lines[i].trim() !== "") {
        rows.push(lines[i]);
        i++;
      }

      const parseRow = (r) =>
        r
          .trim()
          .replace(/^\|/, "")
          .replace(/\|$/, "")
          .split("|")
          .map((c) => c.trim());

      const headers = parseRow(headerLine);
      const parsedRows = rows.map(parseRow);
      blocks.push({ type: "table", headers, rows: parsedRows });
      continue;
    }

    // Task Checklist: - [ ] or - [x]
    if (/^[-*]\s+\[([ xX])\]\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^[-*]\s+\[([ xX])\]\s+/.test(lines[i])) {
        const match = lines[i].match(/^[-*]\s+\[([ xX])\]\s+(.*)$/);
        if (match) {
          items.push({
            checked: match[1].toLowerCase() === "x",
            text: match[2],
          });
        }
        i++;
      }
      blocks.push({ type: "checklist", items });
      continue;
    }

    // Normal Bullet or Numbered List
    if (/^([-*])\s+/.test(line) || /^\d+\.\s+/.test(line)) {
      const ordered = /^\d+\./.test(line);
      const items = [];
      while (i < lines.length && (/^([-*])\s+/.test(lines[i]) || /^\d+\.\s+/.test(lines[i]))) {
        items.push(lines[i].replace(/^([-*]|\d+\.)\s+/, ""));
        i++;
      }
      blocks.push({ type: ordered ? "ol" : "ul", items });
      continue;
    }

    // Empty lines
    if (line.trim() === "") {
      i++;
      continue;
    }

    // Paragraph
    const buf = [];
    while (
      i < lines.length &&
      lines[i].trim() !== "" &&
      !/^(#{1,4}\s|```|([-*]\s)|(\d+\.\s)|>|---|___|\*\*\*)/.test(lines[i])
    ) {
      buf.push(lines[i]);
      i++;
    }
    if (buf.length) blocks.push({ type: "p", value: buf.join(" ") });
    else i++;
  }
  return blocks;
}

export default function Markdown({ content, className = "", onToggleChecklist }) {
  if (!content?.trim()) return null;
  const blocks = parseBlocks(content);

  return (
    <div
      className={`text-[13px] leading-relaxed text-ink space-y-2.5 ${className}`}
    >
      {blocks.map((b, i) => {
        if (b.type === "heading") {
          if (b.level === 1) {
            return (
              <h1
                key={i}
                className="text-[20px] font-bold tracking-tight text-ink mt-6 pb-2 border-b border-line first:mt-0"
              >
                {renderInline(b.value, `h1-${i}`)}
              </h1>
            );
          }
          if (b.level === 2) {
            return (
              <h2
                key={i}
                className="text-[16px] font-bold tracking-tight text-ink mt-5 first:mt-0"
              >
                {renderInline(b.value, `h2-${i}`)}
              </h2>
            );
          }
          if (b.level === 3) {
            return (
              <h3
                key={i}
                className="text-[14px] font-semibold text-ink mt-4 first:mt-0"
              >
                {renderInline(b.value, `h3-${i}`)}
              </h3>
            );
          }
          return (
            <h4
              key={i}
              className="text-[13px] font-semibold text-muted mt-3 first:mt-0"
            >
              {renderInline(b.value, `h4-${i}`)}
            </h4>
          );
        }

        if (b.type === "hr") {
          return <hr key={i} className="my-5 border-t border-line" />;
        }

        if (b.type === "p") {
          return (
            <p key={i} className="text-[13px] leading-6 text-ink/90">
              {renderInline(b.value, `p${i}`)}
            </p>
          );
        }

        if (b.type === "checklist") {
          return (
            <div key={i} className="my-2 space-y-1.5">
              {b.items.map((item, j) => (
                <div key={j} className="flex items-start gap-2.5 group">
                  <input
                    type="checkbox"
                    checked={item.checked}
                    onChange={() => onToggleChecklist?.(item.text, !item.checked)}
                    disabled={!onToggleChecklist}
                    className={`mt-1 h-4 w-4 rounded border-line text-brand accent-brand ${
                      onToggleChecklist ? "cursor-pointer" : "cursor-default"
                    }`}
                  />
                  <span
                    onClick={() => onToggleChecklist && onToggleChecklist(item.text, !item.checked)}
                    className={`text-[13px] leading-6 select-none ${
                      onToggleChecklist ? "cursor-pointer hover:text-brand transition-colors" : ""
                    } ${
                      item.checked ? "line-through text-muted/70" : "text-ink"
                    }`}
                  >
                    {renderInline(item.text, `chk-${i}-${j}`)}
                  </span>
                </div>
              ))}
            </div>
          );
        }

        if (b.type === "ul") {
          return (
            <ul key={i} className="list-disc pl-5 space-y-1 text-[13px] text-ink/90">
              {b.items.map((item, j) => (
                <li key={j} className="leading-6">
                  {renderInline(item, `u${i}-${j}`)}
                </li>
              ))}
            </ul>
          );
        }

        if (b.type === "ol") {
          return (
            <ol key={i} className="list-decimal pl-5 space-y-1 text-[13px] text-ink/90">
              {b.items.map((item, j) => (
                <li key={j} className="leading-6">
                  {renderInline(item, `o${i}-${j}`)}
                </li>
              ))}
            </ol>
          );
        }

        if (b.type === "table") {
          return (
            <div key={i} className="my-3 overflow-x-auto rounded-lg border border-line shadow-xs">
              <table className="w-full text-left text-[12px] border-collapse">
                <thead>
                  <tr className="border-b border-line bg-surface/75">
                    {b.headers.map((h, hIdx) => (
                      <th
                        key={hIdx}
                        className="px-3.5 py-2 font-semibold text-ink uppercase tracking-wider text-[11px]"
                      >
                        {renderInline(h, `th-${i}-${hIdx}`)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/60">
                  {b.rows.map((row, rIdx) => (
                    <tr
                      key={rIdx}
                      className="hover:bg-surface/40 transition-colors"
                    >
                      {row.map((cell, cIdx) => (
                        <td key={cIdx} className="px-3.5 py-2 text-ink/90">
                          {renderInline(cell, `td-${i}-${rIdx}-${cIdx}`)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }

        if (b.type === "callout") {
          const type = (b.calloutType || "note").toLowerCase();
          const isImportant = type === "important" || type === "tip";
          const isWarn = type === "warning";
          const isCritical = type === "critical" || type === "caution";

          const colorClass = isCritical
            ? "text-red-600 dark:text-red-400"
            : isWarn
            ? "text-amber-600 dark:text-amber-400"
            : isImportant
            ? "text-purple-600 dark:text-purple-400"
            : "text-sky-600 dark:text-sky-400";

          const IconComponent = isCritical
            ? AlertCircle
            : isWarn
            ? AlertTriangle
            : isImportant
            ? AlertOctagon
            : Info;

          return (
            <div
              key={i}
              className={`my-2 flex items-start gap-2 text-[13.5px] leading-relaxed ${colorClass}`}
            >
              <IconComponent size={15} className="mt-1 shrink-0" />
              <div>{renderInline(b.value, `callout-${i}`)}</div>
            </div>
          );
        }

        if (b.type === "quote") {
          return (
            <blockquote
              key={i}
              className="my-2 flex items-start gap-2 text-[13.5px] leading-relaxed text-blue-600 dark:text-blue-400"
            >
              <Quote size={15} className="mt-1 shrink-0" />
              <div>{renderInline(b.value, `q${i}`)}</div>
            </blockquote>
          );
        }

        if (b.type === "codeblock") {
          return (
            <div key={i} className="my-3 overflow-hidden rounded-xl border border-line bg-[#0F172A]">
              {b.lang && (
                <div className="flex items-center justify-between border-b border-white/10 px-3 py-1.5 text-[11px] font-mono text-white/50">
                  <span>{b.lang}</span>
                </div>
              )}
              <pre className="overflow-x-auto p-3.5 font-mono text-[12px] leading-relaxed text-[#E2E8F0]">
                <code>{b.value}</code>
              </pre>
            </div>
          );
        }

        return null;
      })}
    </div>
  );
}

/**
 * Compact Markdown Preview for Kanban & board cards.
 * Strips raw markdown symbols like '#', '##', '- [ ]', etc.
 * Formats bold, italics, code, and section headers cleanly with line-clamp.
 */
export function CardDescriptionPreview({ description, title, className = "" }) {
  if (!description) return null;

  let lines = description
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  // If first line is a markdown header matching the task title, skip it to avoid repeating title
  if (lines.length > 0 && lines[0].startsWith("#")) {
    const headerText = lines[0].replace(/^#+\s*/, "").trim();
    if (
      title &&
      (headerText.toLowerCase() === title.trim().toLowerCase() ||
        title.toLowerCase().includes(headerText.toLowerCase()) ||
        headerText.toLowerCase().includes(title.toLowerCase()))
    ) {
      lines.shift();
    }
  }

  // Transform markdown headings, checklists, and bullets to clean inline formatting
  const formattedLines = lines.map((line) => {
    // Heading: ## Context -> **Context:**
    const hMatch = line.match(/^#{1,4}\s*(.*)$/);
    if (hMatch) {
      const heading = hMatch[1].trim();
      return heading.endsWith(":") ? `**${heading}**` : `**${heading}:**`;
    }
    // Checklist: - [ ] Task -> • Task
    if (line.match(/^[-*]\s*\[[ xX]\]\s*/)) {
      return line.replace(/^[-*]\s*\[[ xX]\]\s*/, "• ");
    }
    // Bullet: - Item -> • Item
    if (line.match(/^[-*]\s+/)) {
      return line.replace(/^[-*]\s+/, "• ");
    }
    return line;
  });

  const processedText = formattedLines.join(" ");
  if (!processedText.trim()) return null;

  return (
    <p className={className || "mt-1 line-clamp-2 pl-[26px] text-[12px] text-muted leading-relaxed"}>
      {renderInline(processedText, "card-desc")}
    </p>
  );
}
