"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X, ChevronDown, ChevronLeft, ChevronRight, CalendarDays } from "lucide-react";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

export function formatDate(iso) {
  if (!iso) return null;
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export function toISO(y, m, d) {
  return `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

export default function DatePicker({ value, onChange, compact = false }) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const today = new Date();
  const [viewMonth, setViewMonth] = useState(value ? new Date(value + "T00:00:00").getMonth() : today.getMonth());
  const [viewYear, setViewYear] = useState(value ? new Date(value + "T00:00:00").getFullYear() : today.getFullYear());

  useEffect(() => {
    if (!open) return;
    function handleClick(e) {
      const inTrigger = triggerRef.current?.contains(e.target);
      const inMenu = menuRef.current?.contains(e.target);
      if (!inTrigger && !inMenu) setOpen(false);
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [open]);

  useEffect(() => {
    if (!value) return;
    (async () => {
      await Promise.resolve(); // yield so setState is not synchronous within the effect
      const d = new Date(value + "T00:00:00");
      setViewMonth(d.getMonth());
      setViewYear(d.getFullYear());
    })();
  }, [value]);

  const [menuStyle, setMenuStyle] = useState({});

  // Position the menu from the trigger rect, computed outside render so refs
  // are never read during render.
  useEffect(() => {
    if (!open) return;
    (async () => {
      await Promise.resolve(); // yield so the style is not computed synchronously within the effect
      if (!triggerRef.current) return;
      const rect = triggerRef.current.getBoundingClientRect();
      const menuH = 320;
      const flipUp = rect.bottom + menuH + 8 > window.innerHeight;
      const width = 280;
      const left = Math.min(Math.max(8, rect.left), window.innerWidth - width - 8);
      setMenuStyle({
        position: "fixed",
        top: flipUp ? undefined : rect.bottom + 4,
        bottom: flipUp ? window.innerHeight - rect.top + 4 : undefined,
        left,
        width,
        zIndex: 1000,
      });
    })();
  }, [open]);

  const firstDay = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const todayISO = toISO(today.getFullYear(), today.getMonth(), today.getDate());

  const cells = [];
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  function prevMonth() {
    if (viewMonth === 0) { setViewMonth(11); setViewYear(viewYear - 1); }
    else setViewMonth(viewMonth - 1);
  }
  function nextMonth() {
    if (viewMonth === 11) { setViewMonth(0); setViewYear(viewYear + 1); }
    else setViewMonth(viewMonth + 1);
  }

  return (
    <div className="relative">
      <button
        type="button"
        ref={triggerRef}
        onClick={() => setOpen(!open)}
        className={
          compact
            ? `inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-input bg-card px-2.5 py-1 text-[11px] font-medium transition-colors hover:text-ink focus:border-brand focus:outline-none ${
                value ? "text-ink" : "text-muted"
              }`
            : "flex w-full items-center justify-between rounded-lg border border-input bg-card px-3.5 py-2.5 text-left text-[14px] transition-colors focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/10"
        }
      >
        <span className={`flex items-center gap-1.5 whitespace-nowrap ${value ? "text-ink" : "text-muted"}`}>
          <CalendarDays size={compact ? 12 : 15} className="text-muted" />
          {value ? formatDate(value) : (compact ? "Due date" : "Pick a date")}
        </span>
        <div className="flex items-center gap-1">
          {value && (
            <span
              role="button"
              tabIndex={0}
              onClick={(e) => { e.stopPropagation(); onChange(""); }}
              onKeyDown={(e) => { if (e.key === "Enter") { e.stopPropagation(); onChange(""); } }}
              className="flex h-3.5 w-3.5 cursor-pointer items-center justify-center rounded text-muted hover:bg-surface hover:text-ink"
            >
              <X size={compact ? 10 : 11} />
            </span>
          )}
          <ChevronDown size={compact ? 11 : 15} className={`text-muted transition-transform ${open ? "rotate-180" : ""}`} />
        </div>
      </button>

      {open && createPortal(
        <div
          ref={menuRef}
          style={menuStyle}
          className="rounded-lg border border-line bg-card p-3 shadow-lg"
        >
            {/* Month nav */}
            <div className="mb-2 flex items-center justify-between">
              <button
                type="button"
                onClick={prevMonth}
                className="flex h-7 w-7 items-center justify-center rounded-md text-muted transition-colors hover:bg-surface hover:text-ink"
              >
                <ChevronLeft size={15} />
              </button>
              <span className="text-[13px] font-semibold text-ink">
                {MONTHS[viewMonth]} {viewYear}
              </span>
              <button
                type="button"
                onClick={nextMonth}
                className="flex h-7 w-7 items-center justify-center rounded-md text-muted transition-colors hover:bg-surface hover:text-ink"
              >
                <ChevronRight size={15} />
              </button>
            </div>

            {/* Day headers */}
            <div className="mb-1 grid grid-cols-7">
              {DAYS.map((d) => (
                <span key={d} className="flex h-7 items-center justify-center text-[11px] font-medium text-muted">
                  {d}
                </span>
              ))}
            </div>

            {/* Day grid */}
            <div className="grid grid-cols-7 gap-0.5">
              {cells.map((day, i) => {
                if (day === null) return <span key={`empty-${i}`} />;
                const iso = toISO(viewYear, viewMonth, day);
                const isSelected = value === iso;
                const isToday = iso === todayISO;
                return (
                  <button
                    key={iso}
                    type="button"
                    onClick={() => { onChange(iso); setOpen(false); }}
                    className={`flex h-8 w-8 items-center justify-center rounded-md text-[12px] font-medium transition-colors ${
                      isSelected
                        ? "bg-brand text-white"
                        : isToday
                          ? "bg-brand/10 text-brand"
                          : "text-ink hover:bg-surface"
                    }`}
                  >
                    {day}
                  </button>
                );
              })}
            </div>

            {/* Footer shortcuts */}
            <div className="mt-2 flex items-center justify-between border-t border-line pt-2">
              <button
                type="button"
                onClick={() => { onChange(todayISO); setOpen(false); }}
                className="text-[12px] font-medium text-brand hover:underline"
              >
                Today
              </button>
              {value && (
                <button
                  type="button"
                  onClick={() => { onChange(""); setOpen(false); }}
                  className="text-[12px] font-medium text-muted hover:text-ink"
                >
                  Clear
                </button>
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
