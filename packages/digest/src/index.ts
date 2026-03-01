// shared weekly-digest logic — gather data, run ai, persist, and fan out emails (used by the api and the workflow)
import { runAiJson, type WeeklyDigestOutput } from "@teamos/ai";
import {
  createDb,
  workspaces,
  members,
  standups,
  crossDisciplineNeeds,
  researchEntries,
  backlogItems,
  digests,
} from "@teamos/db";
import { and, eq, inArray } from "drizzle-orm";

type Db = ReturnType<typeof createDb>;

export interface DigestAiConfig {
  geminiApiKey?: string;
  geminiModel?: string;
}

export interface DigestRecipient {
  email: string;
  receivesDigestEmail: boolean;
}

export interface WorkspaceDigestResult {
  digestId: string;
  workspaceName: string;
  digest: WeeklyDigestOutput;
  recipients: DigestRecipient[];
  generatedAt: string;
}

export class WorkspaceNotFoundError extends Error {
  constructor(workspaceId: string) {
    super(`Workspace not found: ${workspaceId}`);
    this.name = "WorkspaceNotFoundError";
  }
}

const WEEK_MS = 7 * 86_400_000;

export async function listActiveWorkspaceIds(db: Db): Promise<string[]> {
  const rows = await db.select({ id: workspaces.id }).from(workspaces);
  return rows.map((r) => r.id);
}

export async function gatherDigestInput(db: Db, workspaceId: string) {
  const wsRows = await db.select().from(workspaces).where(eq(workspaces.id, workspaceId)).limit(1);
  const ws = wsRows[0];
  if (!ws) {
    throw new WorkspaceNotFoundError(workspaceId);
  }

  const cutoff = new Date(Date.now() - WEEK_MS).toISOString().split("T")[0];

  const wsMembers = await db.select().from(members).where(eq(members.workspaceId, workspaceId));
  const wsStandups = await db.select().from(standups).where(eq(standups.workspaceId, workspaceId));
  const wsResearch = await db.select().from(researchEntries).where(eq(researchEntries.workspaceId, workspaceId));
  const wsBacklog = await db
    .select()
    .from(backlogItems)
    .where(eq(backlogItems.workspaceId, workspaceId))
    .orderBy(backlogItems.rank);

  const standupIds = wsStandups.map((s) => s.id);
  const wsNeeds =
    standupIds.length > 0
      ? await db
          .select()
          .from(crossDisciplineNeeds)
          .where(and(inArray(crossDisciplineNeeds.standupId, standupIds), eq(crossDisciplineNeeds.resolved, false)))
      : [];

  const memberOf = (memberId: string) => wsMembers.find((m) => m.id === memberId);
  const recentStandups = wsStandups.filter((s) => s.entryDate >= cutoff);
  const recentResearch = wsResearch.filter((e) => e.entryDate >= cutoff);

  const aiInput = {
    workspaceName: ws.name,
    standups: recentStandups.map((s) => {
      const m = memberOf(s.memberId);
      return {
        name: m ? m.email.split("@")[0] : "teammate",
        role: m ? m.role : "SE",
        yesterday: s.yesterday,
        today: s.today,
        blockers: s.blockers,
      };
    }),
    research: recentResearch.map((e) => ({ title: e.title, rawContent: e.rawContent })),
    backlog: wsBacklog.map((b) => ({
      title: b.title,
      status: b.status,
      priority: b.priority,
      score: b.opportunityScore,
    })),
    unresolvedNeeds: wsNeeds.map((n) => {
      const s = wsStandups.find((st) => st.id === n.standupId);
      const m = s ? memberOf(s.memberId) : undefined;
      return {
        memberName: m ? m.email.split("@")[0] : "teammate",
        targetRole: n.targetRole,
        description: n.description,
      };
    }),
  };

  return { workspace: ws, members: wsMembers, aiInput };
}

