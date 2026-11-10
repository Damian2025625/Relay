"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { getOrderedListInfo, setOrderedListNumbering } from "./relay-list-behavior";

/* Small dropdown that sits right next to the numbered-list button.
   Usage in RelayEditor's toolbar:  <ListNumberingMenu editor={editor} /> */
export default function ListNumberingMenu({ editor }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const menuRef = useRef(null);
  const [coords, setCoords] = useState(null);

  useEffect(() => {
    if (!open) return;
    const h = (e) => {
      if (!ref.current?.contains(e.target) && !menuRef.current?.contains(e.target)) setOpen(false);
    };
    const update = () => {
      if (!ref.current) return;
      const r = ref.current.getBoundingClientRect();
      const w = 256;
      let left = r.left;
      if (left + w > window.innerWidth - 8) left = window.innerWidth - w - 8;
      if (left < 8) left = 8;
      let top = r.bottom + 6;
      setCoords({ top, left });
    };
    update();
    document.addEventListener("mousedown", h);
    window.addEventListener("scroll", update, true);
    return () => {
      document.removeEventListener("mousedown", h);
      window.removeEventListener("scroll", update, true);
    };
  }, [open]);

  if (!editor) return null;
  const info = getOrderedListInfo(editor);
  const run = (mode, value) => { setOrderedListNumbering(editor, mode, value); setOpen(false); };
  const item =
    "flex w-full flex-col rounded-lg px-2.5 py-1.5 text-left text-[12px] text-ink transition-colors hover:bg-surface disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent";

  return (
    <div ref={ref} className="relative shrink-0" data-dd>
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => setOpen((o) => !o)}
        title="Numbering options"
        aria-label="Numbering options"
        className={`flex h-7 w-4 items-center justify-center rounded-md transition-colors shrink-0 ${
          open ? "bg-brand/10 text-brand" : "text-muted hover:bg-surface hover:text-ink"
        }`}
      >
        <ChevronDown size={10} />
      </button>
      {open && (
        <div
          ref={menuRef}
          style={coords ? { top: `${coords.top}px`, left: `${coords.left}px` } : { visibility: "hidden" }}
          className="fixed z-[9999] w-64 rounded-xl border border-line bg-card p-1 shadow-2xl"
        >
          <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted">Numbering</p>
          {!info.inList && (
            <p className="px-2.5 pb-2 text-[11px] text-muted">Click inside a numbered list to change its numbering.</p>
          )}
          {info.inList && (
            <p className="px-2.5 pb-1.5 text-[11px] text-muted">
              {info.continued ? `Continuing from the list above (starts at ${info.start})` : `This list starts at ${info.start}`}
            </p>
          )}
          <button type="button" disabled={!info.inList} onMouseDown={(e) => e.preventDefault()} onClick={() => run("restart")} className={item}>
            <span className="font-medium">Restart at 1</span>
          </button>
          <button
            type="button"
            disabled={!info.inList || !info.canContinue}
            title={info.inList && !info.canContinue ? "There is no numbered list above this one" : undefined}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => run("continue")}
            className={item}
          >
            <span className="font-medium">Continue from previous list</span>
            <span className="text-[11px] text-muted">Picks up after the last number above</span>
          </button>
          <button
            type="button"
            disabled={!info.inList}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              const v = window.prompt("Start numbering at", String(info.start || 1));
              if (v !== null) run("start", v);
            }}
            className={item}
          >
            <span className="font-medium">Start at a number...</span>
          </button>
        </div>
      )}
    </div>
  );
}
