// role badge — colored pill per discipline (pm / se / designer / ai)
import type { TeamRole } from "@teamos/contracts";

const roleLabels: Record<TeamRole, string> = {
  PM: "Product Manager",
  SE: "Software Engineer",
  DESIGNER: "Interaction Designer",
  AI_ENGINEER: "AI Engineer",
};

const geistRoleStyles: Record<TeamRole, string> = {
  PM: "border-neutral-200/60 bg-neutral-50 text-neutral-800 dark:border-neutral-800/80 dark:bg-neutral-900/60 dark:text-neutral-200",
  SE: "border-emerald-100 bg-emerald-50/50 text-emerald-700 dark:border-emerald-950/60 dark:bg-emerald-950/40 dark:text-emerald-400",
  DESIGNER: "border-violet-100 bg-violet-50/50 text-violet-700 dark:border-violet-950/60 dark:bg-violet-950/40 dark:text-violet-400",
  AI_ENGINEER: "border-orange-100 bg-orange-50/50 text-orange-700 dark:border-orange-950/60 dark:bg-orange-950/40 dark:text-orange-400",
};

export function RoleBadge({ role }: { role: TeamRole }) {
  return (
    <span className={`inline-flex items-center border rounded-full px-2.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider ${geistRoleStyles[role]}`}>
      {roleLabels[role]}
    </span>
  );
}
