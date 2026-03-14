"use client";
// shared date picker — portal popover calendar, flips up when there's no room below

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";

function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const DOW = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const PANEL_W = 288;
const PANEL_H = 348;

export function DatePicker({
  value,
  onChange,
  align = "start",
  variant = "field",
}: {
  value: string;
  onChange: (date: string) => void;
  align?: "start" | "end";
  variant?: "field" | "pill";
}) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [month, setMonth] = useState(() => {
    const [y, m] = (value || todayStr()).split("-").map(Number);
    return new Date(y, (m || 1) - 1, 1);
  });
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const [pos, setPos] = useState<{ left: number; top: number; placement: "down" | "up" } | null>(null);

  useEffect(() => setMounted(true), []);

  const place = () => {
    const el = btnRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const gap = 8;
    const spaceBelow = window.innerHeight - r.bottom - gap - 8;
    const placeUp = spaceBelow < PANEL_H && r.top - gap - 8 > spaceBelow;
    let left = align === "end" ? r.right - PANEL_W : r.left;
    left = Math.max(8, Math.min(left, window.innerWidth - PANEL_W - 8));
    setPos({ left, top: placeUp ? r.top - gap : r.bottom + gap, placement: placeUp ? "up" : "down" });
  };

  useLayoutEffect(() => {
    if (open) place();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onScroll = (e: Event) => {
      if (panelRef.current && e.target instanceof Node && panelRef.current.contains(e.target)) return;
      setOpen(false);
    };
    const onResize = () => setOpen(false);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onResize);
    };
  }, [open]);

  const display = (() => {
    if (!value) return "Select a date";
    const [y, m, d] = value.split("-").map(Number);
    return new Date(y, m - 1, d).toLocaleDateString("default", {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  })();

  const pick = (dateStr: string) => {
    onChange(dateStr);
    setOpen(false);
  };

  const goToday = () => {
    const t = todayStr();
    const [y, m] = t.split("-").map(Number);
    setMonth(new Date(y, m - 1, 1));
    pick(t);
  };

  const year = month.getFullYear();
  const m = month.getMonth();
  const daysInMonth = new Date(year, m + 1, 0).getDate();
  const firstDay = new Date(year, m, 1).getDay();

  const cells: React.ReactNode[] = [];
  for (let i = 0; i < firstDay; i++) cells.push(<div key={`empty-${i}`} className="aspect-square" />);
  for (let day = 1; day <= daysInMonth; day++) {
    const ds = `${year}-${String(m + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    const isSelected = value === ds;
    const isToday = ds === todayStr();
    cells.push(
      <button
        key={`day-${day}`}
        type="button"
        onClick={() => pick(ds)}
        className={`flex aspect-square items-center justify-center rounded-full text-[10px] font-extrabold transition-all cursor-pointer ${
          isSelected
            ? "bg-soothing-accent text-[#070707] font-black"
            : isToday
            ? "border border-soothing-accent/40 text-soothing-accent hover:bg-foreground/5"
            : "text-foreground/80 hover:bg-foreground/5"
        }`}
      >
        {day}
      </button>
    );
  }

  const isPill = variant === "pill";

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={
          isPill
            ? "inline-flex h-10 items-center gap-2.5 rounded-full border border-foreground/10 bg-card px-4 font-heading text-xs font-extrabold uppercase tracking-wide text-foreground/80 outline-none transition-all cursor-pointer select-none hover:border-foreground/20 hover:bg-foreground/5 hover:text-foreground active:scale-98 focus:border-soothing-accent/50"
            : "flex h-10 w-full items-center justify-between rounded-2xl border border-foreground/10 bg-foreground/[0.02] px-4 py-2.5 text-sm font-semibold text-left text-foreground outline-none transition-all cursor-pointer focus:border-soothing-accent/50 focus:bg-card"
        }
      >
        <span className="flex items-center gap-2">
          <CalendarDays size={14} className="text-soothing-accent" />
          {display}
        </span>
        <ChevronDown size={11} className={`text-foreground/45 transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
      </button>

      {open && mounted && pos &&
        createPortal(
          <>
            <div className="fixed inset-0 z-[60]" onClick={() => setOpen(false)} />
            <div
              ref={panelRef}
              style={{
                position: "fixed",
                left: pos.left,
                width: PANEL_W,
                ...(pos.placement === "down" ? { top: pos.top } : { bottom: window.innerHeight - pos.top }),
              }}
              className="z-[61] rounded-3xl border border-foreground/10 bg-card p-4 text-foreground shadow-xl backdrop-blur-md select-none animate-fade-in-up"
            >
              <div className="mb-3 flex items-center justify-between border-b border-foreground/5 pb-3">
                <button
                  type="button"
                  onClick={() => setMonth(new Date(year, m - 1, 1))}
                  className="rounded-full border border-foreground/5 p-1.5 text-foreground/60 transition-all hover:bg-foreground/5 hover:text-foreground cursor-pointer"
                >
                  <ChevronLeft size={14} />
                </button>
                <span className="font-heading text-xs font-black uppercase tracking-wider">
                  {month.toLocaleString("default", { month: "long", year: "numeric" })}
                </span>
                <button
                  type="button"
                  onClick={() => setMonth(new Date(year, m + 1, 1))}
                  className="rounded-full border border-foreground/5 p-1.5 text-foreground/60 transition-all hover:bg-foreground/5 hover:text-foreground cursor-pointer"
                >
                  <ChevronRight size={14} />
                </button>
              </div>

              <div className="mb-1 grid grid-cols-7 gap-1 text-center">
                {DOW.map((d) => (
                  <span key={d} className="font-heading text-[9px] font-black uppercase tracking-wider text-foreground/40">
                    {d}
                  </span>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1 text-center">{cells}</div>

              <div className="mt-3 flex items-center justify-between gap-2 border-t border-foreground/5 pt-2.5">
                <button
                  type="button"
                  onClick={goToday}
                  className="rounded-full border border-soothing-accent/15 px-2.5 py-1 font-black text-[9px] uppercase tracking-wider text-soothing-accent transition-all hover:bg-soothing-accent/5 cursor-pointer"
                >
                  Today
                </button>
                <span className="font-sans text-[9px] font-bold uppercase text-foreground/35">Active: {value || "—"}</span>
              </div>
            </div>
          </>,
          document.body
        )}
    </>
  );
}
