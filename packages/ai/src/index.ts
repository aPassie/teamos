// all ai calls go through here — gemini with structured json output; throws when no api key is configured, never silently fakes a response

export type AiPromptVersion = "research-synthesis:v1" | "weekly-digest:v1";

export interface PainPoint {
  title: string;
  frequency: number;
  description: string;
}

export interface ResearchSynthesisOutput {
  painPoints: PainPoint[];
  workarounds: string[];
  howMightWe: string[];
}

export interface WeeklyDigestOutput {
  shipped: string;
  blockers: string;
  researchPriority: string;
  unresolvedNeeds: string;
  suggestedFocus: string;
}

export interface AiConfig {
  apiKey?: string;
  model?: string;
}

const DEFAULT_MODEL = "gemini-flash-latest";
const GEMINI_BASE = "https://generativelanguage.googleapis.com/v1beta/models";
const MAX_ATTEMPTS = 2;

const SYNTHESIS_SCHEMA: Record<string, unknown> = {
  type: "object",
  properties: {
    painPoints: {
      type: "array",
      items: {
        type: "object",
        properties: {
          title: { type: "string" },
          frequency: { type: "integer" },
          description: { type: "string" },
        },
        required: ["title", "frequency", "description"],
        propertyOrdering: ["title", "frequency", "description"],
      },
    },
    workarounds: { type: "array", items: { type: "string" } },
    howMightWe: { type: "array", items: { type: "string" } },
  },
  required: ["painPoints", "workarounds", "howMightWe"],
  propertyOrdering: ["painPoints", "workarounds", "howMightWe"],
};

const DIGEST_SCHEMA: Record<string, unknown> = {
  type: "object",
  properties: {
    shipped: { type: "string" },
    blockers: { type: "string" },
    researchPriority: { type: "string" },
    unresolvedNeeds: { type: "string" },
    suggestedFocus: { type: "string" },
  },
  required: ["shipped", "blockers", "researchPriority", "unresolvedNeeds", "suggestedFocus"],
  propertyOrdering: ["shipped", "blockers", "researchPriority", "unresolvedNeeds", "suggestedFocus"],
};

function buildPrompt(promptVersion: AiPromptVersion, input: any): string {
  if (promptVersion === "research-synthesis:v1") {
    const entries: any[] = input?.entries ?? [];
    const corpus = entries
      .map(
        (e, i) =>
          `Interview ${i + 1} — "${e.title}" (participant: ${e.participantDescription}; date: ${e.entryDate}):\n${e.rawContent}`,
      )
      .join("\n\n");

    return [
      "You are a senior UX researcher synthesising user interviews for a cross-functional product team.",
      "",
      "Read ALL of the following research entries:",
      "",
      corpus,
      "",
      "Produce a synthesis with:",
      '1. "painPoints": the top FIVE recurring pain points, ranked by how frequently they appear across the entries. For each include a short "title", an integer "frequency" (how many entries reference it), and a one-sentence "description". Return at most 5.',
      '2. "workarounds": concrete user workarounds observed in the entries.',
      '3. "howMightWe": three to five "How Might We…" statements derived from the pain points.',
      "",
      "Ground everything in the actual content above — do not invent generic items.",
    ].join("\n");
  }

  if (promptVersion === "weekly-digest:v1") {
    const standups: any[] = input?.standups ?? [];
    const research: any[] = input?.research ?? [];
    const backlog: any[] = input?.backlog ?? [];
    const needs: any[] = input?.unresolvedNeeds ?? [];

    const standupBlock =
      standups
        .map((s) => `- ${s.name} (${s.role}) | done: ${s.yesterday} | today: ${s.today} | blockers: ${s.blockers}`)
        .join("\n") || "(no standups submitted this week)";
    const researchBlock =
      research.map((r) => `- ${r.title}: ${String(r.rawContent).slice(0, 240)}`).join("\n") ||
      "(no new research this week)";
    const backlogBlock =
      backlog.map((b) => `- [${b.status}/${b.priority}, score ${b.score}] ${b.title}`).join("\n") ||
      "(backlog empty)";
    const needsBlock =
      needs.map((n) => `- ${n.memberName} needs ${n.targetRole}: ${n.description}`).join("\n") ||
      "(no unresolved cross-discipline needs)";

    return [
      `You are the chief of staff for the product squad "${input?.workspaceName ?? "the team"}". Write a concise weekly digest.`,
      "Each field should be 2–4 sentences, specific, and grounded in the data below.",
      "",
      `STANDUPS THIS WEEK:\n${standupBlock}`,
      "",
      `NEW RESEARCH:\n${researchBlock}`,
      "",
      `BACKLOG:\n${backlogBlock}`,
      "",
      `UNRESOLVED CROSS-DISCIPLINE NEEDS:\n${needsBlock}`,
      "",
      "Return five fields:",
      '- "shipped": what the team shipped or progressed last week.',
      '- "blockers": recurring blockers that appeared across multiple standups.',
      '- "researchPriority": what the research data suggests should be prioritised next.',
      '- "unresolvedNeeds": cross-discipline needs that went unresolved.',
      '- "suggestedFocus": one suggested focus for the coming week.',
    ].join("\n");
  }

  throw new Error(`Unsupported prompt version: ${promptVersion}`);
}

function schemaFor(promptVersion: AiPromptVersion): Record<string, unknown> {
  return promptVersion.startsWith("research-synthesis") ? SYNTHESIS_SCHEMA : DIGEST_SCHEMA;
}

function parseJson<T>(text: string): T {
  const cleaned = text
    .trim()
    .replace(/^```(?:json)?/i, "")
    .replace(/```$/i, "")
    .trim();
  return JSON.parse(cleaned) as T;
}

async function callGemini<T>(
  apiKey: string,
  model: string,
  prompt: string,
  schema: Record<string, unknown>,
): Promise<T> {
  const url = `${GEMINI_BASE}/${model}:generateContent?key=${apiKey}`;
  const body = {
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: {
      responseMimeType: "application/json",
      responseSchema: schema,
      temperature: 0.4,
    },
  };

  let lastError: unknown;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    if (attempt > 1) {
      await new Promise((resolve) => setTimeout(resolve, 300 * (attempt - 1)));
    }
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(30000),
      });

      if (!res.ok) {
        const detail = await res.text();
        throw new Error(`Gemini HTTP ${res.status}: ${detail.slice(0, 300)}`);
      }

      const data: any = await res.json();
      const text: string =
        data?.candidates?.[0]?.content?.parts?.map((p: any) => p.text ?? "").join("") ?? "";
      if (!text) {
        const reason = data?.candidates?.[0]?.finishReason ?? "no content";
        throw new Error(`Gemini returned an empty response (${reason}).`);
      }
      return parseJson<T>(text);
    } catch (error) {
      lastError = error;
    }
  }

  throw new Error(`AI request failed after ${MAX_ATTEMPTS} attempts: ${String(lastError)}`);
}

export async function runAiJson<TOutput>(
  promptVersion: AiPromptVersion,
  inputData?: any,
  config?: AiConfig,
): Promise<TOutput> {
  if (!config?.apiKey) {
    throw new Error("GEMINI_API_KEY is not configured — AI features are unavailable until it is set.");
  }
  const model = config.model || DEFAULT_MODEL;
  const prompt = buildPrompt(promptVersion, inputData);
  return callGemini<TOutput>(config.apiKey, model, prompt, schemaFor(promptVersion));
}
