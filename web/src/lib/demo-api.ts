// localstorage demo backend — every api endpoint over a seeded local store, same shapes as the real worker


import { displayName, initials } from "./people";

type Role = "PM" | "SE" | "DESIGNER" | "AI_ENGINEER";

interface Workspace { id: string; name: string; sprintName: string; sprintEndDate: string }
interface Member { id: string; workspaceId: string; authUserId: string; name: string; email: string; role: Role; receivesDigestEmail: boolean }
interface Standup { id: string; workspaceId: string; memberId: string; entryDate: string; yesterday: string; today: string; blockers: string }
interface Need { id: string; standupId: string; targetRole: Role; description: string; resolved: boolean }
interface Research { id: string; workspaceId: string; title: string; entryDate: string; participantDescription: string; rawContent: string; fileUrl?: string }
interface Synthesis { workspaceId: string; output: any; stale: boolean; generatedAt: string }
interface Backlog { id: string; workspaceId: string; title: string; description: string; status: string; priority: string; opportunityScore: number; rank: number }
interface Link { backlogItemId: string; researchEntryId: string; quote: string }
interface Digest { id: string; workspaceId: string; shipped: string; blockers: string; researchPriority: string; unresolvedNeeds: string; suggestedFocus: string; generatedAt: string }

type Plan = "GROWTH" | "ENTERPRISE";
type OrgRole = "OWNER" | "ADMIN" | "MEMBER";
type InviteStatus = "PENDING" | "ACCEPTED" | "REVOKED";
interface Organization { id: string; name: string; ownerUserId: string; plan: Plan }
interface Subscription { organizationId: string; plan: Plan; status: "TRIALING" | "ACTIVE" | "PAST_DUE" | "CANCELED"; seats: number; interval: "MONTH" | "YEAR"; pricePerSeat: number | null; currentPeriodEnd: string; trialEndsAt: string | null }
interface OrgMember { id: string; organizationId: string; userId: string; name: string; email: string; orgRole: OrgRole }
interface Invitation { id: string; organizationId: string; workspaceId?: string; email: string; orgRole: OrgRole; workspaceRole: Role; token: string; status: InviteStatus; invitedBy: string; createdAt: string; expiresAt: string }

interface DB {
  organization: Organization;
  subscription: Subscription;
  orgMembers: OrgMember[];
  invitations: Invitation[];
  workspaces: Workspace[];
  members: Member[];
  standups: Standup[];
  needs: Need[];
  research: Research[];
  syntheses: Synthesis[];
  backlog: Backlog[];
  links: Link[];
  digests: Digest[];
}

const PLAN_LIMITS: Record<
  Plan,
  { label: string; workspaces: number; seats: number; basePrice: number | null; overagePrice: number | null; includedSeats: number | null }
> = {
  GROWTH: { label: "Growth", workspaces: 3, seats: Infinity, basePrice: 9.99, overagePrice: 2, includedSeats: 15 },
  ENTERPRISE: { label: "Enterprise", workspaces: Infinity, seats: Infinity, basePrice: null, overagePrice: null, includedSeats: null },
};

function seatsUsed(db: DB): number {
  return db.orgMembers.length + db.invitations.filter((i) => i.status === "PENDING").length;
}

const STORE_KEY = "teamos-demo-db-v5";
const CURRENT_USER = { authUserId: "user_demo_priya", name: "Priya Nair", email: "priya@teamos.com" };

const uid = () =>
  (typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : `id-${Math.random().toString(36).slice(2)}-${Date.now()}`);