export async function runWorkspaceDigest(
  db: Db,
  config: DigestAiConfig,
  workspaceId: string,
): Promise<WorkspaceDigestResult> {
  const { workspace, members: wsMembers, aiInput } = await gatherDigestInput(db, workspaceId);

  const digest = await runAiJson<WeeklyDigestOutput>("weekly-digest:v1", aiInput, {
    apiKey: config.geminiApiKey,
    model: config.geminiModel,
  });

  const digestId = crypto.randomUUID();
  const generatedAt = new Date().toISOString();
  await db.insert(digests).values({ id: digestId, workspaceId, ...digest });

  return {
    digestId,
    workspaceName: workspace.name,
    digest,
    generatedAt,
    recipients: wsMembers.map((m) => ({ email: m.email, receivesDigestEmail: m.receivesDigestEmail })),
  };
}

const DEFAULT_MAILCHANNELS_URL = "https://api.mailchannels.net/tx/v1/send";

function escapeHtml(value: string) {
  return String(value).replace(/[&<>"']/g, (c) => {
    const map: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
    return map[c];
  });
}

function buildDigestEmail(workspaceName: string, digest: WeeklyDigestOutput) {
  const name = escapeHtml(workspaceName);
  const shipped = escapeHtml(digest.shipped || "No updates submitted.");
  const blockers = escapeHtml(digest.blockers || "No blockers reported.");
  const research = escapeHtml(digest.researchPriority || "No new research signals.");
  const needs = escapeHtml(digest.unresolvedNeeds || "No open needs.");
  const focus = escapeHtml(digest.suggestedFocus || "No suggested focus.");

  const subject = `${workspaceName} — Weekly Digest`;
  const text = [
    `Workspace: ${workspaceName}`,
    "",
    `Shipped: ${digest.shipped || "No updates submitted."}`,
    `Blockers: ${digest.blockers || "No blockers reported."}`,
    `Research signals: ${digest.researchPriority || "No new research signals."}`,
    `Unresolved needs: ${digest.unresolvedNeeds || "No open needs."}`,
    `Suggested focus: ${digest.suggestedFocus || "No suggested focus."}`,
  ].join("\n");

  const html = `
    <h2>${name} — Weekly Digest</h2>
    <p><strong>Shipped:</strong> ${shipped}</p>
    <p><strong>Blockers:</strong> ${blockers}</p>
    <p><strong>Research signals:</strong> ${research}</p>
    <p><strong>Unresolved needs:</strong> ${needs}</p>
    <p><strong>Suggested focus:</strong> ${focus}</p>
  `.trim();

  return { subject, text, html };
}

export interface SendDigestEmailsArgs {
  mailFrom?: string;
  mailchannelsUrl?: string;
  workspaceName: string;
  digest: WeeklyDigestOutput;
  recipients: DigestRecipient[];
}

export async function sendDigestEmails({
  mailFrom,
  mailchannelsUrl,
  workspaceName,
  digest,
  recipients,
}: SendDigestEmailsArgs): Promise<{ sent: number; skipped: boolean }> {
  if (!mailFrom) {
    console.warn("Digest email skipped: MAIL_FROM is not configured.");
    return { sent: 0, skipped: true };
  }

  const targets = recipients.filter((r) => r.receivesDigestEmail);
  if (targets.length === 0) {
    return { sent: 0, skipped: false };
  }

  const mailUrl = mailchannelsUrl || DEFAULT_MAILCHANNELS_URL;
  const { subject, text, html } = buildDigestEmail(workspaceName, digest);
  let sent = 0;

  for (const recipient of targets) {
    try {
      const response = await fetch(mailUrl, {
        method: "POST",
        headers: { "content-type": "application/json" },
        signal: AbortSignal.timeout(10000),
        body: JSON.stringify({
          personalizations: [{ to: [{ email: recipient.email }] }],
          from: { email: mailFrom, name: "TeamOS" },
          subject,
          content: [
            { type: "text/plain", value: text },
            { type: "text/html", value: html },
          ],
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error(`Failed to send digest email to ${recipient.email}:`, errorText);
      } else {
        sent++;
      }
    } catch (error) {
      console.error(`Failed to send digest email to ${recipient.email}:`, error);
    }
  }

  return { sent, skipped: false };
}
