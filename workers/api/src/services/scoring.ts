// scoring client — calls the go service, falls back to a local copy of the formula when it's unreachable
import type { Env } from "../env";
import type { ScoringItem } from "../repo/types";

export interface ScoredItem {
  id: string;
  score: number;
  rank: number;
}

export function localOpportunityScore(linkedResearchCount: number, newestResearchDate: string | null): number {
  const evidence = Math.min(linkedResearchCount * 18, 72);
  let recency = 0;
  if (newestResearchDate) {
    const ageDays = (Date.now() - new Date(newestResearchDate).getTime()) / 86_400_000;
    recency = Math.max(0, 28 - ageDays);
  }
  return Math.round((evidence + recency) * 10) / 10;
}

async function callGoScore(env: Env, items: ScoringItem[]): Promise<ScoredItem[] | null> {
  try {
    const res = await fetch(`${env.SCORING_SERVICE_URL || "http://localhost:8080"}/score`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ items }),
      signal: AbortSignal.timeout(5000),
    });
    if (res.ok) {
      const body: any = await res.json();
      return (body.items as ScoredItem[]) || [];
    }
  } catch (e) {
    console.error("Go scoring service unreachable, using local fallback:", e);
  }
  return null;
}

export async function scoreSingle(env: Env, item: ScoringItem): Promise<number> {
  const scored = await callGoScore(env, [item]);
  if (scored) {
    return scored[0]?.score ?? 0;
  }
  return localOpportunityScore(item.linkedResearchCount, item.newestResearchDate);
}

export async function scoreAndRank(env: Env, items: ScoringItem[]): Promise<ScoredItem[]> {
  const scored = await callGoScore(env, items);
  if (scored) {
    return scored;
  }
  const local = items
    .map((i) => ({ id: i.id, score: localOpportunityScore(i.linkedResearchCount, i.newestResearchDate) }))
    .sort((a, b) => b.score - a.score);
  return local.map((s, idx) => ({ ...s, rank: idx + 1 }));
}