function isoDaysAgo(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
const nowIso = () => new Date().toISOString();

function opportunityScore(linkedCount: number, newestDate: string | null): number {
  const evidence = Math.min(linkedCount * 18, 72);
  let recency = 0;
  if (newestDate) {
    const ageDays = (Date.now() - new Date(newestDate).getTime()) / 86_400_000;
    recency = Math.max(0, 28 - ageDays);
  }
  return Math.round((evidence + recency) * 10) / 10;
}

function mockSynthesis(entries: Research[]) {
  const kw = entries.map((e) => e.rawContent.toLowerCase()).join(" ");
  const painPoints = [
    { title: "Tool fragmentation across the squad", frequency: Math.max(entries.length, 3), description: "Context and decisions scatter across Slack, Notion, Jira, and Figma." },
    { title: "Cross-discipline dependencies stall", frequency: kw.includes("block") || kw.includes("need") ? 4 : 3, description: "Designers and engineers lose days waiting on each other with no shared place to track it." },
    { title: "Backlog disconnected from research", frequency: kw.includes("backlog") || kw.includes("research") ? 4 : 2, description: "Engineers don't trust priorities because the supporting evidence lives elsewhere." },
    { title: "Status-meeting fatigue", frequency: kw.includes("meeting") || kw.includes("sync") ? 3 : 2, description: "Teams burn hours in syncs that could be an async feed." },
    { title: "Lost user voice during build", frequency: 1, description: "Raw quotes rarely resurface once a story reaches implementation." },
  ].slice(0, 5);
  return {
    painPoints,
    workarounds: [
      "PMs copy interview notes into Slack threads to keep engineers in the loop.",
      "Designers paste Figma links into tickets that engineers routinely miss.",
      "Squads hold recurring 'quick syncs' just to unblock simple dependencies.",
    ],
    howMightWe: [
      "How might we link backlog items directly to the user quotes that justify them?",
      "How might we surface cross-discipline needs in a daily feed until they're resolved?",
      "How might we auto-summarise the week so teams can skip the status meeting?",
    ],
  };
}

function mockDigest(db: DB, ws: Workspace) {
  const standups = db.standups.filter((s) => s.workspaceId === ws.id);
  const research = db.research.filter((e) => e.workspaceId === ws.id);
  const backlog = db.backlog.filter((b) => b.workspaceId === ws.id).sort((a, b) => a.rank - b.rank);
  const done = standups.map((s) => s.yesterday).filter(Boolean);
  const blockers = standups.map((s) => s.blockers).filter((b) => b && !["no blockers", "none"].includes(b.toLowerCase()));
  return {
    shipped: done.length ? done.slice(0, 3).join("; ") : "Workspace shell, standup feed, and the evidence-linked backlog.",
    blockers: blockers.length ? blockers.slice(0, 2).join(". ") : "Coordination overhead between design and engineering on analytics events.",
    researchPriority: research.length
      ? `Across ${research.length} research entries, evidence-linked backlog review is the strongest recurring signal.`
      : "Linking backlog cards to raw interview quotes increases engineering trust.",
    unresolvedNeeds: "A designer is still awaiting engineering feedback on onboarding drop-off events.",
    suggestedFocus: backlog.length ? `Define acceptance criteria for "${backlog[0].title.slice(0, 56)}".` : "Make the backlog evidence review fully usable.",
  };
}

function seed(): DB {
  const ws1 = "00000000-0000-4000-8000-000000000001";
  const ws2 = "00000000-0000-4000-8000-000000000002";

  const members: Member[] = [
    { id: "m-you", workspaceId: ws1, authUserId: CURRENT_USER.authUserId, name: "Priya Nair", email: "priya@teamos.com", role: "PM", receivesDigestEmail: true },
    { id: "m-dev", workspaceId: ws1, authUserId: "u-marcus", name: "Marcus Chen", email: "marcus@teamos.com", role: "SE", receivesDigestEmail: true },
    { id: "m-lena", workspaceId: ws1, authUserId: "u-sofia", name: "Sofia Almeida", email: "sofia@teamos.com", role: "SE", receivesDigestEmail: false },
    { id: "m-isha", workspaceId: ws1, authUserId: "u-daniel", name: "Daniel Park", email: "daniel@teamos.com", role: "DESIGNER", receivesDigestEmail: true },
    { id: "m-arjun", workspaceId: ws1, authUserId: "u-aisha", name: "Aisha Khan", email: "aisha@teamos.com", role: "AI_ENGINEER", receivesDigestEmail: true },
    { id: "m-liam", workspaceId: ws1, authUserId: "u-liam", name: "Liam Foster", email: "liam@teamos.com", role: "SE", receivesDigestEmail: true },
    { id: "m-nadia", workspaceId: ws1, authUserId: "u-nadia", name: "Nadia Rahman", email: "nadia@teamos.com", role: "DESIGNER", receivesDigestEmail: true },
    { id: "m-tom", workspaceId: ws1, authUserId: "u-tom", name: "Tom Becker", email: "tom@teamos.com", role: "SE", receivesDigestEmail: false },
    { id: "m-elena", workspaceId: ws1, authUserId: "u-elena", name: "Elena Rossi", email: "elena@teamos.com", role: "PM", receivesDigestEmail: true },
    { id: "m-kenji", workspaceId: ws1, authUserId: "u-kenji", name: "Kenji Sato", email: "kenji@teamos.com", role: "AI_ENGINEER", receivesDigestEmail: true },
    { id: "m-grace", workspaceId: ws1, authUserId: "u-grace", name: "Grace Okafor", email: "grace@teamos.com", role: "SE", receivesDigestEmail: true },
    { id: "m-hannah", workspaceId: ws1, authUserId: "u-hannah", name: "Hannah Lee", email: "hannah@teamos.com", role: "DESIGNER", receivesDigestEmail: false },
    { id: "m-mateo", workspaceId: ws1, authUserId: "u-mateo", name: "Mateo Silva", email: "mateo@teamos.com", role: "SE", receivesDigestEmail: true },
    { id: "m-yuki", workspaceId: ws1, authUserId: "u-yuki", name: "Yuki Watanabe", email: "yuki@teamos.com", role: "AI_ENGINEER", receivesDigestEmail: true },
    { id: "m-noah", workspaceId: ws1, authUserId: "u-noah", name: "Noah Klein", email: "noah@teamos.com", role: "SE", receivesDigestEmail: true },
    { id: "m2-you", workspaceId: ws2, authUserId: CURRENT_USER.authUserId, name: "Priya Nair", email: "priya@teamos.com", role: "PM", receivesDigestEmail: true },
    { id: "m2-jonas", workspaceId: ws2, authUserId: "u-jonas", name: "Jonas Weber", email: "jonas@northpeak.io", role: "SE", receivesDigestEmail: true },
    { id: "m2-mei", workspaceId: ws2, authUserId: "u-mei", name: "Mei Tanaka", email: "mei@northpeak.io", role: "DESIGNER", receivesDigestEmail: true },
    { id: "m2-diego", workspaceId: ws2, authUserId: "u-diego", name: "Diego Santos", email: "diego@northpeak.io", role: "SE", receivesDigestEmail: true },
    { id: "m2-omar", workspaceId: ws2, authUserId: "u-omar", name: "Omar Haddad", email: "omar@northpeak.io", role: "AI_ENGINEER", receivesDigestEmail: false },
  ];

  const standups: Standup[] = [];
  const needs: Need[] = [];
  const push = (m: string, day: number, y: string, t: string, b: string, need?: { role: Role; desc: string; resolved?: boolean }) => {
    const id = uid();
    standups.push({ id, workspaceId: ws1, memberId: m, entryDate: isoDaysAgo(day), yesterday: y, today: t, blockers: b });
    if (need) needs.push({ id: uid(), standupId: id, targetRole: need.role, description: need.desc, resolved: need.resolved ?? false });
  };

  push("m-you", 0, "Closed the activation metric definition and groomed the top of the backlog.", "Writing acceptance criteria for the evidence-linked stories.", "Need engineering input on event naming before analytics ships.", { role: "SE", desc: "Confirm the onboarding event taxonomy." });
  push("m-dev", 0, "Wired the research→backlog linking and shipped the score badge.", "Reviewing opportunity-score edge cases with the Go service.", "No blockers.");
  push("m-isha", 0, "Mapped the vault reading flow and quote-selection states.", "Testing dense backlog list states on mobile.", "Waiting on copy for empty states.", { role: "PM", desc: "Decide which participant quotes are must-show in story review." });
  push("m-arjun", 0, "Tuned the synthesis prompt and digest output schema.", "Validating structured JSON output against the contract.", "No blockers.");
  push("m-you", 1, "Interviewed two beta teams; logged transcripts into the vault.", "Synthesising pain points from this week's research.", "No blockers.");
  push("m-dev", 1, "Migrated the API to the neon-http driver; dropped node_compat.", "Adding fetch timeouts + indexes.", "Flaky local Postgres — using the in-memory store.", { role: "AI_ENGINEER", desc: "Sanity-check the digest token budget." , resolved: true });
  push("m-lena", 1, "Built the realtime Durable Object SSE feed with heartbeats.", "Hardening reconnect + dead-client pruning.", "No blockers.");
  push("m-isha", 2, "Explored the bento landing direction and the hub concept.", "Refining the dark workspace palette.", "No blockers.");
  push("m-arjun", 2, "Drafted the weekly-digest Cloudflare Workflow steps.", "Wiring the Monday cron fan-out.", "Need the workspace list query.", { role: "SE", desc: "Expose a 'list my workspaces' endpoint." , resolved: true });
  push("m-you", 3, "Ran the PRD gap analysis and prioritised the AI layer.", "Speccing the research synthesis feature.", "No blockers.");

  const push2 = (m: string, day: number, y: string, t: string, b: string, need?: { role: Role; desc: string; resolved?: boolean }) => {
    const id = uid();
    standups.push({ id, workspaceId: ws2, memberId: m, entryDate: isoDaysAgo(day), yesterday: y, today: t, blockers: b });
    if (need) needs.push({ id: uid(), standupId: id, targetRole: need.role, description: need.desc, resolved: need.resolved ?? false });
  };
  push2("m2-you", 0, "Cut the onboarding funnel from 7 steps to 3 in the spec.", "Reviewing activation from last week's cohort.", "Need design on the bank-connect empty state.", { role: "DESIGNER", desc: "Design the failed bank-link empty state." });
  push2("m2-jonas", 0, "Shipped Plaid bank-link retry logic.", "Adding error states for failed connections.", "No blockers.");
  push2("m2-mei", 0, "Redesigned the first-run checklist.", "Prototyping the savings-goal celebration.", "Waiting on welcome-screen copy.", { role: "PM", desc: "Approve the welcome-screen copy." });
  push2("m2-omar", 0, "Got expense categorization to 94% accuracy.", "Building anomaly-detection alerts.", "No blockers.");
  push2("m2-diego", 1, "Migrated onboarding to the new step framework.", "Wiring per-step analytics events.", "No blockers.");
  push2("m2-you", 1, "Interviewed three freelancers about their first week.", "Synthesising onboarding drop-off insights.", "No blockers.");
  push2("m2-jonas", 2, "Cut the signup form from 9 fields to 4.", "Load-testing the bank webhook.", "Plaid sandbox flakiness.", { role: "AI_ENGINEER", desc: "Validate categorization on the new signup cohort.", resolved: true });
  push2("m2-mei", 2, "Audited mobile onboarding on small screens.", "Fixing tap targets on goal setup.", "No blockers.");

  const research: Research[] = [
    { id: uid(), workspaceId: ws1, title: "Beta onboarding interviews", entryDate: isoDaysAgo(2), participantDescription: "5 product leads at 20–80 person SaaS teams", rawContent: "We lose the reasoning behind backlog items two weeks after the research call. Engineers end up building things they don't fully understand." },
    { id: uid(), workspaceId: ws1, title: "Designer workflow diary study", entryDate: isoDaysAgo(4), participantDescription: "3 interaction designers across early-stage teams", rawContent: "Needs from other roles vanish in Slack. Having them pinned in the workspace feed until resolved would save us so much time." },
    { id: uid(), workspaceId: ws1, title: "Engineering planning review", entryDate: isoDaysAgo(6), participantDescription: "4 senior engineers on AI product teams", rawContent: "I trust a story more when I can open the supporting research without hunting through docs. Just show me the exact quote." },
    { id: uid(), workspaceId: ws1, title: "Standup habits survey", entryDate: isoDaysAgo(8), participantDescription: "12 ICs across PM/Eng/Design", rawContent: "Daily sync calls wreck maker time. Most updates could be async — we only need the meeting for actual blockers." },
    { id: uid(), workspaceId: ws1, title: "PM prioritisation interviews", entryDate: isoDaysAgo(10), participantDescription: "6 product managers", rawContent: "Defending priorities is painful when the evidence is scattered. I want a score I can point to that's tied to real user research." },
    { id: uid(), workspaceId: ws1, title: "Weekly status pain points", entryDate: isoDaysAgo(13), participantDescription: "Founder + 2 leads", rawContent: "Fridays disappear into writing the status update. If the tool could draft it from the week's activity, that's hours back." },
    { id: uid(), workspaceId: ws1, title: "Cross-functional handoff study", entryDate: isoDaysAgo(16), participantDescription: "Design + Eng pairs", rawContent: "Handoffs stall because the 'why' isn't attached to the 'what'. Context lives in someone's head or a stale doc." },
  ];

  const synthGeneratedAt = new Date();
  synthGeneratedAt.setDate(synthGeneratedAt.getDate() - 1);
  const syntheses: Synthesis[] = [
    { workspaceId: ws1, output: mockSynthesis(research), stale: false, generatedAt: synthGeneratedAt.toISOString() },
  ];

  const backlogDefs: { title: string; desc: string; status: string; priority: string; links: { ri: number; quote: string }[] }[] = [
    { title: "As a PM, I want backlog items linked to research so I can defend priorities.", desc: "Each story maps to the user quotes that justify it, surfaced on the card.", status: "IN_PROGRESS", priority: "HIGH", links: [{ ri: 0, quote: "We lose the reasoning behind backlog items two weeks after the research call." }, { ri: 4, quote: "I want a score I can point to that's tied to real user research." }] },
    { title: "As an engineer, I want cross-discipline needs in my daily view.", desc: "Surface need tags in the standup feed as highlighted cards until resolved.", status: "TODO", priority: "HIGH", links: [{ ri: 1, quote: "Needs from other roles vanish in Slack." }] },
    { title: "As a designer, I want research syntheses ranked by frequency.", desc: "Run AI synthesis over the vault to reveal top pain points + How-Might-We.", status: "TODO", priority: "MEDIUM", links: [{ ri: 2, quote: "Just show me the exact quote." }] },
    { title: "As a lead, I want an async standup feed instead of a daily call.", desc: "A live activity stream grouped by role; meetings only for real blockers.", status: "IN_PROGRESS", priority: "HIGH", links: [{ ri: 3, quote: "Daily sync calls wreck maker time." }] },
    { title: "As a founder, I want the weekly status drafted automatically.", desc: "Generate a Monday digest from the week's standups, research, and backlog.", status: "TODO", priority: "MEDIUM", links: [{ ri: 5, quote: "If the tool could draft it from the week's activity, that's hours back." }] },
    { title: "As a team, we want handoffs to carry their context.", desc: "Attach the 'why' (research) to the 'what' (story) at handoff.", status: "TODO", priority: "LOW", links: [{ ri: 6, quote: "Handoffs stall because the 'why' isn't attached to the 'what'." }] },
    { title: "As an AI engineer, I want a single shared AI module.", desc: "All model calls route through one module with retries + prompt versioning.", status: "DONE", priority: "MEDIUM", links: [] },
    { title: "As an engineer, I want opportunity scores I can re-sync.", desc: "Recompute and re-rank the backlog via the scoring service on demand.", status: "IN_PROGRESS", priority: "MEDIUM", links: [{ ri: 4, quote: "A score I can point to." }] },
    { title: "As a PM, I want to invite teammates by role.", desc: "Add PM/SE/Designer/AI members scoped to a workspace.", status: "DONE", priority: "LOW", links: [] },
  ];

  const backlog: Backlog[] = [];
  const links: Link[] = [];
  backlogDefs.forEach((d, i) => {
    const id = uid();
    const linkedDates = d.links.map((l) => research[l.ri]?.entryDate).filter(Boolean).sort();
    const newest = linkedDates.length ? linkedDates[linkedDates.length - 1] : null;
    backlog.push({
      id, workspaceId: ws1, title: d.title, description: d.desc, status: d.status, priority: d.priority,
      opportunityScore: opportunityScore(d.links.length, newest), rank: i + 1,
    });
    d.links.forEach((l) => research[l.ri] && links.push({ backlogItemId: id, researchEntryId: research[l.ri].id, quote: l.quote }));
  });
  backlog.sort((a, b) => b.opportunityScore - a.opportunityScore).forEach((b, i) => (b.rank = i + 1));

  const digests: Digest[] = [0, 7, 14].map((daysBack) => {
    const at = new Date();
    at.setDate(at.getDate() - daysBack);
    return {
      id: uid(), workspaceId: ws1,
      shipped: daysBack === 0 ? "Evidence-linked backlog, opportunity scoring, and the async standup feed." : "Workspace shell, role model, and the research vault.",
      blockers: "Event-naming alignment between design and engineering.",
      researchPriority: "Evidence-linked backlog review is the strongest recurring need.",
      unresolvedNeeds: "PM awaiting SE review on activation analytics naming.",
      suggestedFocus: daysBack === 0 ? "Ship the weekly digest and email delivery." : "Make the backlog evidence review fully usable.",
      generatedAt: at.toISOString(),
    };
  });

  const research2: Research[] = [
    { id: uid(), workspaceId: ws2, title: "Freelancer onboarding interviews", entryDate: isoDaysAgo(2), participantDescription: "6 freelancers (design, dev, consulting)", rawContent: "I gave up linking my bank twice — the error just said 'something went wrong' and I bailed." },
    { id: uid(), workspaceId: ws2, title: "First-week activation study", entryDate: isoDaysAgo(5), participantDescription: "9 new signups in their first week", rawContent: "If I don't see value in the first session I won't come back. Show me my actual spending immediately." },
    { id: uid(), workspaceId: ws2, title: "Signup friction survey", entryDate: isoDaysAgo(9), participantDescription: "40 trial users", rawContent: "Nine fields before I see anything? I bounced. Ask me the minimum and let me explore." },
    { id: uid(), workspaceId: ws2, title: "Savings-goal diary study", entryDate: isoDaysAgo(12), participantDescription: "5 long-term budgeters", rawContent: "The little celebration when I hit a goal is genuinely why I keep opening the app." },
    { id: uid(), workspaceId: ws2, title: "Categorization trust interviews", entryDate: isoDaysAgo(15), participantDescription: "7 power users", rawContent: "Auto-categorization is great until it tags rent as 'shopping' — then I stop trusting all of it." },
  ];
  research2.forEach((r) => research.push(r));

  const nSynthAt = new Date();
  nSynthAt.setDate(nSynthAt.getDate() - 2);
  syntheses.push({
    workspaceId: ws2, stale: false, generatedAt: nSynthAt.toISOString(),
    output: {
      painPoints: [
        { title: "Bank-linking failures kill activation", frequency: 4, description: "Opaque connection errors make new users abandon during setup." },
        { title: "No value shown in the first session", frequency: 3, description: "Users don't return if they don't see their own spending immediately." },
        { title: "Signup form is too long", frequency: 3, description: "Nine fields before any value causes drop-off at the top of the funnel." },
        { title: "Miscategorization erodes trust", frequency: 2, description: "A single wrong category makes users distrust the whole automation." },
        { title: "Goal celebrations drive retention", frequency: 2, description: "The reward moment is the strongest reported reason for continued use." },
      ],
      workarounds: [
        "Users retry bank-linking through their browser when the app fails.",
        "People re-categorize transactions in a spreadsheet they trust more.",
        "New users skip onboarding and poke around to find value themselves.",
      ],
      howMightWe: [
        "How might we make bank-linking failures recoverable with a clear next step?",
        "How might we show a freelancer their real spending within the first 60 seconds?",
        "How might we cut signup to the minimum and defer the rest?",
      ],
    },
  });

  const nDefs: { title: string; desc: string; status: string; priority: string; links: { ri: number; quote: string }[] }[] = [
    { title: "As a new user, I want to link my bank in under a minute.", desc: "Streamline the Plaid connect flow with clear progress and instant retry.", status: "IN_PROGRESS", priority: "HIGH", links: [{ ri: 0, quote: "I gave up linking my bank twice." }] },
    { title: "As a freelancer, I want to see my spending on first login.", desc: "Show a real spending snapshot before asking for anything else.", status: "TODO", priority: "HIGH", links: [{ ri: 1, quote: "Show me my actual spending immediately." }] },
    { title: "As a new user, I want a 4-field signup.", desc: "Collect only email, name, and goal up front; defer the rest.", status: "DONE", priority: "HIGH", links: [{ ri: 2, quote: "Nine fields before I see anything? I bounced." }] },
    { title: "As a user, I want a clear error when bank-linking fails.", desc: "Replace 'something went wrong' with the reason and a recovery action.", status: "TODO", priority: "HIGH", links: [{ ri: 0, quote: "The error just said 'something went wrong'." }] },
    { title: "As a user, I want to fix miscategorized expenses fast.", desc: "One-tap re-categorize that teaches the model over time.", status: "IN_PROGRESS", priority: "MEDIUM", links: [{ ri: 4, quote: "It tags rent as 'shopping' — then I stop trusting it." }] },
    { title: "As a user, I want a celebration when I hit a savings goal.", desc: "A delightful reward moment that reinforces the habit.", status: "TODO", priority: "MEDIUM", links: [{ ri: 3, quote: "The little celebration is why I keep opening the app." }] },
    { title: "As a PM, I want per-step onboarding analytics.", desc: "Instrument each onboarding step to pinpoint the drop-off.", status: "IN_PROGRESS", priority: "LOW", links: [] },
  ];
  nDefs.forEach((d) => {
    const id = uid();
    const dates = d.links.map((l) => research2[l.ri]?.entryDate).filter(Boolean).sort();
    const newest = dates.length ? dates[dates.length - 1] : null;
    backlog.push({ id, workspaceId: ws2, title: d.title, description: d.desc, status: d.status, priority: d.priority, opportunityScore: opportunityScore(d.links.length, newest), rank: 1 });
    d.links.forEach((l) => research2[l.ri] && links.push({ backlogItemId: id, researchEntryId: research2[l.ri].id, quote: l.quote }));
  });

  [0, 7].forEach((daysBack) => {
    const at = new Date();
    at.setDate(at.getDate() - daysBack);
    digests.push({
      id: uid(), workspaceId: ws2,
      shipped: daysBack === 0 ? "4-field signup, Plaid retry logic, and the new 3-step onboarding." : "Step-framework migration and per-step analytics.",
      blockers: "Plaid sandbox flakiness is slowing bank-link testing.",
      researchPriority: "Recoverable bank-linking errors are the top activation lever.",
      unresolvedNeeds: "PM owes Mei the final welcome-screen copy.",
      suggestedFocus: daysBack === 0 ? "Ship the failed-bank-link recovery flow." : "Show real spending in the first session.",
      generatedAt: at.toISOString(),
    });
  });

  [ws1, ws2].forEach((w) => {
    backlog.filter((b) => b.workspaceId === w).sort((a, b) => b.opportunityScore - a.opportunityScore).forEach((b, i) => (b.rank = i + 1));
  });

  const ORG_ID = "org-helio-labs";
  const organization: Organization = { id: ORG_ID, name: "Helio Labs", ownerUserId: CURRENT_USER.authUserId, plan: "GROWTH" };
  const periodEnd = new Date(); periodEnd.setDate(periodEnd.getDate() + 19);
  const subscription: Subscription = {
    organizationId: ORG_ID, plan: "GROWTH", status: "ACTIVE", seats: 15, interval: "MONTH",
    pricePerSeat: 9.99, currentPeriodEnd: periodEnd.toISOString(), trialEndsAt: null,
  };
  const orgMembers: OrgMember[] = [
    { id: "om-priya", organizationId: ORG_ID, userId: CURRENT_USER.authUserId, name: "Priya Nair", email: "priya@teamos.com", orgRole: "OWNER" },
    { id: "om-marcus", organizationId: ORG_ID, userId: "u-marcus", name: "Marcus Chen", email: "marcus@teamos.com", orgRole: "ADMIN" },
    { id: "om-sofia", organizationId: ORG_ID, userId: "u-sofia", name: "Sofia Almeida", email: "sofia@teamos.com", orgRole: "MEMBER" },
    { id: "om-daniel", organizationId: ORG_ID, userId: "u-daniel", name: "Daniel Park", email: "daniel@teamos.com", orgRole: "MEMBER" },
    { id: "om-aisha", organizationId: ORG_ID, userId: "u-aisha", name: "Aisha Khan", email: "aisha@teamos.com", orgRole: "MEMBER" },
    { id: "om-liam", organizationId: ORG_ID, userId: "u-liam", name: "Liam Foster", email: "liam@teamos.com", orgRole: "MEMBER" },
    { id: "om-nadia", organizationId: ORG_ID, userId: "u-nadia", name: "Nadia Rahman", email: "nadia@teamos.com", orgRole: "MEMBER" },
    { id: "om-tom", organizationId: ORG_ID, userId: "u-tom", name: "Tom Becker", email: "tom@teamos.com", orgRole: "MEMBER" },
    { id: "om-elena", organizationId: ORG_ID, userId: "u-elena", name: "Elena Rossi", email: "elena@teamos.com", orgRole: "ADMIN" },
    { id: "om-kenji", organizationId: ORG_ID, userId: "u-kenji", name: "Kenji Sato", email: "kenji@teamos.com", orgRole: "MEMBER" },
    { id: "om-grace", organizationId: ORG_ID, userId: "u-grace", name: "Grace Okafor", email: "grace@teamos.com", orgRole: "MEMBER" },
    { id: "om-hannah", organizationId: ORG_ID, userId: "u-hannah", name: "Hannah Lee", email: "hannah@teamos.com", orgRole: "MEMBER" },
    { id: "om-mateo", organizationId: ORG_ID, userId: "u-mateo", name: "Mateo Silva", email: "mateo@teamos.com", orgRole: "MEMBER" },
    { id: "om-yuki", organizationId: ORG_ID, userId: "u-yuki", name: "Yuki Watanabe", email: "yuki@teamos.com", orgRole: "MEMBER" },
    { id: "om-noah", organizationId: ORG_ID, userId: "u-noah", name: "Noah Klein", email: "noah@teamos.com", orgRole: "MEMBER" },
    { id: "om-jonas", organizationId: ORG_ID, userId: "u-jonas", name: "Jonas Weber", email: "jonas@northpeak.io", orgRole: "MEMBER" },
    { id: "om-mei", organizationId: ORG_ID, userId: "u-mei", name: "Mei Tanaka", email: "mei@northpeak.io", orgRole: "MEMBER" },
    { id: "om-diego", organizationId: ORG_ID, userId: "u-diego", name: "Diego Santos", email: "diego@northpeak.io", orgRole: "MEMBER" },
    { id: "om-omar", organizationId: ORG_ID, userId: "u-omar", name: "Omar Haddad", email: "omar@northpeak.io", orgRole: "MEMBER" },
  ];
  const inviteExpiry = new Date(); inviteExpiry.setDate(inviteExpiry.getDate() + 7);
  const invitations: Invitation[] = [
    { id: "inv-ravi", organizationId: ORG_ID, workspaceId: ws1, email: "ravi.menon@helio.io", orgRole: "MEMBER", workspaceRole: "SE", token: "tok-ravi", status: "PENDING", invitedBy: CURRENT_USER.authUserId, createdAt: nowIso(), expiresAt: inviteExpiry.toISOString() },
  ];

  return {
    organization, subscription, orgMembers, invitations,
    workspaces: [
      { id: ws1, name: "TeamOS", sprintName: "Sprint 14 · Async Core", sprintEndDate: isoDaysAgo(-9) },
      { id: ws2, name: "Northpeak", sprintName: "Onboarding Revamp", sprintEndDate: isoDaysAgo(-21) },
    ],
    members, standups, needs, research, syntheses, backlog, links, digests,
  };
}

let cache: DB | null = null;

function load(): DB {
  if (cache) return cache;
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      cache = JSON.parse(raw) as DB;
      return cache;
    }
  } catch {
    /* ignore */
  }
  cache = seed();
  save();
  return cache;
}

