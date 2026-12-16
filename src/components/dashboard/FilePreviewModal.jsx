"use client";

import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Download, FileQuestion, Maximize2, Minimize2 } from "lucide-react";
import { Skeleton } from "@/components/Skeleton";

const TEXT_TYPES = ["text/", "application/json", "application/xml", "application/javascript"];
const TEXT_EXTS = [".md", ".csv", ".log", ".yml", ".yaml", ".tsv", ".rtf"];
const DOCX_TYPE = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

function isTextLike(att) {
  if (!att) return false;
  if (TEXT_TYPES.some((t) => (att.mimeType || "").startsWith(t) || att.mimeType === t)) return true;
  const n = (att.name || "").toLowerCase();
  return TEXT_EXTS.some((e) => n.endsWith(e));
}

function isDocx(att) {
  if (!att) return false;
  return att.mimeType === DOCX_TYPE || (att.name || "").toLowerCase().endsWith(".docx");
}

function formatBytes(n) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

// Self-contained document for the sandboxed preview iframe. The styles live
// here because a sandboxed frame gets no access to the page's stylesheets.
function DOC_PREVIEW_SHELL(bodyHtml) {
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
    body { margin:0; padding:28px; font-family: system-ui, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
           font-size:14px; line-height:1.55; color:#111827; background:#fff; }
    h1 { font-size:24px; font-weight:700; margin:0 0 12px; }
    h2 { font-size:20px; font-weight:600; margin:0 0 8px; }
    h3 { font-size:16px; font-weight:600; margin:0 0 8px; }
    p  { margin:0 0 8px; }
    ol, ul { margin:0 0 8px; padding-left:22px; }
    ol { list-style:decimal; } ul { list-style:disc; }
    table { border-collapse:collapse; width:100%; margin:0 0 12px; }
    td, th { border:1px solid #e5e7eb; padding:4px 8px; }
    th { background:#f3f4f6; }
    a { color:#2563eb; text-decoration:underline; }
    img { max-width:100%; border-radius:6px; }
  </style></head><body>${bodyHtml}</body></html>`;
}

export default function FilePreviewModal({ open, task, attachment, onClose }) {
  const [textState, setTextState] = useState({ id: null, content: null, error: false });
  const [docState, setDocState] = useState({ id: null, html: null, error: false });
  const [pdfState, setPdfState] = useState({ id: null, url: null, error: false });
  const [full, setFull] = useState(false);

  const isImage = attachment?.mimeType?.startsWith("image/");
  const isPdf = attachment?.mimeType === "application/pdf";
  const isText = isTextLike(attachment);
  const isDoc = isDocx(attachment);
  const src = task && attachment ? `/api/tasks/${task.id}/attachments/${attachment.id}` : null;

  // Fullscreen swaps the floating card for a viewport-filling pane, so every
  // content type gets bigger instead of only the PDF.
  const pane = full ? "h-full w-full" : "h-[calc(100dvh-10rem)] w-full";
  const paneRounded = full ? "" : " rounded-lg border border-line bg-card";

  // Loading = fetch hasn't resolved for this attachment yet (id mismatch)
  const textLoading = isText && textState.id !== attachment?.id;
  const textError = isText && textState.id === attachment?.id && textState.error;
  const textContent = textState.id === attachment?.id ? textState.content : null;
  const docLoading = isDoc && docState.id !== attachment?.id;
  const docFailed = isDoc && docState.id === attachment?.id && docState.error;
  const docHtml = docState.id === attachment?.id ? docState.html : null;

  useEffect(() => {
    if (!open || !attachment || !isText) return;
    let cancelled = false;
    fetch(src)
      .then((r) => (r.ok ? r.text() : Promise.reject()))
      .then((t) => {
        if (cancelled) return;
        const content = t.length > 200_000 ? `${t.slice(0, 200_000)}\n\n… (preview truncated)` : t;
        setTextState({ id: attachment.id, content, error: false });
      })
      .catch(() => {
        if (!cancelled) setTextState({ id: attachment.id, content: null, error: true });
      });
    return () => {
      cancelled = true;
    };
  }, [open, attachment, isText, src]);

  // .docx → HTML via mammoth (lazy-loaded; not in the main bundle)
  useEffect(() => {
    if (!open || !attachment || !isDoc) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(src);
        if (!res.ok) throw new Error("fetch failed");
        const arrayBuffer = await res.arrayBuffer();
        const mammoth = (await import("mammoth")).default;
        const result = await mammoth.convertToHtml(
          { arrayBuffer },
          {
            convertImage: mammoth.images.imgElement((image) =>
              image.read("base64").then((data) => ({
                src: `data:${image.contentType};base64,${data}`,
              }))
            ),
          }
        );
        if (!cancelled) setDocState({ id: attachment.id, html: result.value || "", error: false });
      } catch {
        if (!cancelled) setDocState({ id: attachment.id, html: null, error: true });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, attachment, isDoc, src]);

  // Reset fullscreen when switching to a different file — done during render
  // (React's "adjusting state when props change" pattern), not in an effect.
  const lastPreviewIdRef = useRef(null);
  if (lastPreviewIdRef.current !== attachment?.id) {
    lastPreviewIdRef.current = attachment?.id;
    if (full) setFull(false);
  }

  // The attachment route serves PDFs with X-Frame-Options: DENY (they're also
  // cookie-authed and no-store), so an <iframe src={api}> is refused by the
  // browser — that's the "refused to connect" page. Fetching the bytes and
  // rendering a blob: URL sidesteps the response headers entirely.
  useEffect(() => {
    if (!open || !attachment || !isPdf) return;
    let cancelled = false;
    let objectUrl = null;
    fetch(src)
      .then((r) => (r.ok ? r.blob() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((blob) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setPdfState({ id: attachment.id, url: objectUrl, error: false });
      })
      .catch(() => {
        if (!cancelled) setPdfState({ id: attachment.id, url: null, error: true });
      });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [open, attachment, isPdf, src]);

  useEffect(() => {
    if (!open) return;
    function onKey(e) {
      if (e.key === "Escape") {
        // Escape backs out of fullscreen first, then closes the preview.
        if (full) setFull(false);
        else onClose?.();
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose, full]);

  return (
    <AnimatePresence>
      {open && attachment && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className={`fixed inset-0 z-[70] flex items-center justify-center ${
            full ? "bg-black" : "bg-black/70 p-4 sm:p-8"
          }`}
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.97 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className={
              full
                ? "flex h-[100dvh] w-screen flex-col overflow-hidden bg-card"
                : "flex max-h-[calc(100dvh-4rem)] w-full max-w-[min(92vw,960px)] flex-col overflow-hidden rounded-2xl border border-white/10 bg-card shadow-2xl"
            }
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex flex-shrink-0 items-center gap-3 border-b border-line px-5 py-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-semibold text-ink">{attachment.name}</p>
                <p className="text-[11px] text-muted">{formatBytes(attachment.size)} · {attachment.mimeType || "file"}</p>
              </div>
              <a
                href={src}
                download={attachment.name}
                className="flex h-8 items-center gap-1.5 rounded-lg border border-line bg-card px-3 text-[12px] font-medium text-muted transition-colors hover:bg-surface hover:text-ink"
              >
                <Download size={13} />
                Download
              </a>
              <button
                onClick={() => setFull((f) => !f)}
                title={full ? "Exit fullscreen (Esc)" : "Fullscreen"}
                aria-label={full ? "Exit fullscreen" : "Fullscreen"}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface hover:text-ink"
              >
                {full ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
              </button>
              <button
                onClick={onClose}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface hover:text-ink"
              >
                <X size={16} />
              </button>
            </div>

            {/* Body */}
            <div
              className={`flex min-h-0 flex-1 items-center justify-center bg-[#F3F4F6] dark:bg-[#0c0c0c] ${
                full ? "" : "p-4"
              }`}
            >
              {isImage && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={src}
                  alt={attachment.name}
                  className={`object-contain ${
                    full ? "max-h-full max-w-full" : "max-h-[calc(100dvh-10rem)] max-w-full rounded-lg shadow-sm"
                  }`}
                />
              )}
              {isPdf &&
                (pdfState.id === attachment.id && pdfState.url ? (
                  <iframe
                    src={pdfState.url}
                    title={attachment.name}
                    className={`${pane}${paneRounded}`}
                  />
                ) : pdfState.id === attachment.id && pdfState.error ? (
                  <div className="flex flex-col items-center gap-3 py-16 text-muted">
                    <FileQuestion size={40} strokeWidth={1.5} />
                    <p className="text-[13px]">Could not load this PDF preview.</p>
                    <a
                      href={src}
                      download={attachment.name}
                      className="flex h-8 items-center gap-1.5 rounded-lg bg-brand px-3 text-[12px] font-semibold text-white transition-colors hover:bg-blue-700"
                    >
                      <Download size={13} />
                      Download to view
                    </a>
                  </div>
                ) : (
                  <div className="space-y-2 py-2">
                    <Skeleton className="h-3.5 w-2/3" />
                    <Skeleton className="h-3.5 w-full" />
                    <Skeleton className="h-3.5 w-5/6" />
                  </div>
                ))}
              {isText && (
                <div className={`${pane} overflow-auto${paneRounded} p-4`}>
                  {textLoading ? (
                    <div className="space-y-2">
                      <Skeleton className="h-3.5 w-1/2" />
                      <Skeleton className="h-3.5 w-5/6" />
                      <Skeleton className="h-3.5 w-2/3" />
                      <Skeleton className="h-3.5 w-4/5" />
                    </div>
                  ) : textError ? (
                    <p className="text-[13px] text-muted">Could not load preview.</p>
                  ) : (
                    <pre className="whitespace-pre-wrap break-words font-mono text-[12px] leading-5 text-ink">
                      {textContent}
                    </pre>
                  )}
                </div>
              )}
              {isDoc && !docFailed && (
                <div className={`${pane} overflow-auto${paneRounded} p-8`}>
                  {docLoading ? (
                    <p className="text-[13px] text-muted">Converting document…</p>
                  ) : (
                    /* Sandboxed iframe instead of dangerouslySetInnerHTML: mammoth
                       output is fed by an attacker-uploaded file, so it must not
                       execute in the app's origin. sandbox="" gives no scripts,
                       no same-origin, no forms; images (data: URIs) still render. */
                    <iframe
                      title="Document preview"
                      sandbox=""
                      srcDoc={DOC_PREVIEW_SHELL(docHtml)}
                      className={`mx-auto block w-full max-w-[720px] border border-line bg-white ${
                        full ? "h-full max-w-[1100px]" : "h-[70vh] rounded"
                      }`}
                    />
                  )}
                </div>
              )}
              {(!isImage && !isPdf && !isText && !isDoc) || (isDoc && docFailed) ? (
                <div className="flex flex-col items-center gap-3 py-16 text-muted">
                  <FileQuestion size={40} strokeWidth={1.5} />
                  <p className="text-[13px]">
                    {isDoc && docFailed
                      ? "Could not convert this document. Older .doc files are not supported, download to view."
                      : "No preview available for this file type."}
                  </p>
                  <a
                    href={src}
                    download={attachment.name}
                    className="flex h-8 items-center gap-1.5 rounded-lg bg-brand px-3 text-[12px] font-semibold text-white transition-colors hover:bg-blue-700"
                  >
                    <Download size={13} />
                    Download to view
                  </a>
                </div>
              ) : null}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
