// in-memory repository — zero-config fallback when no database url; deterministic seed (no date.now/random at module scope)
import type { TeamRole } from "@teamos/contracts";
import type {
  Repository,
  Workspace,
  Member,
  Standup,
  CrossDisciplineNeed,
  ResearchEntry,
  ResearchSynthesis,
  BacklogItem,
  BacklogResearchLink,
  Digest,
  NewWorkspace,
  NewMember,
  NewStandup,
  NewNeed,
  NewResearchEntry,
  NewBacklogItem,
  NewBacklogLink,
  NewDigest,
  UnresolvedNeed,
  DigestInput,
} from "./types";

const SEED_TS = "2026-05-31T08:00:00.000Z";
let seedCounter = 0;
const seedId = () => `00000000-0000-4000-8000-${String(++seedCounter).padStart(12, "0")}`;

interface Store {
  workspaces: (Workspace & { createdAt: string; updatedAt: string })[];
  members: (Member & { createdAt: string; updatedAt: string })[];
  standups: (Standup & { createdAt: string; updatedAt: string })[];
  needs: (CrossDisciplineNeed & { resolvedAt: string | null; createdAt: string; updatedAt: string })[];
  research: (ResearchEntry & { createdAt: string; updatedAt: string })[];
  syntheses: ResearchSynthesis[];
  backlog: (BacklogItem & { createdAt: string; updatedAt: string })[];
  links: (BacklogResearchLink & { createdAt: string })[];
  digests: (Digest & { generatedAt: string })[];
}