function save() {
  try {
    if (cache) localStorage.setItem(STORE_KEY, JSON.stringify(cache));
  } catch {
    /* ignore */
  }
}

/** Wipe the demo store (handy for testing). */
export function resetDemo() {
  cache = seed();
  save();
}

class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function demoFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  await new Promise((r) => setTimeout(r, 160));

  const db = load();
  const method = (options.method || "GET").toUpperCase();
  const [rawPath, query = ""] = path.split("?");
  const params = new URLSearchParams(query);
  let body: any = {};
  if (options.body && typeof options.body === "string") {
    try { body = JSON.parse(options.body); } catch { body = {}; }
  }

  try {
    const res = route(db, method, rawPath, params, body);
    save();
    return res as T;
  } catch (e) {
    if (e instanceof HttpError) throw new Error(e.message);
    throw e;
  }
}

function route(db: DB, method: string, path: string, q: URLSearchParams, body: any): unknown {
  const wsId = () => q.get("workspaceId") || body.workspaceId;

  if (method === "GET" && path === "/workspaces") {
    const mine = new Set(db.members.filter((m) => m.authUserId === CURRENT_USER.authUserId).map((m) => m.workspaceId));
    return { workspaces: db.workspaces.filter((w) => mine.has(w.id)) };
  }
  const wsMatch = path.match(/^\/workspaces\/([^/]+)$/);
  if (method === "GET" && wsMatch) {
    const ws = db.workspaces.find((w) => w.id === wsMatch[1]);
    if (!ws) throw new HttpError(404, "Workspace not found");
    const members = db.members.filter((m) => m.workspaceId === ws.id);
    const me = members.find((m) => m.authUserId === CURRENT_USER.authUserId);
    return { workspace: ws, members, activeUserRole: me ? me.role : null };
  }
  if (method === "POST" && path === "/workspaces") {
    const limits = PLAN_LIMITS[db.organization.plan];
    if (limits.workspaces !== Infinity && db.workspaces.length >= limits.workspaces) {
      throw new HttpError(402, `Workspace limit reached on ${limits.label} (${limits.workspaces}). Upgrade to Enterprise for unlimited workspaces.`);
    }
    const id = uid();
    db.workspaces.push({ id, name: body.name, sprintName: body.sprintName, sprintEndDate: body.sprintEndDate });
    const memberId = uid();
    db.members.push({ id: memberId, workspaceId: id, authUserId: CURRENT_USER.authUserId, name: CURRENT_USER.name, email: CURRENT_USER.email, role: "PM", receivesDigestEmail: true });
    return { ok: true, workspaceId: id, memberId, role: "PM" };
  }

  if (method === "GET" && path === "/me") {
    const om = db.orgMembers.find((m) => m.userId === CURRENT_USER.authUserId);
    return {
      user: { id: CURRENT_USER.authUserId, name: CURRENT_USER.name, email: CURRENT_USER.email },
      orgRole: om?.orgRole ?? "MEMBER",
      organization: { id: db.organization.id, name: db.organization.name, plan: db.organization.plan },
    };
  }
  if (method === "GET" && path === "/organization") {
    const limits = PLAN_LIMITS[db.organization.plan];
    return {
      organization: db.organization,
      subscription: db.subscription,
      plan: {
        key: db.organization.plan,
        label: limits.label,
        basePrice: limits.basePrice,
        overagePrice: limits.overagePrice,
        includedSeats: limits.includedSeats,
      },
      seatsUsed: seatsUsed(db),
      seatsTotal: limits.seats === Infinity ? null : limits.seats,
      workspacesUsed: db.workspaces.length,
      workspacesLimit: limits.workspaces === Infinity ? null : limits.workspaces,
      members: db.orgMembers,
      invitations: db.invitations.filter((i) => i.status === "PENDING"),
    };
  }
  if (method === "POST" && (path === "/organization/invitations" || path === "/members/invite")) {
    const limits = PLAN_LIMITS[db.organization.plan];
    if (limits.seats !== Infinity && seatsUsed(db) >= limits.seats) {
      throw new HttpError(402, `Seat limit reached on ${limits.label} (${limits.seats} seats). Upgrade to invite more teammates.`);
    }
    const email = String(body.email || "").trim();
    if (!email) throw new HttpError(400, "Email is required");
    if (db.orgMembers.some((m) => m.email.toLowerCase() === email.toLowerCase())) throw new HttpError(409, "That person is already in your organization.");
    if (db.invitations.some((i) => i.status === "PENDING" && i.email.toLowerCase() === email.toLowerCase())) throw new HttpError(409, "An invite is already pending for that email.");
    const expires = new Date(); expires.setDate(expires.getDate() + 7);
    const inv: Invitation = {
      id: uid(), organizationId: db.organization.id, workspaceId: body.workspaceId,
      email, orgRole: body.orgRole === "ADMIN" ? "ADMIN" : "MEMBER",
      workspaceRole: (body.workspaceRole || body.role || "SE") as Role,
      token: `tok-${uid().slice(0, 8)}`, status: "PENDING", invitedBy: CURRENT_USER.authUserId,
      createdAt: nowIso(), expiresAt: expires.toISOString(),
    };
    db.invitations.push(inv);
    return { ok: true, invitation: inv };
  }
  if (method === "GET" && path === "/organization/invitations") {
    return { invitations: db.invitations.filter((i) => i.status === "PENDING") };
  }
  const acceptMatch = path.match(/^\/invitations\/([^/]+)\/accept$/);
  if (method === "POST" && acceptMatch) {
    const inv = db.invitations.find((i) => i.id === acceptMatch[1]);
    if (!inv || inv.status !== "PENDING") throw new HttpError(404, "Invitation not found");
    inv.status = "ACCEPTED";
    const userId = `u-${uid().slice(0, 8)}`;
    const name = inv.email.split("@")[0].split(/[._-]/).map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
    if (!db.orgMembers.some((m) => m.email.toLowerCase() === inv.email.toLowerCase())) {
      db.orgMembers.push({ id: uid(), organizationId: inv.organizationId, userId, name, email: inv.email, orgRole: inv.orgRole });
    }
    if (inv.workspaceId) {
      db.members.push({ id: uid(), workspaceId: inv.workspaceId, authUserId: userId, name, email: inv.email, role: inv.workspaceRole, receivesDigestEmail: true });
    }
    db.invitations = db.invitations.filter((i) => i.status !== "ACCEPTED");
    return { ok: true };
  }
  const revokeMatch = path.match(/^\/invitations\/([^/]+)\/revoke$/);
  if (method === "POST" && revokeMatch) {
    db.invitations = db.invitations.filter((i) => i.id !== revokeMatch[1]);
    return { ok: true };
  }

  if (method === "GET" && path === "/standups") {
    const ws = wsId();
    const date = q.get("date") || isoDaysAgo(0);
    const members = db.members.filter((m) => m.workspaceId === ws);
    const feed = db.standups.filter((s) => s.workspaceId === ws && s.entryDate === date);
    const feedIds = new Set(feed.map((s) => s.id));
    const feedNeeds = db.needs.filter((n) => feedIds.has(n.standupId));
    const items = feed.map((s) => {
      const m = members.find((x) => x.id === s.memberId) || ({ email: "unknown@teamos.dev", role: "SE" } as Member);
      const need = feedNeeds.find((n) => n.standupId === s.id);
      return {
        id: s.id,
        member: { name: displayName(m), role: m.role, initials: initials(m) },
        yesterday: s.yesterday, today: s.today, blockers: s.blockers,
        need: need ? { id: need.id, targetRole: need.targetRole, description: need.description, resolved: need.resolved } : undefined,
      };
    });
    const wsStandupIds = new Set(db.standups.filter((s) => s.workspaceId === ws).map((s) => s.id));
    const unresolvedNeeds = db.needs.filter((n) => wsStandupIds.has(n.standupId) && !n.resolved).map((n) => {
      const s = db.standups.find((st) => st.id === n.standupId)!;
      const m = members.find((mem) => mem.id === s.memberId);
      return { id: n.id, memberName: m ? displayName(m) : "teammate", targetRole: n.targetRole, description: n.description };
    });
    return { standups: items, unresolvedNeeds };
  }
  if (method === "POST" && path === "/standups") {
    const member = db.members.find((m) => m.workspaceId === body.workspaceId && m.authUserId === CURRENT_USER.authUserId);
    if (!member) throw new HttpError(403, "Member not found in workspace");
    const wsStandupIds = new Set(db.standups.filter((s) => s.workspaceId === body.workspaceId).map((s) => s.id));
    db.needs.forEach((n) => { if (wsStandupIds.has(n.standupId) && n.targetRole === member.role && !n.resolved) n.resolved = true; });
    const id = uid();
    db.standups.push({ id, workspaceId: body.workspaceId, memberId: member.id, entryDate: body.date, yesterday: body.yesterday, today: body.today, blockers: body.blockers });
    const hasNeed = !!body.needTargetRole && !!body.needDescription;
    const needId = uid();
    if (hasNeed) db.needs.push({ id: needId, standupId: id, targetRole: body.needTargetRole, description: body.needDescription, resolved: false });
    return {
      ok: true,
      standup: {
        id, workspaceId: body.workspaceId, date: body.date,
        member: { name: displayName(member), role: member.role, initials: initials(member) },
        yesterday: body.yesterday, today: body.today, blockers: body.blockers,
        need: hasNeed ? { id: needId, targetRole: body.needTargetRole, description: body.needDescription, resolved: false } : undefined,
      },
    };
  }
  const resolveMatch = path.match(/^\/needs\/([^/]+)\/resolve$/);
  if (method === "POST" && resolveMatch) {
    const n = db.needs.find((x) => x.id === resolveMatch[1]);
    if (n) n.resolved = true;
    return { ok: true };
  }

  if (method === "GET" && path === "/research") {
    const ws = wsId();
    const entries = db.research.filter((e) => e.workspaceId === ws).sort((a, b) => b.entryDate.localeCompare(a.entryDate));
    return { entries };
  }
  if (method === "POST" && path === "/research/uploads") {
    return { ok: true, fileUrl: `demo://research-files/${uid()}`, key: uid() };
  }
  if (method === "POST" && path === "/research") {
    const id = uid();
    db.research.push({ id, workspaceId: body.workspaceId, title: body.title, entryDate: body.date, participantDescription: body.participantDescription, rawContent: body.rawContent, fileUrl: body.fileUrl });
    db.syntheses.forEach((s) => { if (s.workspaceId === body.workspaceId) s.stale = true; });
    return { ok: true, entryId: id };
  }
  if (method === "POST" && path === "/research/synthesize") {
    const ws = wsId();
    const entries = db.research.filter((e) => e.workspaceId === ws);
    if (entries.length === 0) throw new HttpError(400, "No research entries to synthesize");
    const output = mockSynthesis(entries);
    const generatedAt = nowIso();
    const existing = db.syntheses.find((s) => s.workspaceId === ws);
    if (existing) { existing.output = output; existing.stale = false; existing.generatedAt = generatedAt; }
    else db.syntheses.push({ workspaceId: ws, output, stale: false, generatedAt });
    return { ok: true, synthesis: { output, stale: false, generatedAt } };
  }
  if (method === "GET" && path === "/research/synthesis") {
    const ws = wsId();
    return { synthesis: db.syntheses.find((s) => s.workspaceId === ws) || null };
  }

  if (method === "GET" && path === "/backlog") {
    const ws = wsId();
    const items = db.backlog.filter((b) => b.workspaceId === ws).sort((a, b) => a.rank - b.rank);
    const itemIds = new Set(items.map((i) => i.id));
    const links = db.links.filter((l) => itemIds.has(l.backlogItemId));
    const backlog = items.map((item) => {
      const il = links.filter((l) => l.backlogItemId === item.id);
      return { id: item.id, title: item.title, description: item.description, status: item.status, priority: item.priority, score: item.opportunityScore, evidence: il.length, researchLinks: il.map((l) => ({ researchEntryId: l.researchEntryId, quote: l.quote })) };
    });
    return { backlog };
  }
  if (method === "POST" && path === "/backlog") {
    const linked: string[] = body.researchEntryIds || [];
    const entries = db.research.filter((e) => linked.includes(e.id));
    const dates = entries.map((e) => e.entryDate).sort();
    const newest = dates.length ? dates[dates.length - 1] : null;
    const id = uid();
    const rank = db.backlog.filter((b) => b.workspaceId === body.workspaceId).length + 1;
    db.backlog.push({ id, workspaceId: body.workspaceId, title: body.title, description: body.description, status: body.status, priority: body.priority, opportunityScore: opportunityScore(linked.length, newest), rank });
    linked.forEach((rid) => {
      const e = db.research.find((x) => x.id === rid);
      db.links.push({ backlogItemId: id, researchEntryId: rid, quote: e ? e.rawContent.slice(0, 160) : "Supporting interview insight." });
    });
    return { ok: true, backlogId: id, score: opportunityScore(linked.length, newest) };
  }
  if (method === "POST" && path === "/backlog/reorder") {
    const ws = wsId();
    const items = db.backlog.filter((b) => b.workspaceId === ws);
    const scored = items.map((item) => {
      const il = db.links.filter((l) => l.backlogItemId === item.id);
      const linkIds = new Set(il.map((l) => l.researchEntryId));
      const dates = db.research.filter((e) => linkIds.has(e.id)).map((e) => e.entryDate).sort();
      return { id: item.id, score: opportunityScore(il.length, dates.length ? dates[dates.length - 1] : null) };
    }).sort((a, b) => b.score - a.score).map((s, i) => ({ ...s, rank: i + 1 }));
    scored.forEach((s) => { const it = db.backlog.find((b) => b.id === s.id); if (it) { it.opportunityScore = s.score; it.rank = s.rank; } });
    return { ok: true, scoredItems: scored };
  }

  if (method === "GET" && path === "/digests") {
    const ws = wsId();
    const digests = db.digests.filter((d) => d.workspaceId === ws).sort((a, b) => b.generatedAt.localeCompare(a.generatedAt));
    return { digests };
  }
  if (method === "POST" && path === "/digests/generate") {
    const ws = db.workspaces.find((w) => w.id === body.workspaceId);
    if (!ws) throw new HttpError(404, "Workspace not found");
    const out = mockDigest(db, ws);
    const id = uid();
    const generatedAt = nowIso();
    db.digests.push({ id, workspaceId: ws.id, ...out, generatedAt });
    return { ok: true, digest: { id, ...out, generatedAt } };
  }
  if (method === "POST" && path === "/digests/preferences") {
    db.members.forEach((m) => { if (m.workspaceId === body.workspaceId && m.authUserId === CURRENT_USER.authUserId) m.receivesDigestEmail = body.enabled; });
    return { ok: true };
  }

  throw new HttpError(404, "Route not found");
}
