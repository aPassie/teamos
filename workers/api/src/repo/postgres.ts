// postgres repository — drizzle queries against neon
import {
  createDb,
  workspaces,
  members,
  standups,
  crossDisciplineNeeds,
  researchEntries,
  researchSyntheses,
  backlogItems,
  backlogResearchLinks,
  digests,
} from "@teamos/db";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { gatherDigestInput, WorkspaceNotFoundError } from "@teamos/digest";
import type {
  Repository,
  NewWorkspace,
  NewMember,
  NewStandup,
  NewNeed,
  NewResearchEntry,
  NewBacklogItem,
  NewBacklogLink,
  NewDigest,
  UnresolvedNeed,
  ScoringItem,
  DigestAiInput,
  DigestInput,
} from "./types";

type Db = ReturnType<typeof createDb>;

export function postgresRepository(db: Db): Repository {
  return {
    workspaces: {
      async get(id) {
        const rows = await db.select().from(workspaces).where(eq(workspaces.id, id)).limit(1);
        return rows[0] ?? null;
      },
      async listForUser(authUserId) {
        const rows = await db
          .select({
            id: workspaces.id,
            name: workspaces.name,
            sprintName: workspaces.sprintName,
            sprintEndDate: workspaces.sprintEndDate,
          })
          .from(workspaces)
          .innerJoin(members, eq(members.workspaceId, workspaces.id))
          .where(eq(members.authUserId, authUserId));
        return rows;
      },
      async create(data: NewWorkspace) {
        await db.insert(workspaces).values({
          id: data.id,
          name: data.name,
          sprintName: data.sprintName,
          sprintEndDate: data.sprintEndDate,
        });
      },
    },

    members: {
      async listByWorkspace(workspaceId) {
        return db.select().from(members).where(eq(members.workspaceId, workspaceId));
      },
      async findByUser(workspaceId, authUserId) {
        const rows = await db
          .select()
          .from(members)
          .where(and(eq(members.workspaceId, workspaceId), eq(members.authUserId, authUserId)))
          .limit(1);
        return rows[0] ?? null;
      },
      async create(data: NewMember) {
        await db.insert(members).values(data);
      },
      async setDigestPreference(workspaceId, authUserId, enabled) {
        await db
          .update(members)
          .set({ receivesDigestEmail: enabled })
          .where(and(eq(members.workspaceId, workspaceId), eq(members.authUserId, authUserId)));
      },
    },

    standups: {
      async listByDate(workspaceId, date) {
        return db
          .select()
          .from(standups)
          .where(and(eq(standups.workspaceId, workspaceId), eq(standups.entryDate, date)));
      },
      async create(data: NewStandup) {
        await db.insert(standups).values(data);
      },
    },

    needs: {
      async forStandups(standupIds) {
        if (standupIds.length === 0) return [];
        return db.select().from(crossDisciplineNeeds).where(inArray(crossDisciplineNeeds.standupId, standupIds));
      },
      async listUnresolved(workspaceId): Promise<UnresolvedNeed[]> {
        const rows = await db
          .select({
            id: crossDisciplineNeeds.id,
            targetRole: crossDisciplineNeeds.targetRole,
            description: crossDisciplineNeeds.description,
            email: members.email,
          })
          .from(crossDisciplineNeeds)
          .innerJoin(standups, eq(crossDisciplineNeeds.standupId, standups.id))
          .innerJoin(members, eq(standups.memberId, members.id))
          .where(and(eq(standups.workspaceId, workspaceId), eq(crossDisciplineNeeds.resolved, false)));
        return rows.map((n) => ({
          id: n.id,
          memberName: n.email.split("@")[0],
          targetRole: n.targetRole,
          description: n.description,
        }));
      },
      async create(data: NewNeed) {
        await db.insert(crossDisciplineNeeds).values({ ...data, resolved: false });
      },
      async resolve(needId) {
        await db
          .update(crossDisciplineNeeds)
          .set({ resolved: true, resolvedAt: new Date() })
          .where(eq(crossDisciplineNeeds.id, needId));
      },
      async findWorkspace(needId) {
        const rows = await db
          .select({ workspaceId: standups.workspaceId })
          .from(crossDisciplineNeeds)
          .innerJoin(standups, eq(crossDisciplineNeeds.standupId, standups.id))
          .where(eq(crossDisciplineNeeds.id, needId))
          .limit(1);
        return rows[0]?.workspaceId ?? null;
      },
      async resolveTargetingRole(workspaceId, role) {
        await db
          .update(crossDisciplineNeeds)
          .set({ resolved: true, resolvedAt: new Date() })
          .where(
            and(
              inArray(
                crossDisciplineNeeds.standupId,
                db.select({ id: standups.id }).from(standups).where(eq(standups.workspaceId, workspaceId)),
              ),
              eq(crossDisciplineNeeds.targetRole, role),
              eq(crossDisciplineNeeds.resolved, false),
            ),
          );
      },
    },

    research: {
      async list(workspaceId) {
        return db
          .select()
          .from(researchEntries)
          .where(eq(researchEntries.workspaceId, workspaceId))
          .orderBy(desc(researchEntries.entryDate));
      },
      async byIds(ids) {
        if (ids.length === 0) return [];
        return db.select().from(researchEntries).where(inArray(researchEntries.id, ids));
      },
      async create(data: NewResearchEntry) {
        await db.insert(researchEntries).values(data);
      },
      async markSynthesesStale(workspaceId) {
        await db.update(researchSyntheses).set({ stale: true }).where(eq(researchSyntheses.workspaceId, workspaceId));
      },
      async getSynthesis(workspaceId) {
        const rows = await db
          .select()
          .from(researchSyntheses)
          .where(eq(researchSyntheses.workspaceId, workspaceId))
          .limit(1);
        return rows[0] ?? null;
      },
      async upsertSynthesis(workspaceId, output) {
        const generatedAt = new Date();
        const existing = await db
          .select({ id: researchSyntheses.id })
          .from(researchSyntheses)
          .where(eq(researchSyntheses.workspaceId, workspaceId))
          .limit(1);
        if (existing[0]) {
          await db
            .update(researchSyntheses)
            .set({ output, stale: false, generatedAt })
            .where(eq(researchSyntheses.workspaceId, workspaceId));
        } else {
          await db.insert(researchSyntheses).values({ id: crypto.randomUUID(), workspaceId, output, stale: false });
        }
        return { generatedAt: generatedAt.toISOString() };
      },
    },

    backlog: {
      async list(workspaceId) {
        return db.select().from(backlogItems).where(eq(backlogItems.workspaceId, workspaceId)).orderBy(backlogItems.rank);
      },
      async linksForItems(itemIds) {
        if (itemIds.length === 0) return [];
        return db.select().from(backlogResearchLinks).where(inArray(backlogResearchLinks.backlogItemId, itemIds));
      },
      async nextRank(workspaceId) {
        const rows = await db
          .select({ count: sql<number>`count(*)` })
          .from(backlogItems)
          .where(eq(backlogItems.workspaceId, workspaceId));
        return Number(rows[0]?.count ?? 0) + 1;
      },
      async create(item: NewBacklogItem, links: NewBacklogLink[]) {
        await db.insert(backlogItems).values(item);
        if (links.length > 0) {
          await db.insert(backlogResearchLinks).values(links);
        }
      },
      async itemsForScoring(workspaceId): Promise<ScoringItem[]> {
        const items = await db.select().from(backlogItems).where(eq(backlogItems.workspaceId, workspaceId));
        const itemIds = items.map((i) => i.id);
        if (itemIds.length === 0) return [];
        const links = await db.select().from(backlogResearchLinks).where(inArray(backlogResearchLinks.backlogItemId, itemIds));
        const rentries = await db.select().from(researchEntries).where(eq(researchEntries.workspaceId, workspaceId));
        return items.map((item) => {
          const itemLinks = links.filter((l) => l.backlogItemId === item.id);
          const linkIds = itemLinks.map((l) => l.researchEntryId);
          const dates = rentries.filter((e) => linkIds.includes(e.id)).map((e) => e.entryDate).sort();
          return {
            id: item.id,
            linkedResearchCount: itemLinks.length,
            newestResearchDate: dates.length > 0 ? dates[dates.length - 1] : null,
          };
        });
      },
      async applyScores(updates) {
        for (const u of updates) {
          await db.update(backlogItems).set({ opportunityScore: u.score, rank: u.rank }).where(eq(backlogItems.id, u.id));
        }
      },
    },

    digests: {
      async list(workspaceId) {
        return db.select().from(digests).where(eq(digests.workspaceId, workspaceId)).orderBy(desc(digests.generatedAt));
      },
      async create(data: NewDigest) {
        await db.insert(digests).values(data);
      },
      async gatherInput(workspaceId): Promise<DigestInput | null> {
        try {
          const { workspace, members: wsMembers, aiInput } = await gatherDigestInput(db, workspaceId);
          return {
            workspaceName: workspace.name,
            aiInput: aiInput as DigestAiInput,
            recipients: wsMembers.map((m) => ({ email: m.email, receivesDigestEmail: m.receivesDigestEmail })),
          };
        } catch (e) {
          if (e instanceof WorkspaceNotFoundError) return null;
          throw e;
        }
      },
    },
  };
}
