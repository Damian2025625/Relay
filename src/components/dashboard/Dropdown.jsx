"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, Check } from "lucide-react";

export default function Dropdown({
  value,
  onChange,
  options = [],
  placeholder = "Select…",
  className = "",
  buttonClassName = "",
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    function onClick(e) {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    }
    function onKey(e) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const selected = options.find((o) => o.value === value);

  return (
    <div className={`relative ${className}`} ref={ref}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className={`flex w-full items-center justify-between rounded-lg border border-input bg-card px-3.5 py-2.5 text-left text-[14px] text-ink transition-colors focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/10 ${buttonClassName}`}
      >
        <span className="flex min-w-0 items-center gap-2">
          {selected?.color && (
            <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: selected.color }} />
          )}
          <span className="truncate">
            {selected ? selected.label : <span className="text-muted">{placeholder}</span>}
          </span>
        </span>
        <ChevronDown
          size={15}
          className={`shrink-0 text-muted transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>
      {open && (
        <div className="absolute left-0 top-full z-40 mt-1 max-h-[260px] w-full overflow-y-auto overflow-x-hidden rounded-lg border border-line bg-card py-1 shadow-lg">
          {options.length === 0 && (
            <p className="px-3 py-2 text-[12px] text-muted">Nothing to choose from</p>
          )}
          {options.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => {
                onChange(opt.value);
                setOpen(false);
              }}
              className="flex w-full items-center justify-between px-3 py-2 text-left text-[13px] text-ink transition-colors hover:bg-surface"
            >
              <span className="flex min-w-0 items-center gap-2">
                {opt.color && (
                  <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: opt.color }} />
                )}
                <span className="truncate">{opt.label}</span>
              </span>
              {opt.value === value && <Check size={14} className="shrink-0 text-brand" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
