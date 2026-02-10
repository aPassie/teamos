// all ai calls go through here — gemini with structured json output, deterministic mock when no api key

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
  if (config?.apiKey) {
    const model = config.model || DEFAULT_MODEL;
    const prompt = buildPrompt(promptVersion, inputData);
    return callGemini<TOutput>(config.apiKey, model, prompt, schemaFor(promptVersion));
  }
  return runMock<TOutput>(promptVersion, inputData);
}

async function runMock<TOutput>(promptVersion: AiPromptVersion, inputData?: any): Promise<TOutput> {
  await new Promise((resolve) => setTimeout(resolve, 600));

  if (promptVersion.startsWith("research-synthesis")) {
    const entries = inputData?.entries || [];
    const keywords = entries.map((e: any) => String(e.rawContent).toLowerCase()).join(" ");

    const painPoints: PainPoint[] = [
      {
        title: "Information Fragmentation across Tools",
        frequency: entries.length > 0 ? entries.length : 5,
        description:
          "Teams lose context and design decisions because they are scattered across Notion, Jira, Slack, and Miro.",
      },
      {
        title: "Friction in Cross-Discipline Collaboration",
        frequency: keywords.includes("needs") || keywords.includes("blocker") ? 4 : 3,
        description:
          "Designers and engineers face latency resolving blocking issues due to the lack of a shared hub.",
      },
      {
        title: "Disconnection Between User Research and Product Backlog",
        frequency: keywords.includes("backlog") || keywords.includes("research") ? 3 : 2,
        description:
          "Engineers do not fully trust prioritisations because the supporting research is kept separate.",
      },
    ];

    const output: ResearchSynthesisOutput = {
      painPoints: painPoints.slice(0, 5),
      workarounds: [
        "Product managers copy-paste interview notes into Slack to keep engineers informed.",
        "Designers attach Figma links inside Jira tickets, which engineers often miss.",
        "Teams hold 30-minute sync meetings just to resolve simple dependency blocks.",
      ],
      howMightWe: [
        "How might we bridge raw user research quotes directly into backlog items so priorities are clear?",
        "How might we surface cross-discipline dependencies in a daily activity stream to unblock teammates faster?",
        "How might we automate the weekly digest so teams spend less time in status meetings?",
      ],
    };
    return output as unknown as TOutput;
  }

  if (promptVersion.startsWith("weekly-digest")) {
    const standups = inputData?.standups || [];
    const research = inputData?.research || [];
    const backlog = inputData?.backlog || [];

    const completed = standups.map((s: any) => s.yesterday).filter(Boolean);
    const blockers = standups
      .map((s: any) => s.blockers)
      .filter((b: any) => b && !["no blockers", "none"].includes(String(b).toLowerCase()));

    const output: WeeklyDigestOutput = {
      shipped:
        completed.length > 0
          ? completed.slice(0, 3).join("; ")
          : "Workspace shell, role model, standup contract, and research-to-backlog schema.",
      blockers:
        blockers.length > 0
          ? blockers.slice(0, 2).join(". ")
          : "Coordination overhead between designers and engineers on analytics event naming.",
      researchPriority:
        research.length > 0
          ? `Based on ${research.length} new research entr${research.length === 1 ? "y" : "ies"}, evidence-linked backlog review is the strongest recurring need.`
          : "Research signals indicate linking backlog cards to raw interview quotes increases engineering trust.",
      unresolvedNeeds: "A designer is still awaiting engineering feedback on onboarding drop-off patterns.",
      suggestedFocus:
        backlog.length > 0
          ? `Define acceptance criteria for the top story: "${String(backlog[0].title).slice(0, 60)}".`
          : "Make the backlog evidence review fully usable before layering in more AI.",
    };
    return output as unknown as TOutput;
  }

  throw new Error(`Unsupported prompt version: ${promptVersion}`);
}
