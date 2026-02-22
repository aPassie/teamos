// research vault routes — list entries, upload transcripts to r2, create entry, run ai synthesis over the vault
import { researchEntrySchema, researchUploadSchema, workspaceQuerySchema } from "@teamos/contracts";
import { runAiJson, type ResearchSynthesisOutput } from "@teamos/ai";
import { corsJson } from "../middleware/cors";
import type { Router } from "../router";

const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;

function sanitizeFileName(fileName: string) {
  const base = fileName.split(/[/\\]/).pop() || "research-file";
  return base.replace(/[^a-zA-Z0-9._-]/g, "_");
}

function buildPublicFileUrl(baseUrl: string, key: string) {
  return `${baseUrl.replace(/\/$/, "")}/${key}`;
}

export function researchRoutes(router: Router) {
  router.get("/research", async ({ url, repo, user }) => {
    const q = workspaceQuerySchema.safeParse({ workspaceId: url.searchParams.get("workspaceId") });
    if (!q.success) {
      return corsJson({ error: "Invalid request", issues: q.error.issues }, { status: 400 });
    }
    if (!(await repo.members.findByUser(q.data.workspaceId, user.authUserId))) {
      return corsJson({ error: "Not a member of this workspace" }, { status: 403 });
    }
    return corsJson({ entries: await repo.research.list(q.data.workspaceId) });
  });

  router.post("/research/uploads", async ({ request, env, repo, user }) => {
    const form = await request.formData();
    const file = form.get("file");
    const parsed = researchUploadSchema.safeParse({
      workspaceId: form.get("workspaceId"),
      fileName: form.get("fileName"),
      contentType: form.get("contentType"),
      contentLength: Number(form.get("contentLength")),
    });
    if (!parsed.success || !(file instanceof File)) {
      return corsJson({ error: "Invalid upload", issues: parsed.success ? [] : parsed.error.issues }, { status: 400 });
    }
    if (!(await repo.members.findByUser(parsed.data.workspaceId, user.authUserId))) {
      return corsJson({ error: "Not a member of this workspace" }, { status: 403 });
    }
    if (parsed.data.contentLength > MAX_UPLOAD_BYTES || file.size > MAX_UPLOAD_BYTES) {
      return corsJson({ error: "File too large", maxBytes: MAX_UPLOAD_BYTES }, { status: 413 });
    }

    const key = `${parsed.data.workspaceId}/${crypto.randomUUID()}-${sanitizeFileName(parsed.data.fileName)}`;
    if (env.RESEARCH_FILES) {
      await env.RESEARCH_FILES.put(key, await file.arrayBuffer(), {
        httpMetadata: { contentType: parsed.data.contentType },
      });
    }
    const fileUrl = env.R2_PUBLIC_URL ? buildPublicFileUrl(env.R2_PUBLIC_URL, key) : `r2://research-files/${key}`;
    return corsJson({ ok: true, fileUrl, key });
  });

  router.post("/research", async ({ request, repo, user }) => {
    const parsed = researchEntrySchema.safeParse(await request.json());
    if (!parsed.success) {
      return corsJson({ error: "Invalid request", issues: parsed.error?.issues || [] }, { status: 400 });
    }
    if (!(await repo.members.findByUser(parsed.data.workspaceId, user.authUserId))) {
      return corsJson({ error: "Not a member of this workspace" }, { status: 403 });
    }
    const entryId = crypto.randomUUID();
    await repo.research.create({
      id: entryId,
      workspaceId: parsed.data.workspaceId,
      title: parsed.data.title,
      entryDate: parsed.data.date,
      participantDescription: parsed.data.participantDescription,
      rawContent: parsed.data.rawContent,
      fileUrl: parsed.data.fileUrl,
    });
    await repo.research.markSynthesesStale(parsed.data.workspaceId);
    return corsJson({ ok: true, entryId });
  });

  router.post("/research/synthesize", async ({ request, env, repo, user }) => {
    const parsed = workspaceQuerySchema.safeParse(await request.json());
    if (!parsed.success) {
      return corsJson({ error: "Invalid request", issues: parsed.error.issues }, { status: 400 });
    }
    if (!(await repo.members.findByUser(parsed.data.workspaceId, user.authUserId))) {
      return corsJson({ error: "Not a member of this workspace" }, { status: 403 });
    }

    const entries = await repo.research.list(parsed.data.workspaceId);
    if (entries.length === 0) {
      return corsJson({ error: "No research entries to synthesize" }, { status: 400 });
    }

    let output: ResearchSynthesisOutput;
    try {
      output = await runAiJson<ResearchSynthesisOutput>(
        "research-synthesis:v1",
        {
          entries: entries.map((e) => ({
            title: e.title,
            participantDescription: e.participantDescription,
            entryDate: e.entryDate,
            rawContent: e.rawContent,
          })),
        },
        { apiKey: env.GEMINI_API_KEY, model: env.GEMINI_MODEL },
      );
    } catch (e: any) {
      console.error("Research synthesis AI call failed:", e);
      return corsJson({ error: "AI_REQUEST_FAILED", message: e?.message || "AI request failed" }, { status: 502 });
    }

    const { generatedAt } = await repo.research.upsertSynthesis(parsed.data.workspaceId, output);
    return corsJson({ ok: true, synthesis: { output, stale: false, generatedAt } });
  });

  router.get("/research/synthesis", async ({ url, repo, user }) => {
    const q = workspaceQuerySchema.safeParse({ workspaceId: url.searchParams.get("workspaceId") });
    if (!q.success) {
      return corsJson({ error: "Invalid request", issues: q.error.issues }, { status: 400 });
    }
    if (!(await repo.members.findByUser(q.data.workspaceId, user.authUserId))) {
      return corsJson({ error: "Not a member of this workspace" }, { status: 403 });
    }
    return corsJson({ synthesis: await repo.research.getSynthesis(q.data.workspaceId) });
  });
}
