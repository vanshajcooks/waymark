import { z } from "zod";
import { RESOURCE_TYPES } from "./constants";

const OBJECT_ID_REGEX = /^[a-f\d]{24}$/i;
const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const USERNAME_REGEX = /^[a-z0-9_-]{3,24}$/;

export function isValidObjectId(value: string): boolean {
  return OBJECT_ID_REGEX.test(value);
}

export function isValidUsername(value: string): boolean {
  return USERNAME_REGEX.test(value);
}

/**
 * Only allow absolute http:// and https:// URLs.
 * Rejects javascript:, data:, vbscript:, file:, protocol-relative, etc.
 */
export function isSafeHttpUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;

  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export const objectIdSchema = z
  .string()
  .trim()
  .refine(isValidObjectId, { message: "Invalid ObjectId" });

export const safeHttpUrlSchema = z
  .string()
  .trim()
  .max(2048, "URL is too long")
  .refine(isSafeHttpUrl, {
    message: "URL must be a valid http:// or https:// link",
  });

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, "Username must be at least 3 characters")
  .max(24, "Username must be at most 24 characters")
  .refine(isValidUsername, {
    message:
      "Username may only contain lowercase letters, numbers, hyphens, and underscores",
  });

export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(128, "Password must be at most 128 characters");

export const registerSchema = z.object({
  username: usernameSchema,
  password: passwordSchema,
  displayName: z.string().trim().max(80).optional().default(""),
});

export const updateProfileSchema = z.object({
  displayName: z.string().trim().max(80).optional().default(""),
  bio: z.string().trim().max(280).optional().default(""),
  newUsername: z.string().trim().toLowerCase().optional(),
});

export const adminResetPasswordSchema = z.object({
  userId: objectIdSchema,
  newPassword: passwordSchema,
});

export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(2, "Slug must be at least 2 characters")
  .max(100, "Slug must be at most 100 characters")
  .refine((val) => SLUG_REGEX.test(val), {
    message: "Slug must contain only lowercase letters, numbers, and hyphens",
  });

export const resourceTypeSchema = z.enum(RESOURCE_TYPES);

export const createRoadmapSchema = z.object({
  title: z.string().trim().min(2, "Title is too short").max(150),
  slug: slugSchema,
  domain: z.string().trim().min(2, "Domain is too short").max(100),
});

export const updateRoadmapSchema = createRoadmapSchema.extend({
  roadmapId: objectIdSchema,
});

export const deleteRoadmapSchema = z.object({
  roadmapId: objectIdSchema,
});

export const addStepSchema = z.object({
  roadmapId: objectIdSchema,
  title: z.string().trim().min(1, "Step title is required").max(200),
  description: z.string().trim().max(1000).optional().default(""),
});

export const updateStepSchema = addStepSchema.extend({
  stepId: objectIdSchema,
});

export const deleteStepSchema = z.object({
  roadmapId: objectIdSchema,
  stepId: objectIdSchema,
});

export const addResourceSchema = z.object({
  roadmapId: objectIdSchema,
  stepId: objectIdSchema,
  title: z.string().trim().min(1, "Resource title is required").max(200),
  url: safeHttpUrlSchema,
  type: resourceTypeSchema,
});

export const updateResourceSchema = addResourceSchema.extend({
  resourceId: objectIdSchema,
});

export const deleteResourceSchema = z.object({
  roadmapId: objectIdSchema,
  stepId: objectIdSchema,
  resourceId: objectIdSchema,
});

export const moveStepSchema = z.object({
  roadmapId: objectIdSchema,
  stepId: objectIdSchema,
  direction: z.enum(["up", "down"]),
});

export const moveResourceSchema = z.object({
  roadmapId: objectIdSchema,
  stepId: objectIdSchema,
  resourceId: objectIdSchema,
  direction: z.enum(["up", "down"]),
});

export const toggleProgressSchema = z.object({
  roadmapId: objectIdSchema,
  resourceId: z.string().trim().min(1, "Invalid resource id").max(100),
});

export function parseTagsInput(raw: string | null | undefined): string[] {
  if (!raw) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of raw.split(",")) {
    const tag = part.trim().toLowerCase();
    if (tag.length >= 1 && tag.length <= 30 && !seen.has(tag)) {
      seen.add(tag);
      result.push(tag);
      if (result.length >= 10) break;
    }
  }
  return result;
}

export function parseIsFreeInput(
  raw: FormDataEntryValue | null
): boolean | undefined {
  if (raw === "true") return true;
  if (raw === "false") return false;
  return undefined;
}

export const stableIdSchema = z
  .string()
  .trim()
  .min(1, "Invalid target id")
  .max(100, "Invalid target id");

