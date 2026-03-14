// page header — eyebrow + title with an optional actions slot
import type { ReactNode } from "react";

export function PageHeader({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string;
  title: string;
  children?: ReactNode;
}) {
  return (
    <header className="flex flex-col gap-4 border-b border-foreground/5 pb-5 md:flex-row md:items-center md:justify-between">
      <div>
        <p className="font-heading text-[10px] font-bold uppercase tracking-widest text-foreground/40">{eyebrow}</p>
        <h1 className="mt-1 font-heading text-2xl font-bold tracking-tight text-foreground">{title}</h1>
      </div>
      {children && <div className="flex flex-wrap items-center gap-3">{children}</div>}
    </header>
  );
}
