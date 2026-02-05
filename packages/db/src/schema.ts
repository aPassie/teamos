// database schema — workspaces, members, standups, needs, research, backlog, digests, and the better-auth tables
import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  real,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

export const roleEnum = pgEnum("role", ["PM", "SE", "DESIGNER", "AI_ENGINEER"]);
export const backlogStatusEnum = pgEnum("backlog_status", ["TODO", "IN_PROGRESS", "DONE"]);
export const priorityEnum = pgEnum("priority", ["LOW", "MEDIUM", "HIGH", "URGENT"]);

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
};

export const workspaces = pgTable("workspaces", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  sprintName: text("sprint_name").notNull(),
  sprintEndDate: date("sprint_end_date").notNull(),
  ...timestamps,
});

export const members = pgTable(
  "members",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id").references(() => workspaces.id, { onDelete: "cascade" }).notNull(),
    authUserId: text("auth_user_id").notNull(),
    email: text("email").notNull(),
    role: roleEnum("role").notNull(),
    receivesDigestEmail: boolean("receives_digest_email").default(true).notNull(),
    ...timestamps,
  },
  (table) => ({
    workspaceUserIdx: index("members_workspace_auth_user_idx").on(table.workspaceId, table.authUserId),
  }),
);

export const users = pgTable("users", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").default(false).notNull(),
  image: text("image"),
  ...timestamps,
});

export const sessions = pgTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    token: text("token").notNull().unique(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    ...timestamps,
  },
  (table) => ({
    sessionUserIdx: index("sessions_user_idx").on(table.userId),
  }),
);

export const accounts = pgTable(
  "accounts",
  {
    id: text("id").primaryKey(),
    providerId: text("provider_id").notNull(),
    accountId: text("account_id").notNull(),
    userId: text("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
    scope: text("scope"),
    password: text("password"),
    ...timestamps,
  },
  (table) => ({
    accountUserIdx: index("accounts_user_idx").on(table.userId),
  }),
);

export const verifications = pgTable(
  "verifications",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    ...timestamps,
  },
  (table) => ({
    verificationIdentifierIdx: index("verifications_identifier_idx").on(table.identifier),
  }),
);

export const jwks = pgTable("jwks", {
  id: text("id").primaryKey(),
  publicKey: text("public_key").notNull(),
  privateKey: text("private_key").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
});

export const standups = pgTable(
  "standups",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id").references(() => workspaces.id, { onDelete: "cascade" }).notNull(),
    memberId: uuid("member_id").references(() => members.id, { onDelete: "cascade" }).notNull(),
    entryDate: date("entry_date").notNull(),
    yesterday: text("yesterday").notNull(),
    today: text("today").notNull(),
    blockers: text("blockers").notNull(),
    ...timestamps,
  },
  (table) => ({
    workspaceDateIdx: index("standups_workspace_date_idx").on(table.workspaceId, table.entryDate),
  }),
);

export const crossDisciplineNeeds = pgTable(
  "cross_discipline_needs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    standupId: uuid("standup_id").references(() => standups.id, { onDelete: "cascade" }).notNull(),
    targetRole: roleEnum("target_role").notNull(),
    description: text("description").notNull(),
    resolved: boolean("resolved").default(false).notNull(),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
    ...timestamps,
  },
  (table) => ({
    needStandupIdx: index("needs_standup_idx").on(table.standupId),
  }),
);

export const researchEntries = pgTable(
  "research_entries",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id").references(() => workspaces.id, { onDelete: "cascade" }).notNull(),
    title: text("title").notNull(),
    entryDate: date("entry_date").notNull(),
    participantDescription: text("participant_description").notNull(),
    rawContent: text("raw_content").notNull(),
    fileUrl: text("file_url"),
    ...timestamps,
  },
  (table) => ({
    researchWorkspaceIdx: index("research_workspace_idx").on(table.workspaceId, table.entryDate),
  }),
);

export const researchSyntheses = pgTable(
  "research_syntheses",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id").references(() => workspaces.id, { onDelete: "cascade" }).notNull(),
    output: jsonb("output").notNull(),
    stale: boolean("stale").default(false).notNull(),
    generatedAt: timestamp("generated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    synthesisWorkspaceIdx: index("synthesis_workspace_idx").on(table.workspaceId),
  }),
);

export const backlogItems = pgTable(
  "backlog_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id").references(() => workspaces.id, { onDelete: "cascade" }).notNull(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    status: backlogStatusEnum("status").default("TODO").notNull(),
    priority: priorityEnum("priority").default("MEDIUM").notNull(),
    opportunityScore: real("opportunity_score").default(0).notNull(),
    rank: integer("rank").default(0).notNull(),
    ...timestamps,
  },
  (table) => ({
    backlogWorkspaceRankIdx: index("backlog_workspace_rank_idx").on(table.workspaceId, table.rank),
  }),
);

export const backlogResearchLinks = pgTable(
  "backlog_research_links",
  {
    backlogItemId: uuid("backlog_item_id").references(() => backlogItems.id, { onDelete: "cascade" }).notNull(),
    researchEntryId: uuid("research_entry_id").references(() => researchEntries.id, { onDelete: "cascade" }).notNull(),
    quote: text("quote"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.backlogItemId, table.researchEntryId] }),
  }),
);

export const digests = pgTable(
  "digests",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id").references(() => workspaces.id, { onDelete: "cascade" }).notNull(),
    shipped: text("shipped").notNull(),
    blockers: text("blockers").notNull(),
    researchPriority: text("research_priority").notNull(),
    unresolvedNeeds: text("unresolved_needs").notNull(),
    suggestedFocus: text("suggested_focus").notNull(),
    generatedAt: timestamp("generated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    digestWorkspaceGeneratedIdx: index("digests_workspace_generated_idx").on(table.workspaceId, table.generatedAt),
  }),
);
