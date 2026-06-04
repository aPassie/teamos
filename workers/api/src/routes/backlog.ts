// backlog routes — list ranked stories with evidence, create + score, re-score and re-rank
import { backlogItemSchema, backlogReorderSchema, workspaceQuerySchema } from "@teamos/contracts";
import { corsJson } from "../middleware/cors";
import { scoreSingle, scoreAndRank } from "../services/scoring";
import type { Router } from "../router";

export function backlogRoutes(router: Router) {
  router.get("/backlog", async ({ url, repo, user }) => {
    const q = workspaceQuerySchema.safeParse({ workspaceId: url.searchParams.get("workspaceId") });
    if (!q.success) {
      return corsJson({ error: "Invalid request", issues: q.error.issues }, { status: 400 });
    }
    if (!(await repo.members.findByUser(q.data.workspaceId, user.authUserId))) {
      return corsJson({ error: "Not a member of this workspace" }, { status: 403 });
    }

    const items = await repo.backlog.list(q.data.workspaceId);
    const links = await repo.backlog.linksForItems(items.map((i) => i.id));
    const backlog = items.map((item) => {
      const itemLinks = links.filter((l) => l.backlogItemId === item.id);
      return {
        id: item.id,
        title: item.title,
        description: item.description,
        status: item.status,
        priority: item.priority,
        score: item.opportunityScore,
        evidence: itemLinks.length,
        researchLinks: itemLinks.map((l) => ({ researchEntryId: l.researchEntryId, quote: l.quote })),
      };
    });
    return corsJson({ backlog });
  });

  router.post("/backlog", async ({ request, repo, env, user }) => {
    const parsed = backlogItemSchema.safeParse(await request.json());
    if (!parsed.success) {
      return corsJson({ error: "Invalid request", issues: parsed.error?.issues || [] }, { status: 400 });
    }
    if (!(await repo.members.findByUser(parsed.data.workspaceId, user.authUserId))) {
      return corsJson({ error: "Not a member of this workspace" }, { status: 403 });
    }

    const backlogId = crypto.randomUUID();
    const requestedEntryIds = parsed.data.researchEntryIds || [];
    const entries = (await repo.research.byIds(requestedEntryIds)).filter(
      (e) => e.workspaceId === parsed.data.workspaceId,
    );
    const linkedEntries = entries.map((e) => e.id);
    const dates = entries.map((e) => e.entryDate).sort();
    const newestDate = dates.length > 0 ? dates[dates.length - 1] : null;
    const quoteFor = (entryId: string) => {
      const e = entries.find((re) => re.id === entryId);
      return e?.rawContent.slice(0, 160) || "Supporting interview insight.";
    };

    const score = await scoreSingle(env, {
      id: backlogId,
      linkedResearchCount: linkedEntries.length,
      newestResearchDate: newestDate,
    });

    const rank = await repo.backlog.nextRank(parsed.data.workspaceId);
    await repo.backlog.create(
      {
        id: backlogId,
        workspaceId: parsed.data.workspaceId,
        title: parsed.data.title,
        description: parsed.data.description,
        status: parsed.data.status,
        priority: parsed.data.priority,
        opportunityScore: score,
        rank,
      },
      linkedEntries.map((entryId) => ({ backlogItemId: backlogId, researchEntryId: entryId, quote: quoteFor(entryId) })),
    );

    return corsJson({ ok: true, backlogId, score });
  });

  router.post("/backlog/reorder", async ({ request, repo, env, user }) => {
    const parsed = backlogReorderSchema.safeParse(await request.json());
    if (!parsed.success) {
      return corsJson({ error: "Invalid request", issues: parsed.error.issues }, { status: 400 });
    }
    if (!(await repo.members.findByUser(parsed.data.workspaceId, user.authUserId))) {
      return corsJson({ error: "Not a member of this workspace" }, { status: 403 });
    }

    const items = await repo.backlog.itemsForScoring(parsed.data.workspaceId);
    const scoredItems = await scoreAndRank(env, items);
    await repo.backlog.applyScores(scoredItems);
    return corsJson({ ok: true, scoredItems });
  });
}
