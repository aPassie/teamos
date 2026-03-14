"use client";
// shared dropdown — portal-positioned, flips up, closes on outside click/scroll/resize

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown } from "lucide-react";

export interface SelectOption {
  value: string;
  label: string;
}

export function SelectMenu({
  value,
  onChange,
  options,
  placeholder = "Select…",
  disabled = false,
  compact = false,
  buttonClassName = "",
  id,
}: {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  disabled?: boolean;
  compact?: boolean;
  buttonClassName?: string;
  id?: string;
}) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const [pos, setPos] = useState<{
    left: number;
    top: number;
    width: number;
    maxHeight: number;
    placement: "down" | "up";
  } | null>(null);

  useEffect(() => setMounted(true), []);

  const selected = options.find((o) => o.value === value);

  const place = () => {
    const el = btnRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const gap = 6;
    const spaceBelow = window.innerHeight - r.bottom - gap - 8;
    const spaceAbove = r.top - gap - 8;
    const desired = Math.min(240, options.length * 38 + 12);
    const placeUp = spaceBelow < desired && spaceAbove > spaceBelow;
    const maxHeight = Math.max(120, Math.min(desired, placeUp ? spaceAbove : spaceBelow));
    setPos({
      left: r.left,
      top: placeUp ? r.top - gap : r.bottom + gap,
      width: r.width,
      maxHeight,
      placement: placeUp ? "up" : "down",
    });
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

  const triggerSize = compact ? "h-8 rounded-lg px-3 text-[11px]" : "h-10 rounded-2xl px-4 py-2.5 text-sm";

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        id={id}
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        className={`flex w-full items-center justify-between gap-2 border border-foreground/10 bg-foreground/[0.02] text-foreground font-semibold text-left outline-none transition-all cursor-pointer focus:border-soothing-accent/50 focus:bg-card disabled:cursor-not-allowed disabled:opacity-50 ${triggerSize} ${buttonClassName}`}
      >
        <span className={`truncate ${selected ? "" : "text-foreground/40"}`}>
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown
          size={14}
          className={`shrink-0 text-foreground/45 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
        />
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
                width: pos.width,
                maxHeight: pos.maxHeight,
                ...(pos.placement === "down"
                  ? { top: pos.top }
                  : { bottom: window.innerHeight - pos.top }),
              }}
              className="z-[61] space-y-0.5 overflow-y-auto overscroll-contain rounded-2xl border border-foreground/10 bg-card p-1.5 text-foreground shadow-xl backdrop-blur-md select-none animate-fade-in-up"
            >
              {options.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-3.5 py-2 text-left text-xs font-extrabold transition-all hover:bg-foreground/5 ${
                    value === opt.value ? "bg-foreground/[0.02] text-soothing-accent" : "text-foreground/80 hover:text-foreground"
                  }`}
                >
                  <span className="truncate">{opt.label}</span>
                  {value === opt.value && <Check size={12} className="shrink-0" />}
                </button>
              ))}
            </div>
          </>,
          document.body
        )}
    </>
  );
}
