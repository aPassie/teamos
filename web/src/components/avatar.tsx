// initials avatar — neutral bordered tile or solid accent tile
import { initials } from "@/lib/people";

export function Avatar({
  name,
  email,
  size = 28,
  variant = "neutral",
  className = "",
}: {
  name?: string | null;
  email?: string | null;
  size?: number;
  variant?: "neutral" | "accent";
  className?: string;
}) {
  const base =
    variant === "accent"
      ? "bg-soothing-accent text-[#070707]"
      : "border border-foreground/10 bg-foreground/[0.03] text-foreground/60";

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-heading font-bold ${base} ${className}`}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.38) }}
    >
      {initials({ name, email })}
    </span>
  );
}
