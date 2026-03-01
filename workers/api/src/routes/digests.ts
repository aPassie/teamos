// digest routes — list history, generate now (same logic as the weekly workflow), toggle email opt-in
import { digestGenerateSchema, digestEmailPreferenceSchema, workspaceQuerySchema } from "@teamos/contracts";
import { runAiJson, type WeeklyDigestOutput } from "@teamos/ai";
import { sendDigestEmails } from "@teamos/digest";
import { corsJson } from "../middleware/cors";
import type { Router } from "../router";

export function digestRoutes(router: Router) {
  router.get("/digests", async ({ url, repo, user }) => {
    const q = workspaceQuerySchema.safeParse({ workspaceId: url.searchParams.get("workspaceId") });
    if (!q.success) {
      return corsJson({ error: "Invalid request", issues: q.error.issues }, { status: 400 });
    }
    if (!(await repo.members.findByUser(q.data.workspaceId, user.authUserId))) {
      return corsJson({ error: "Not a member of this workspace" }, { status: 403 });
    }
    return corsJson({ digests: await repo.digests.list(q.data.workspaceId) });
  });

  router.post("/digests/generate", async ({ request, env, repo, user }) => {
    const parsed = digestGenerateSchema.safeParse(await request.json());
    if (!parsed.success) {
      return corsJson({ error: "Invalid request", issues: parsed.error.issues }, { status: 400 });
    }
    if (!(await repo.members.findByUser(parsed.data.workspaceId, user.authUserId))) {
      return corsJson({ error: "Not a member of this workspace" }, { status: 403 });
    }

    const input = await repo.digests.gatherInput(parsed.data.workspaceId);
    if (!input) {
      return corsJson({ error: "Workspace not found" }, { status: 404 });
    }

    let output: WeeklyDigestOutput;
    try {
      output = await runAiJson<WeeklyDigestOutput>("weekly-digest:v1", input.aiInput, {
        apiKey: env.GEMINI_API_KEY,
        model: env.GEMINI_MODEL,
      });
    } catch (e: any) {
      console.error("Weekly digest AI call failed:", e);
      return corsJson({ error: "AI_REQUEST_FAILED", message: e?.message || "AI request failed" }, { status: 502 });
    }

    const digestId = crypto.randomUUID();
    const generatedAt = new Date().toISOString();
    await repo.digests.create({ id: digestId, workspaceId: parsed.data.workspaceId, ...output });

    if (parsed.data.sendEmail) {
      await sendDigestEmails({
        mailFrom: env.MAIL_FROM,
        mailchannelsUrl: env.MAILCHANNELS_URL,
        workspaceName: input.workspaceName,
        digest: output,
        recipients: input.recipients,
      });
    }

    return corsJson({ ok: true, digest: { id: digestId, ...output, generatedAt } });
  });

  router.post("/digests/preferences", async ({ request, user, repo }) => {
    const parsed = digestEmailPreferenceSchema.safeParse(await request.json());
    if (!parsed.success) {
      return corsJson({ error: "Invalid request", issues: parsed.error.issues }, { status: 400 });
    }
    if (!(await repo.members.findByUser(parsed.data.workspaceId, user.authUserId))) {
      return corsJson({ error: "Not a member of this workspace" }, { status: 403 });
    }
    await repo.members.setDigestPreference(parsed.data.workspaceId, user.authUserId, parsed.data.enabled);
    return corsJson({ ok: true });
  });
}