export const createDraftRoadmapSchema = z.object({
  title: z.string().trim().min(2, "Title is too short").max(150),
  slug: slugSchema,
  domain: z.string().trim().min(2, "Domain is too short").max(100),
  description: z.string().trim().max(500).optional().default(""),
  tags: z.array(z.string().trim().min(1).max(30)).max(10).optional().default([]),
});

export const updateRoadmapMetaSchema = createDraftRoadmapSchema.extend({
  roadmapId: objectIdSchema,
});

export const setRoadmapStatusSchema = z.object({
  roadmapId: objectIdSchema,
  status: z.enum(["draft", "published", "archived"]),
});

export const addModeratorSchema = z.object({
  roadmapId: objectIdSchema,
  username: z.string().trim().toLowerCase().min(3).max(60),
});

export const removeModeratorSchema = z.object({
  roadmapId: objectIdSchema,
  userId: objectIdSchema,
});

export const roadmapStepActionSchema = z.object({
  roadmapId: objectIdSchema,
  stepId: stableIdSchema,
});

export const roadmapStepUpdateSchema = z.object({
  roadmapId: objectIdSchema,
  stepId: stableIdSchema,
  title: z.string().trim().min(1, "Step title is required").max(200),
  description: z.string().trim().max(1000).optional().default(""),
});

export const roadmapResourceAddSchema = z.object({
  roadmapId: objectIdSchema,
  stepId: stableIdSchema,
  title: z.string().trim().min(1, "Resource title is required").max(200),
  url: safeHttpUrlSchema,
  type: resourceTypeSchema,
  isFree: z.boolean().optional(),
});

export const roadmapResourceUpdateSchema = roadmapResourceAddSchema.extend({
  resourceId: stableIdSchema,
});

export const roadmapResourceTargetSchema = z.object({
  roadmapId: objectIdSchema,
  stepId: stableIdSchema,
  resourceId: stableIdSchema,
});

export const roadmapMoveStepSchema = z.object({
  roadmapId: objectIdSchema,
  stepId: stableIdSchema,
  direction: z.enum(["up", "down"]),
});

export const roadmapMoveResourceSchema = z.object({
  roadmapId: objectIdSchema,
  stepId: stableIdSchema,
  resourceId: stableIdSchema,
  direction: z.enum(["up", "down"]),
});

export const proposalOperationTypeSchema = z.enum([
  "add_step",
  "update_step",
  "archive_step",
  "reorder_steps",
  "add_resource",
  "update_resource",
  "archive_resource",
]);

export const createProposalSchema = z.object({
  roadmapId: objectIdSchema,
  title: z.string().trim().min(3, "Title must be at least 3 characters").max(150),
  reason: z.string().trim().min(5, "Please explain why this change is needed").max(1000),
  operationType: proposalOperationTypeSchema,
  stepId: z.string().trim().max(100).optional(),
  afterStepId: z.string().trim().max(100).optional(),
  resourceId: z.string().trim().max(100).optional(),
  orderedStepIds: z.array(stableIdSchema).optional(),
  payloadTitle: z.string().trim().max(200).optional(),
  payloadDescription: z.string().trim().max(1000).optional(),
  payloadUrl: z.string().trim().max(2048).optional(),
  payloadResourceType: resourceTypeSchema.optional(),
  payloadIsFree: z.boolean().optional(),
});

export const reviewProposalSchema = z.object({
  proposalId: objectIdSchema,
  reviewNote: z.string().trim().max(500).optional().default(""),
});

export const voteSchema = z.object({
  targetType: z.enum(["roadmap", "proposal", "resource", "comment"]),
  targetId: z.string().trim().min(1).max(160),
});

export const createCommentSchema = z.object({
  roadmapId: objectIdSchema,
  targetType: z.enum(["roadmap", "step", "proposal"]),
  targetId: stableIdSchema,
  parentId: objectIdSchema.optional(),
  body: z
    .string()
    .trim()
    .min(1, "Comment cannot be empty")
    .max(2000, "Comment must be at most 2000 characters"),
});

export const commentActionSchema = z.object({
  commentId: objectIdSchema,
});

export const createResourceFlagSchema = z.object({
  roadmapId: objectIdSchema,
  stepId: stableIdSchema,
  resourceId: stableIdSchema,
  reason: z.enum(["broken_link", "outdated", "duplicate", "other"]),
  note: z.string().trim().max(500).optional().default(""),
});

export const resolveFlagSchema = z.object({
  flagId: objectIdSchema,
  resolution: z.enum(["resolved", "dismissed"]),
});

export const createReportSchema = z.object({
  targetType: z.enum(["roadmap", "proposal", "comment", "user"]),
  targetId: stableIdSchema,
  reason: z.enum(["spam", "abuse", "inappropriate", "other"]),
  note: z.string().trim().max(500).optional().default(""),
});

export const resolveReportSchema = z.object({
  reportId: objectIdSchema,
  resolution: z.enum(["resolved", "dismissed"]),
});
