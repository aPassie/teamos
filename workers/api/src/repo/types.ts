// data-access contract — record/insert/view shapes + one repository interface for both backends
import type { TeamRole, BacklogStatus, Priority } from "@teamos/contracts";

export interface Workspace {
  id: string;
  name: string;
  sprintName: string;
  sprintEndDate: string;
}

export interface Member {
  id: string;
  workspaceId: string;
  authUserId: string;
  email: string;
  role: TeamRole;
  receivesDigestEmail: boolean;
}

export interface Standup {
  id: string;
  workspaceId: string;
  memberId: string;
  entryDate: string;
  yesterday: string;
  today: string;
  blockers: string;
}

export interface CrossDisciplineNeed {
  id: string;
  standupId: string;
  targetRole: TeamRole;
  description: string;
  resolved: boolean;
}

export interface ResearchEntry {
  id: string;
  workspaceId: string;
  title: string;
  entryDate: string;
  participantDescription: string;
  rawContent: string;
  fileUrl?: string | null;
}

export interface ResearchSynthesis {
  id: string;
  workspaceId: string;
  output: unknown;
  stale: boolean;
  generatedAt: string | Date;
}

export interface BacklogItem {
  id: string;
  workspaceId: string;
  title: string;
  description: string;
  status: BacklogStatus;
  priority: Priority;
  opportunityScore: number;
  rank: number;
}

export interface BacklogResearchLink {
  backlogItemId: string;
  researchEntryId: string;
  quote?: string | null;
}

export interface Digest {
  id: string;
  workspaceId: string;
  shipped: string;
  blockers: string;
  researchPriority: string;
  unresolvedNeeds: string;
  suggestedFocus: string;
  generatedAt: string | Date;
}

export interface UnresolvedNeed {
  id: string;
  memberName: string;
  targetRole: TeamRole;
  description: string;
}

export interface ScoringItem {
  id: string;
  linkedResearchCount: number;
  newestResearchDate: string | null;
}

export interface DigestAiInput {
  workspaceName: string;
  standups: { name: string; role: string; yesterday: string; today: string; blockers: string }[];
  research: { title: string; rawContent: string }[];
  backlog: { title: string; status: string; priority: string; score: number }[];
  unresolvedNeeds: { memberName: string; targetRole: string; description: string }[];
}

export interface DigestInput {
  workspaceName: string;
  aiInput: DigestAiInput;
  recipients: { email: string; receivesDigestEmail: boolean }[];
}

export type NewWorkspace = Workspace;
export type NewMember = Member;
export type NewStandup = Standup;
export interface NewNeed {
  id: string;
  standupId: string;
  targetRole: TeamRole;
  description: string;
}
export interface NewResearchEntry {
  id: string;
  workspaceId: string;
  title: string;
  entryDate: string;
  participantDescription: string;
  rawContent: string;
  fileUrl?: string;
}
export type NewBacklogItem = BacklogItem;
export interface NewBacklogLink {
  backlogItemId: string;
  researchEntryId: string;
  quote: string;
}
export interface NewDigest {
  id: string;
  workspaceId: string;
  shipped: string;
  blockers: string;
  researchPriority: string;
  unresolvedNeeds: string;
  suggestedFocus: string;
}

export interface Repository {
  workspaces: {
    get(id: string): Promise<Workspace | null>;
    listForUser(authUserId: string): Promise<Workspace[]>;
    create(data: NewWorkspace): Promise<void>;
  };
  members: {
    listByWorkspace(workspaceId: string): Promise<Member[]>;
    findByUser(workspaceId: string, authUserId: string): Promise<Member | null>;
    create(data: NewMember): Promise<void>;
    setDigestPreference(workspaceId: string, authUserId: string, enabled: boolean): Promise<void>;
  };
  standups: {
    listByDate(workspaceId: string, date: string): Promise<Standup[]>;
    create(data: NewStandup): Promise<void>;
  };
  needs: {
    forStandups(standupIds: string[]): Promise<CrossDisciplineNeed[]>;
    listUnresolved(workspaceId: string): Promise<UnresolvedNeed[]>;
    create(data: NewNeed): Promise<void>;
    resolve(needId: string): Promise<void>;
    findWorkspace(needId: string): Promise<string | null>;
    resolveTargetingRole(workspaceId: string, role: TeamRole): Promise<void>;
  };
  research: {
    list(workspaceId: string): Promise<ResearchEntry[]>;
    byIds(ids: string[]): Promise<ResearchEntry[]>;
    create(data: NewResearchEntry): Promise<void>;
    markSynthesesStale(workspaceId: string): Promise<void>;
    getSynthesis(workspaceId: string): Promise<ResearchSynthesis | null>;
    upsertSynthesis(workspaceId: string, output: unknown): Promise<{ generatedAt: string }>;
  };
  backlog: {
    list(workspaceId: string): Promise<BacklogItem[]>;
    linksForItems(itemIds: string[]): Promise<BacklogResearchLink[]>;
    nextRank(workspaceId: string): Promise<number>;
    create(item: NewBacklogItem, links: NewBacklogLink[]): Promise<void>;
    itemsForScoring(workspaceId: string): Promise<ScoringItem[]>;
    applyScores(updates: { id: string; score: number; rank: number }[]): Promise<void>;
  };
  digests: {
    list(workspaceId: string): Promise<Digest[]>;
    create(data: NewDigest): Promise<void>;
    gatherInput(workspaceId: string): Promise<DigestInput | null>;
  };
}
