// shared zod contracts — request/response shapes used by the web app and the workers
import { z } from "zod";

export const roleSchema = z.enum(["PM", "SE", "DESIGNER", "AI_ENGINEER"]);
export const backlogStatusSchema = z.enum(["TODO", "IN_PROGRESS", "DONE"]);
export const prioritySchema = z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]);

export type TeamRole = z.infer<typeof roleSchema>;
export type BacklogStatus = z.infer<typeof backlogStatusSchema>;
export type Priority = z.infer<typeof prioritySchema>;

export const createWorkspaceSchema = z.object({
  name: z.string().min(2).max(80),
  sprintName: z.string().min(2).max(80),
  sprintEndDate: z.string().date(),
});

export const inviteMemberSchema = z.object({
  workspaceId: z.string().uuid(),
  email: z.string().email(),
  role: roleSchema,
});

export const workspaceQuerySchema = z.object({
  workspaceId: z.string().uuid(),
});

export const standupSchema = z.object({
  workspaceId: z.string().uuid(),
  yesterday: z.string().min(1).max(4000),
  today: z.string().min(1).max(4000),
  blockers: z.string().max(4000).default(""),
  needTargetRole: roleSchema.optional(),
  needDescription: z.string().max(1000).optional(),
  date: z.string().date(),
});

export const researchEntrySchema = z.object({
  workspaceId: z.string().uuid(),
  title: z.string().min(2).max(160),
  date: z.string().date(),
  participantDescription: z.string().min(2).max(500),
  rawContent: z.string().min(1),
  fileUrl: z.string().url().optional(),
});

export const researchUploadSchema = z.object({
  workspaceId: z.string().uuid(),
  fileName: z.string().min(1).max(200),
  contentType: z.string().min(1).max(200),
  contentLength: z.number().int().positive(),
});

export const backlogItemSchema = z.object({
  workspaceId: z.string().uuid(),
  title: z.string().min(2).max(160),
  description: z.string().min(10),
  status: backlogStatusSchema.default("TODO"),
  priority: prioritySchema.default("MEDIUM"),
  researchEntryIds: z.array(z.string().uuid()).default([]),
});

export const backlogReorderSchema = z.object({
  workspaceId: z.string().uuid(),
});

export const resolveNeedSchema = z.object({
  needId: z.string().uuid(),
});

export const digestEmailPreferenceSchema = z.object({
  workspaceId: z.string().uuid(),
  enabled: z.boolean(),
});

export const digestGenerateSchema = z.object({
  workspaceId: z.string().uuid(),
  sendEmail: z.boolean().optional(),
});

export const realtimeStandupEventSchema = z.object({
  id: z.string().uuid(),
  workspaceId: z.string().uuid(),
  date: z.string().date(),
  member: z.object({
    name: z.string(),
    role: roleSchema,
    initials: z.string(),
  }),
  yesterday: z.string(),
  today: z.string(),
  blockers: z.string(),
  need: z
    .object({
      id: z.string().uuid(),
      targetRole: roleSchema,
      description: z.string(),
      resolved: z.boolean(),
    })
    .optional(),
});
