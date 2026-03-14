// css-only hover/focus tooltip; sits above overlays
import type { ReactNode } from "react";

export function Tooltip({
  label,
  children,
  side = "top",
  className = "",
}: {
  label: ReactNode;
  children: ReactNode;
  side?: "top" | "bottom";
  className?: string;
}) {
  return (
    <span className={`group/tt relative inline-flex ${className}`}>
      {children}
      <span
        role="tooltip"
        className={`pointer-events-none absolute left-1/2 z-[70] w-max max-w-[220px] -translate-x-1/2 rounded-lg border border-white/12 bg-[#0c0c0c] px-2.5 py-1.5 text-center text-[11px] font-semibold leading-snug text-white/85 opacity-0 shadow-[0_10px_30px_rgba(0,0,0,0.5)] transition-opacity duration-150 group-hover/tt:opacity-100 group-focus-within/tt:opacity-100 ${
          side === "bottom" ? "top-full mt-2" : "bottom-full mb-2"
        }`}
      >
        {label}
      </span>
    </span>
  );
}
