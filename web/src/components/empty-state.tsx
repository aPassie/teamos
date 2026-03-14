// empty-state panel — icon, title, description
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  compact = false,
}: {
  icon: LucideIcon;
  title?: string;
  description?: string;
  action?: ReactNode;
  compact?: boolean;
}) {
  return (
    <div className={`rounded-3xl border border-foreground/5 bg-card text-center ${compact ? "py-8" : "py-16"}`}>
      <Icon className={`mx-auto text-foreground/25 ${compact ? "size-7" : "size-10"}`} />
      {title && <h3 className="mt-4 font-heading text-md font-bold uppercase text-foreground">{title}</h3>}
      {description && <p className="mx-auto mt-1 max-w-sm text-xs text-foreground/45">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