function seed(): Store {
  const workspaceId = "00000000-0000-4000-8000-000000000001";
  const store: Store = {
    workspaces: [
      { id: workspaceId, name: "Atlas Product Team", sprintName: "Activation Sprint 07", sprintEndDate: "2026-06-12", createdAt: SEED_TS, updatedAt: SEED_TS },
    ],
    members: [],
    standups: [],
    needs: [],
    research: [],
    syntheses: [],
    backlog: [],
    links: [],
    digests: [],
  };

  const mockMembers: { id: string; role: TeamRole; authUserId: string; email: string }[] = [
    { id: "member-pm", role: "PM", authUserId: "user_mock_pm", email: "mira@teamos.dev" },
    { id: "member-se", role: "SE", authUserId: "user_mock_se", email: "dev@teamos.dev" },
    { id: "member-designer", role: "DESIGNER", authUserId: "user_mock_designer", email: "isha@teamos.dev" },
    { id: "member-ai", role: "AI_ENGINEER", authUserId: "user_mock_ai", email: "arjun@teamos.dev" },
  ];
  for (const m of mockMembers) {
    store.members.push({ ...m, workspaceId, receivesDigestEmail: true, createdAt: SEED_TS, updatedAt: SEED_TS });
  }

  const standupId1 = seedId();
  store.standups.push({
    id: standupId1, workspaceId, memberId: "member-pm", entryDate: "2026-05-31",
    yesterday: "Closed the activation success metric definition and cleaned up the invite funnel questions.",
    today: "Writing acceptance criteria for research-linked backlog items.",
    blockers: "Need engineering input on event naming before analytics can be finalized.",
    createdAt: SEED_TS, updatedAt: SEED_TS,
  });
  store.needs.push({
    id: seedId(), standupId: standupId1, targetRole: "SE",
    description: "Review event taxonomy for onboarding drop-off.",
    resolved: false, resolvedAt: null, createdAt: SEED_TS, updatedAt: SEED_TS,
  });

  const standupId2 = seedId();
  store.standups.push({
    id: standupId2, workspaceId, memberId: "member-se", entryDate: "2026-05-31",
    yesterday: "Added workspace shell routing and mocked the realtime standup stream contract.",
    today: "Implementing persistence boundaries for research entries and backlog evidence links.",
    blockers: "Waiting on BetterAuth workspace membership mapping decision.",
    createdAt: SEED_TS, updatedAt: SEED_TS,
  });

  const standupId3 = seedId();
  store.standups.push({
    id: standupId3, workspaceId, memberId: "member-designer", entryDate: "2026-05-31",
    yesterday: "Mapped the research vault reading flow and quote selection state.",
    today: "Testing dense backlog list states on mobile.", blockers: "No blockers.",
    createdAt: SEED_TS, updatedAt: SEED_TS,
  });
  store.needs.push({
    id: seedId(), standupId: standupId3, targetRole: "PM",
    description: "Prioritize which participant quotes must be visible in story review.",
    resolved: false, resolvedAt: null, createdAt: SEED_TS, updatedAt: SEED_TS,
  });

  store.standups.push({
    id: seedId(), workspaceId, memberId: "member-ai", entryDate: "2026-05-31",
    yesterday: "Outlined prompt inputs for synthesis and weekly digest generation.",
    today: "Defining output schemas so the AI layer can be swapped in cleanly later.", blockers: "No blockers.",
    createdAt: SEED_TS, updatedAt: SEED_TS,
  });

  const r1 = seedId(), r2 = seedId(), r3 = seedId();
  store.research.push(
    { id: r1, workspaceId, title: "Beta onboarding interviews", entryDate: "2026-05-29", participantDescription: "5 product leads at 20-80 person SaaS companies", rawContent: "We lose the reasoning behind backlog items two weeks after the research call. Our engineers spend too much time implementing things they don't fully understand.", createdAt: SEED_TS, updatedAt: SEED_TS },
    { id: r2, workspaceId, title: "Designer workflow diary study", entryDate: "2026-05-27", participantDescription: "3 interaction designers across early-stage teams", rawContent: "Standup updates are easy to skim, but needs from other roles disappear in Slack. Having them prominently featured inside our workspace feed until marked resolved would save so much time.", createdAt: SEED_TS, updatedAt: SEED_TS },
    { id: r3, workspaceId, title: "Engineering planning review", entryDate: "2026-05-24", participantDescription: "4 senior engineers working with AI product teams", rawContent: "I trust a story more when I can open the supporting research without hunting through docs. Just show me the exact quote explaining why we need this feature.", createdAt: SEED_TS, updatedAt: SEED_TS },
  );

  const b1 = seedId(), b2 = seedId(), b3 = seedId();
  store.backlog.push(
    { id: b1, workspaceId, title: "As a PM, I want backlog items linked to research evidence so I can defend priority decisions.", description: "Ensure that product stories are backed by direct user feedback quotes stored in the Research Vault.", status: "IN_PROGRESS", priority: "HIGH", opportunityScore: 94.2, rank: 1, createdAt: SEED_TS, updatedAt: SEED_TS },
    { id: b2, workspaceId, title: "As an engineer, I want cross-discipline needs in my daily view so I can unblock teammates sooner.", description: "Surface need tags in the standup feed as actionable, highlight-style cards until explicitly closed.", status: "TODO", priority: "HIGH", opportunityScore: 81.5, rank: 2, createdAt: SEED_TS, updatedAt: SEED_TS },
    { id: b3, workspaceId, title: "As a designer, I want research syntheses to show recurring pain points by frequency.", description: "Trigger Claude-based AI synthesis over all interview data inside the vault to reveal ranked pain points.", status: "TODO", priority: "MEDIUM", opportunityScore: 68.0, rank: 3, createdAt: SEED_TS, updatedAt: SEED_TS },
  );
  store.links.push(
    { backlogItemId: b1, researchEntryId: r1, quote: "We lose the reasoning behind backlog items two weeks after the research call.", createdAt: SEED_TS },
    { backlogItemId: b2, researchEntryId: r2, quote: "Standup updates are easy to skim, but needs from other roles disappear in Slack.", createdAt: SEED_TS },
    { backlogItemId: b3, researchEntryId: r3, quote: "I trust a story more when I can open the supporting research without hunting through docs.", createdAt: SEED_TS },
  );

  store.digests.push({
    id: seedId(), workspaceId,
    shipped: "Workspace shell, role model, standup contract, and research-to-backlog schema.",
    blockers: "BetterAuth membership mapping and final transcript upload storage decision.",
    researchPriority: "Evidence-linked backlog review is the strongest recurring need.",
    unresolvedNeeds: "PM needs SE review on activation analytics naming.",
    suggestedFocus: "Make the backlog evidence review usable before adding AI synthesis.",
    generatedAt: SEED_TS,
  });

  return store;
}

