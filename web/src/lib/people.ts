// helpers for rendering people — display name and initials, with email fallbacks
export interface PersonLike {
  name?: string | null;
  email?: string | null;
}

export function displayName(p: PersonLike): string {
  const name = p.name?.trim();
  if (name) return name;
  return (p.email ?? "").split("@")[0] || "teammate";
}

export function initials(p: PersonLike): string {
  const name = p.name?.trim();
  const source = name
    ? name.split(/\s+/).slice(0, 2).map((w) => w[0]).join("")
    : (p.email ?? "?").slice(0, 2);
  return source.toUpperCase();
}
