// scheduled weekly-digest workflow — monday cron fans out one durable workflow instance per workspace
import { WorkflowEntrypoint, type WorkflowEvent, type WorkflowStep } from "cloudflare:workers";
import { createDb } from "@teamos/db";
import { listActiveWorkspaceIds, runWorkspaceDigest, sendDigestEmails } from "@teamos/digest";

type DigestParams = { workspaceId: string };

interface Env {
  DATABASE_URL: string;
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
  MAIL_FROM?: string;
  MAILCHANNELS_URL?: string;
  DIGEST_WORKFLOW: Workflow<DigestParams>;
}

export class WeeklyDigestWorkflow extends WorkflowEntrypoint<Env, DigestParams> {
  async run(event: WorkflowEvent<DigestParams>, step: WorkflowStep) {
    const { workspaceId } = event.payload;
    const db = createDb(this.env.DATABASE_URL);

    const result = await step.do("build-and-store-digest", async () =>
      runWorkspaceDigest(
        db,
        { geminiApiKey: this.env.GEMINI_API_KEY, geminiModel: this.env.GEMINI_MODEL },
        workspaceId,
      ),
    );

    const email = await step.do("send-digest-emails", async () =>
      sendDigestEmails({
        mailFrom: this.env.MAIL_FROM,
        mailchannelsUrl: this.env.MAILCHANNELS_URL,
        workspaceName: result.workspaceName,
        digest: result.digest,
        recipients: result.recipients,
      }),
    );

    return { workspaceId, digestId: result.digestId, emailsSent: email.sent };
  }
}

export default {
  async scheduled(_controller: ScheduledController, env: Env, _ctx: ExecutionContext): Promise<void> {
    if (!env.DATABASE_URL) {
      console.warn("Weekly digest cron skipped: DATABASE_URL is not configured.");
      return;
    }

    const db = createDb(env.DATABASE_URL);
    const workspaceIds = await listActiveWorkspaceIds(db);
    console.log(`Weekly digest cron: scheduling ${workspaceIds.length} workspace digest(s).`);

    for (const workspaceId of workspaceIds) {
      await env.DIGEST_WORKFLOW.create({ params: { workspaceId } });
    }
  },
};
