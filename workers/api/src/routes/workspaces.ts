// workspace routes — list for switcher, create (creator becomes pm), get with members + role, invite a teammate
import { createWorkspaceSchema, inviteMemberSchema } from "@teamos/contracts";
import { corsJson } from "../middleware/cors";
import type { Router } from "../router";

export function workspaceRoutes(router: Router) {
  router.get("/workspaces", async ({ repo, user }) => {
    return corsJson({ workspaces: await repo.workspaces.listForUser(user.authUserId) });
  });

  router.post("/workspaces", async ({ request, repo, user }) => {
    const parsed = createWorkspaceSchema.safeParse(await request.json());
    if (!parsed.success) {
      return corsJson({ error: "Invalid request", issues: parsed.error?.issues || [] }, { status: 400 });
    }

    const workspaceId = crypto.randomUUID();
    const memberId = crypto.randomUUID();

    await repo.workspaces.create({
      id: workspaceId,
      name: parsed.data.name,
      sprintName: parsed.data.sprintName,
      sprintEndDate: parsed.data.sprintEndDate,
    });
    await repo.members.create({
      id: memberId,
      workspaceId,
      authUserId: user.authUserId,
      email: user.email,
      role: "PM",
      receivesDigestEmail: true,
    });

    return corsJson({ ok: true, workspaceId, memberId, role: "PM" });
  });

  router.get("/workspaces/:id", async ({ params, repo, user }) => {
    const ws = await repo.workspaces.get(params.id);
    if (!ws) {
      return corsJson({ error: "Workspace not found" }, { status: 404 });
    }
    const wsMembers = await repo.members.listByWorkspace(params.id);
    const currentUser = wsMembers.find((m) => m.authUserId === user.authUserId);
    if (!currentUser) {
      return corsJson({ error: "Not a member of this workspace" }, { status: 403 });
    }
    return corsJson({
      workspace: ws,
      members: wsMembers,
      activeUserRole: currentUser.role,
    });
  });

  router.post("/members/invite", async ({ request, repo, user }) => {
    const parsed = inviteMemberSchema.safeParse(await request.json());
    if (!parsed.success) {
      return corsJson({ error: "Invalid request", issues: parsed.error?.issues || [] }, { status: 400 });
    }

    const caller = await repo.members.findByUser(parsed.data.workspaceId, user.authUserId);
    if (!caller) {
      return corsJson({ error: "Not a member of this workspace" }, { status: 403 });
    }
    if (caller.role !== "PM") {
      return corsJson({ error: "Only a PM can invite teammates" }, { status: 403 });
    }

    const memberId = crypto.randomUUID();
    await repo.members.create({
      id: memberId,
      workspaceId: parsed.data.workspaceId,
      authUserId: `user_auth_invited_${crypto.randomUUID().slice(0, 8)}`,
      email: parsed.data.email,
      role: parsed.data.role,
      receivesDigestEmail: true,
    });

    return corsJson({ ok: true, memberId });
  });
}
