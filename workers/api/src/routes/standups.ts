// standup routes — daily feed with open needs, post (auto-resolves + broadcasts), resolve a need
import { standupSchema, resolveNeedSchema, workspaceQuerySchema } from "@teamos/contracts";
import { corsJson } from "../middleware/cors";
import { broadcastStandup } from "../services/realtime";
import type { Router } from "../router";

export function standupRoutes(router: Router) {
  router.get("/standups", async ({ url, repo, user }) => {
    const workspaceId = url.searchParams.get("workspaceId");
    const date = url.searchParams.get("date") || new Date().toISOString().split("T")[0];
    const q = workspaceQuerySchema.safeParse({ workspaceId });
    if (!q.success) {
      return corsJson({ error: "Invalid request", issues: q.error.issues }, { status: 400 });
    }
    if (!(await repo.members.findByUser(q.data.workspaceId, user.authUserId))) {
      return corsJson({ error: "Not a member of this workspace" }, { status: 403 });
    }

    const allMembers = await repo.members.listByWorkspace(q.data.workspaceId);
    const feedStandups = await repo.standups.listByDate(q.data.workspaceId, date);
    const feedNeeds = await repo.needs.forStandups(feedStandups.map((s) => s.id));

    const items = feedStandups.map((s) => {
      const member = allMembers.find((m) => m.id === s.memberId) || { email: "unknown@teamos.dev", role: "SE" as const };
      const need = feedNeeds.find((n) => n.standupId === s.id);
      return {
        id: s.id,
        member: {
          name: member.email.split("@")[0],
          role: member.role,
          initials: member.email.slice(0, 2).toUpperCase(),
        },
        yesterday: s.yesterday,
        today: s.today,
        blockers: s.blockers,
        need: need
          ? { id: need.id, targetRole: need.targetRole, description: need.description, resolved: need.resolved }
          : undefined,
      };
    });

    const unresolvedNeeds = await repo.needs.listUnresolved(q.data.workspaceId);
    return corsJson({ standups: items, unresolvedNeeds });
  });

  router.post("/standups", async ({ request, env, user, repo }) => {
    const parsed = standupSchema.safeParse(await request.json());
    if (!parsed.success) {
      return corsJson({ error: "Invalid request", issues: parsed.error?.issues || [] }, { status: 400 });
    }

    const member = await repo.members.findByUser(parsed.data.workspaceId, user.authUserId);
    if (!member) {
      return corsJson({ error: "Member not found in workspace" }, { status: 403 });
    }

    const standupId = crypto.randomUUID();
    const needId = crypto.randomUUID();
    const hasNeed = !!parsed.data.needTargetRole && !!parsed.data.needDescription;

    await repo.needs.resolveTargetingRole(parsed.data.workspaceId, member.role);
    await repo.standups.create({
      id: standupId,
      workspaceId: parsed.data.workspaceId,
      memberId: member.id,
      entryDate: parsed.data.date,
      yesterday: parsed.data.yesterday,
      today: parsed.data.today,
      blockers: parsed.data.blockers,
    });
    if (hasNeed) {
      await repo.needs.create({
        id: needId,
        standupId,
        targetRole: parsed.data.needTargetRole!,
        description: parsed.data.needDescription!,
      });
    }

    const eventPayload = {
      id: standupId,
      workspaceId: parsed.data.workspaceId,
      date: parsed.data.date,
      member: {
        name: member.email.split("@")[0],
        role: member.role,
        initials: member.email.slice(0, 2).toUpperCase(),
      },
      yesterday: parsed.data.yesterday,
      today: parsed.data.today,
      blockers: parsed.data.blockers,
      need: hasNeed
        ? { id: needId, targetRole: parsed.data.needTargetRole!, description: parsed.data.needDescription!, resolved: false }
        : undefined,
    };

    await broadcastStandup(env, parsed.data.workspaceId, eventPayload);
    return corsJson({ ok: true, standup: eventPayload });
  });

  router.post("/needs/:id/resolve", async ({ params, repo, user }) => {
    const parsed = resolveNeedSchema.safeParse({ needId: params.id });
    if (!parsed.success) {
      return corsJson({ error: "Invalid request", issues: parsed.error.issues }, { status: 400 });
    }
    const workspaceId = await repo.needs.findWorkspace(parsed.data.needId);
    if (!workspaceId) {
      return corsJson({ error: "Need not found" }, { status: 404 });
    }
    if (!(await repo.members.findByUser(workspaceId, user.authUserId))) {
      return corsJson({ error: "Not a member of this workspace" }, { status: 403 });
    }
    await repo.needs.resolve(parsed.data.needId);
    return corsJson({ ok: true });
  });

  router.get("/standups/stream", async ({ url, env, repo, user }) => {
    const q = workspaceQuerySchema.safeParse({ workspaceId: url.searchParams.get("workspaceId") });
    if (!q.success) {
      return corsJson({ error: "Invalid request", issues: q.error.issues }, { status: 400 });
    }
    if (!(await repo.members.findByUser(q.data.workspaceId, user.authUserId))) {
      return corsJson({ error: "Not a member of this workspace" }, { status: 403 });
    }
    const path = `/events?workspaceId=${q.data.workspaceId}`;
    const init: RequestInit = { headers: { "x-internal-secret": env.REALTIME_SECRET ?? "" } };
    const upstream = env.REALTIME
      ? await env.REALTIME.fetch(new Request(`https://realtime${path}`, init))
      : await fetch(`${env.REALTIME_URL || "http://localhost:8788"}${path}`, init);
    if (!upstream.ok || !upstream.body) {
      return corsJson({ error: "Realtime feed unavailable" }, { status: 502 });
    }
    return new Response(upstream.body, {
      headers: {
        "content-type": "text/event-stream",
        "cache-control": "no-cache",
        "connection": "keep-alive",
        "access-control-allow-origin": "*",
      },
    });
  });
}