const store = seed();
const WEEK_MS = 7 * 86_400_000;

export const memoryRepository: Repository = {
  workspaces: {
    async get(id) {
      return store.workspaces.find((w) => w.id === id) ?? null;
    },
    async listForUser(authUserId) {
      const ids = new Set(store.members.filter((m) => m.authUserId === authUserId).map((m) => m.workspaceId));
      return store.workspaces.filter((w) => ids.has(w.id));
    },
    async create(data: NewWorkspace) {
      store.workspaces.push({ ...data, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
    },
  },

  members: {
    async listByWorkspace(workspaceId) {
      return store.members.filter((m) => m.workspaceId === workspaceId);
    },
    async findByUser(workspaceId, authUserId) {
      return store.members.find((m) => m.workspaceId === workspaceId && m.authUserId === authUserId) ?? null;
    },
    async create(data: NewMember) {
      store.members.push({ ...data, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
    },
    async setDigestPreference(workspaceId, authUserId, enabled) {
      for (const m of store.members) {
        if (m.workspaceId === workspaceId && m.authUserId === authUserId) m.receivesDigestEmail = enabled;
      }
    },
  },

  standups: {
    async listByDate(workspaceId, date) {
      return store.standups.filter((s) => s.workspaceId === workspaceId && s.entryDate === date);
    },
    async create(data: NewStandup) {
      store.standups.push({ ...data, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
    },
  },

  needs: {
    async forStandups(standupIds) {
      return store.needs.filter((n) => standupIds.includes(n.standupId));
    },
    async listUnresolved(workspaceId) {
      const wsStandups = store.standups.filter((s) => s.workspaceId === workspaceId);
      const ids = new Set(wsStandups.map((s) => s.id));
      const result: UnresolvedNeed[] = [];
      for (const n of store.needs) {
        if (!ids.has(n.standupId) || n.resolved) continue;
        const s = wsStandups.find((st) => st.id === n.standupId)!;
        const m = store.members.find((mem) => mem.id === s.memberId);
        result.push({
          id: n.id,
          memberName: m ? m.email.split("@")[0] : "teammate",
          targetRole: n.targetRole,
          description: n.description,
        });
      }
      return result;
    },
    async create(data: NewNeed) {
      store.needs.push({ ...data, resolved: false, resolvedAt: null, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
    },
    async resolve(needId) {
      for (const n of store.needs) {
        if (n.id === needId) { n.resolved = true; n.resolvedAt = new Date().toISOString(); }
      }
    },
    async findWorkspace(needId) {
      const need = store.needs.find((n) => n.id === needId);
      if (!need) return null;
      return store.standups.find((s) => s.id === need.standupId)?.workspaceId ?? null;
    },
    async resolveTargetingRole(workspaceId, role) {
      const ids = new Set(store.standups.filter((s) => s.workspaceId === workspaceId).map((s) => s.id));
      for (const n of store.needs) {
        if (ids.has(n.standupId) && n.targetRole === role && !n.resolved) {
          n.resolved = true;
          n.resolvedAt = new Date().toISOString();
        }
      }
    },
  },

  research: {
    async list(workspaceId) {
      return store.research
        .filter((e) => e.workspaceId === workspaceId)
        .sort((a, b) => b.entryDate.localeCompare(a.entryDate));
    },
    async byIds(ids) {
      return store.research.filter((e) => ids.includes(e.id));
    },
    async create(data: NewResearchEntry) {
      store.research.push({ ...data, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
    },
    async markSynthesesStale(workspaceId) {
      for (const s of store.syntheses) {
        if (s.workspaceId === workspaceId) s.stale = true;
      }
    },
    async getSynthesis(workspaceId) {
      return store.syntheses.find((s) => s.workspaceId === workspaceId) ?? null;
    },
    async upsertSynthesis(workspaceId, output) {
      const generatedAt = new Date().toISOString();
      const idx = store.syntheses.findIndex((s) => s.workspaceId === workspaceId);
      const record: ResearchSynthesis = {
        id: idx >= 0 ? store.syntheses[idx].id : seedId(),
        workspaceId,
        output,
        stale: false,
        generatedAt,
      };
      if (idx >= 0) store.syntheses[idx] = record;
      else store.syntheses.push(record);
      return { generatedAt };
    },
  },

  backlog: {
    async list(workspaceId) {
      return store.backlog.filter((i) => i.workspaceId === workspaceId).sort((a, b) => a.rank - b.rank);
    },
    async linksForItems(itemIds) {
      return store.links.filter((l) => itemIds.includes(l.backlogItemId));
    },
    async nextRank(workspaceId) {
      return store.backlog.filter((i) => i.workspaceId === workspaceId).length + 1;
    },
    async create(item: NewBacklogItem, links: NewBacklogLink[]) {
      store.backlog.push({ ...item, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
      for (const l of links) {
        store.links.push({ ...l, createdAt: new Date().toISOString() });
      }
    },
    async itemsForScoring(workspaceId) {
      const items = store.backlog.filter((i) => i.workspaceId === workspaceId);
      return items.map((item) => {
        const itemLinks = store.links.filter((l) => l.backlogItemId === item.id);
        const linkIds = itemLinks.map((l) => l.researchEntryId);
        const dates = store.research.filter((e) => linkIds.includes(e.id)).map((e) => e.entryDate).sort();
        return {
          id: item.id,
          linkedResearchCount: itemLinks.length,
          newestResearchDate: dates.length > 0 ? dates[dates.length - 1] : null,
        };
      });
    },
    async applyScores(updates) {
      for (const u of updates) {
        const item = store.backlog.find((i) => i.id === u.id);
        if (item) { item.opportunityScore = u.score; item.rank = u.rank; }
      }
    },
  },

  digests: {
    async list(workspaceId) {
      return store.digests
        .filter((d) => d.workspaceId === workspaceId)
        .sort((a, b) => String(b.generatedAt).localeCompare(String(a.generatedAt)));
    },
    async create(data: NewDigest) {
      store.digests.push({ ...data, generatedAt: new Date().toISOString() });
    },
    async gatherInput(workspaceId): Promise<DigestInput | null> {
      const ws = store.workspaces.find((w) => w.id === workspaceId);
      if (!ws) return null;

      const cutoff = new Date(Date.now() - WEEK_MS).toISOString().split("T")[0];
      const wsMembers = store.members.filter((m) => m.workspaceId === workspaceId);
      const wsStandups = store.standups.filter((s) => s.workspaceId === workspaceId);
      const standupIds = new Set(wsStandups.map((s) => s.id));
      const memberOf = (memberId: string) => wsMembers.find((m) => m.id === memberId);

      const aiInput = {
        workspaceName: ws.name,
        standups: wsStandups
          .filter((s) => s.entryDate >= cutoff)
          .map((s) => {
            const m = memberOf(s.memberId);
            return {
              name: m ? m.email.split("@")[0] : "teammate",
              role: m ? m.role : "SE",
              yesterday: s.yesterday,
              today: s.today,
              blockers: s.blockers,
            };
          }),
        research: store.research
          .filter((e) => e.workspaceId === workspaceId && e.entryDate >= cutoff)
          .map((e) => ({ title: e.title, rawContent: e.rawContent })),
        backlog: store.backlog
          .filter((i) => i.workspaceId === workspaceId)
          .sort((a, b) => a.rank - b.rank)
          .map((b) => ({ title: b.title, status: b.status, priority: b.priority, score: b.opportunityScore })),
        unresolvedNeeds: store.needs
          .filter((n) => standupIds.has(n.standupId) && !n.resolved)
          .map((n) => {
            const s = wsStandups.find((st) => st.id === n.standupId);
            const m = s ? memberOf(s.memberId) : undefined;
            return {
              memberName: m ? m.email.split("@")[0] : "teammate",
              targetRole: n.targetRole,
              description: n.description,
            };
          }),
      };

      return {
        workspaceName: ws.name,
        aiInput,
        recipients: wsMembers.map((m) => ({ email: m.email, receivesDigestEmail: m.receivesDigestEmail })),
      };
    },
  },
};
