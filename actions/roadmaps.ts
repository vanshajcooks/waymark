"use server";

import crypto from "crypto";
import mongoose from "mongoose";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import dbConnect from "../lib/db";
import Roadmap, { type IRoadmapStep, type IResource } from "../models/Roadmap";
import User from "../models/User";
import { requireAuthenticatedUser } from "../lib/auth-guards";
import { canManageModerators, canModerateRoadmap } from "../lib/permissions";
import { writeRateLimiter } from "../lib/rate-limit";
import {
  addModeratorSchema,
  addStepSchema,
  createDraftRoadmapSchema,
  parseIsFreeInput,
  parseTagsInput,
  removeModeratorSchema,
  roadmapMoveResourceSchema,
  roadmapMoveStepSchema,
  roadmapResourceAddSchema,
  roadmapResourceTargetSchema,
  roadmapResourceUpdateSchema,
  roadmapStepActionSchema,
  roadmapStepUpdateSchema,
  setRoadmapStatusSchema,
  updateRoadmapMetaSchema,
} from "../lib/validation";

function findStepByStableId(
  steps: IRoadmapStep[],
  stepId: string
): IRoadmapStep | undefined {
  return steps.find(
    (s) => s.id === stepId || s._id?.toString() === stepId
  );
}

function findResourceByStableId(
  resources: IResource[],
  resourceId: string
): IResource | undefined {
  return resources.find(
    (r) => r.id === resourceId || r._id?.toString() === resourceId
  );
}

function revalidateRoadmapPaths(slug: string, roadmapId: string) {
  revalidatePath("/roadmaps");
  revalidatePath(`/roadmaps/${slug}`);
  revalidatePath(`/roadmaps/${slug}/manage`);
  revalidatePath("/admin");
  revalidatePath(`/admin/roadmaps/${roadmapId}`);
}

export async function createDraftRoadmap(formData: FormData) {
  const user = await requireAuthenticatedUser();

  const rate = writeRateLimiter.check(`create-roadmap:${user.id}`);
  if (!rate.allowed) {
    return {
      ok: false,
      error: "Too many roadmaps created recently. Please wait a bit.",
    };
  }

  const parsed = createDraftRoadmapSchema.safeParse({
    title: formData.get("title"),
    slug: formData.get("slug"),
    domain: formData.get("domain"),
    description: formData.get("description") ?? "",
    tags: parseTagsInput(
      typeof formData.get("tags") === "string"
        ? (formData.get("tags") as string)
        : ""
    ),
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid roadmap input",
    };
  }

  await dbConnect();

  const existing = await Roadmap.findOne({ slug: parsed.data.slug })
    .select("_id")
    .lean();
  if (existing) {
    return { ok: false, error: "A roadmap with this slug already exists" };
  }

  const created = await Roadmap.create({
    title: parsed.data.title,
    slug: parsed.data.slug,
    domain: parsed.data.domain,
    description: parsed.data.description,
    tags: parsed.data.tags,
    status: "draft",
    createdBy: new mongoose.Types.ObjectId(user.id),
    moderators: [],
    version: 1,
    structureRevision: 1,
    upvoteCount: 0,
    contentUpdatedAt: new Date(),
    steps: [],
  });

  revalidatePath("/roadmaps");
  revalidatePath(`/u/${user.username}`);
  revalidatePath("/admin");

  return { ok: true, slug: created.slug, id: created._id.toString() };
}

export async function updateRoadmapMeta(formData: FormData) {
  const user = await requireAuthenticatedUser();

  const parsed = updateRoadmapMetaSchema.safeParse({
    roadmapId: formData.get("roadmapId"),
    title: formData.get("title"),
    slug: formData.get("slug"),
    domain: formData.get("domain"),
    description: formData.get("description") ?? "",
    tags: parseTagsInput(
      typeof formData.get("tags") === "string"
        ? (formData.get("tags") as string)
        : ""
    ),
  });

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid form data");
  }

  await dbConnect();

  const roadmap = await Roadmap.findById(parsed.data.roadmapId);
  if (!roadmap) throw new Error("Roadmap not found");
  if (!canModerateRoadmap(user, roadmap)) throw new Error("Forbidden");

  const slugCollision = await Roadmap.findOne({
    slug: parsed.data.slug,
    _id: { $ne: roadmap._id },
  })
    .select("_id")
    .lean();
  if (slugCollision) throw new Error("Slug already in use");

  const oldSlug = roadmap.slug;
  roadmap.title = parsed.data.title;
  roadmap.slug = parsed.data.slug;
  roadmap.domain = parsed.data.domain;
  roadmap.description = parsed.data.description;
  roadmap.tags = parsed.data.tags;
  roadmap.version = (roadmap.version ?? 1) + 1;
  roadmap.contentUpdatedAt = new Date();

  await roadmap.save();

  revalidatePath(`/roadmaps/${oldSlug}`);
  revalidatePath(`/roadmaps/${oldSlug}/manage`);
  revalidateRoadmapPaths(roadmap.slug, roadmap._id.toString());

  if (roadmap.slug !== oldSlug) {
    redirect(`/roadmaps/${roadmap.slug}/manage`);
  }
}

export async function setRoadmapStatus(formData: FormData) {
  const user = await requireAuthenticatedUser();

  const parsed = setRoadmapStatusSchema.safeParse({
    roadmapId: formData.get("roadmapId"),
    status: formData.get("status"),
  });

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid status");
  }

  await dbConnect();

  const roadmap = await Roadmap.findById(parsed.data.roadmapId);
  if (!roadmap) throw new Error("Roadmap not found");
  if (!canModerateRoadmap(user, roadmap)) throw new Error("Forbidden");

  roadmap.status = parsed.data.status;
  roadmap.contentUpdatedAt = new Date();
  await roadmap.save();

  revalidateRoadmapPaths(roadmap.slug, roadmap._id.toString());
}

export async function addRoadmapStep(formData: FormData) {
  const user = await requireAuthenticatedUser();

  const parsed = addStepSchema.safeParse({
    roadmapId: formData.get("roadmapId"),
    title: formData.get("title"),
    description: formData.get("description") ?? "",
  });

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid step data");
  }

  await dbConnect();

  const roadmap = await Roadmap.findById(parsed.data.roadmapId);
  if (!roadmap) throw new Error("Roadmap not found");
  if (!canModerateRoadmap(user, roadmap)) throw new Error("Forbidden");

  roadmap.steps.push({
    id: crypto.randomUUID(),
    title: parsed.data.title,
    description: parsed.data.description,
    revision: 1,
    archivedAt: null,
    resources: [],
  });

  roadmap.version = (roadmap.version ?? 1) + 1;
  roadmap.structureRevision = (roadmap.structureRevision ?? 1) + 1;
  roadmap.contentUpdatedAt = new Date();
  await roadmap.save();

  revalidateRoadmapPaths(roadmap.slug, roadmap._id.toString());
}

export async function updateRoadmapStep(formData: FormData) {
  const user = await requireAuthenticatedUser();

  const parsed = roadmapStepUpdateSchema.safeParse({
    roadmapId: formData.get("roadmapId"),
    stepId: formData.get("stepId"),
    title: formData.get("title"),
    description: formData.get("description") ?? "",
  });

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid step data");
  }

  await dbConnect();

  const roadmap = await Roadmap.findById(parsed.data.roadmapId);
  if (!roadmap) throw new Error("Roadmap not found");
  if (!canModerateRoadmap(user, roadmap)) throw new Error("Forbidden");

  const step = findStepByStableId(roadmap.steps, parsed.data.stepId);
  if (!step) throw new Error("Step not found");

  step.title = parsed.data.title;
  step.description = parsed.data.description;
  step.revision = (step.revision ?? 1) + 1;
  roadmap.version = (roadmap.version ?? 1) + 1;
  roadmap.contentUpdatedAt = new Date();
  await roadmap.save();

  revalidateRoadmapPaths(roadmap.slug, roadmap._id.toString());
}

export async function archiveRoadmapStep(formData: FormData) {
  const user = await requireAuthenticatedUser();

  const parsed = roadmapStepActionSchema.safeParse({
    roadmapId: formData.get("roadmapId"),
    stepId: formData.get("stepId"),
  });

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid input");
  }

  await dbConnect();

  const roadmap = await Roadmap.findById(parsed.data.roadmapId);
  if (!roadmap) throw new Error("Roadmap not found");
  if (!canModerateRoadmap(user, roadmap)) throw new Error("Forbidden");

  const step = findStepByStableId(roadmap.steps, parsed.data.stepId);
  if (!step) throw new Error("Step not found");

  step.archivedAt = new Date();
  step.revision = (step.revision ?? 1) + 1;
  roadmap.structureRevision = (roadmap.structureRevision ?? 1) + 1;
  roadmap.version = (roadmap.version ?? 1) + 1;
  roadmap.contentUpdatedAt = new Date();
  await roadmap.save();

  revalidateRoadmapPaths(roadmap.slug, roadmap._id.toString());
}

export async function restoreRoadmapStep(formData: FormData) {
  const user = await requireAuthenticatedUser();

  const parsed = roadmapStepActionSchema.safeParse({
    roadmapId: formData.get("roadmapId"),
    stepId: formData.get("stepId"),
  });

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid input");
  }

  await dbConnect();

  const roadmap = await Roadmap.findById(parsed.data.roadmapId);
  if (!roadmap) throw new Error("Roadmap not found");
  if (!canModerateRoadmap(user, roadmap)) throw new Error("Forbidden");

  const step = findStepByStableId(roadmap.steps, parsed.data.stepId);
  if (!step) throw new Error("Step not found");

  step.archivedAt = null;
  step.revision = (step.revision ?? 1) + 1;
  roadmap.structureRevision = (roadmap.structureRevision ?? 1) + 1;
  roadmap.version = (roadmap.version ?? 1) + 1;
  roadmap.contentUpdatedAt = new Date();
  await roadmap.save();

  revalidateRoadmapPaths(roadmap.slug, roadmap._id.toString());
}

export async function moveRoadmapStep(
  roadmapId: string,
  stepId: string,
  direction: "up" | "down"
) {
  const user = await requireAuthenticatedUser();

  const parsed = roadmapMoveStepSchema.safeParse({
    roadmapId,
    stepId,
    direction,
  });
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid parameters");
  }

  await dbConnect();

  const roadmap = await Roadmap.findById(parsed.data.roadmapId);
  if (!roadmap) throw new Error("Roadmap not found");
  if (!canModerateRoadmap(user, roadmap)) throw new Error("Forbidden");

  const activeIndices = roadmap.steps
    .map((s, idx) => (!s.archivedAt ? idx : -1))
    .filter((idx) => idx !== -1);

  const posInActive = activeIndices.findIndex((idx) => {
    const s = roadmap.steps[idx];
    return s.id === parsed.data.stepId || s._id?.toString() === parsed.data.stepId;
  });

  if (posInActive === -1) return;

  const swapPos =
    parsed.data.direction === "up" ? posInActive - 1 : posInActive + 1;
  if (swapPos < 0 || swapPos >= activeIndices.length) return;

  const idxA = activeIndices[posInActive];
  const idxB = activeIndices[swapPos];

  const temp = roadmap.steps[idxA];
  roadmap.steps[idxA] = roadmap.steps[idxB];
  roadmap.steps[idxB] = temp;
  roadmap.structureRevision = (roadmap.structureRevision ?? 1) + 1;
  roadmap.version = (roadmap.version ?? 1) + 1;
  roadmap.contentUpdatedAt = new Date();
  await roadmap.save();

  revalidateRoadmapPaths(roadmap.slug, roadmap._id.toString());
}

export async function addRoadmapResource(formData: FormData) {
  const user = await requireAuthenticatedUser();

  const parsed = roadmapResourceAddSchema.safeParse({
    roadmapId: formData.get("roadmapId"),
    stepId: formData.get("stepId"),
    title: formData.get("title"),
    url: formData.get("url"),
    type: formData.get("type"),
    isFree: parseIsFreeInput(formData.get("isFree")),
  });

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid resource data");
  }

  await dbConnect();

  const roadmap = await Roadmap.findById(parsed.data.roadmapId);
  if (!roadmap) throw new Error("Roadmap not found");
  if (!canModerateRoadmap(user, roadmap)) throw new Error("Forbidden");

  const step = findStepByStableId(roadmap.steps, parsed.data.stepId);
  if (!step || step.archivedAt) throw new Error("Step not found");

  step.resources.push({
    id: crypto.randomUUID(),
    title: parsed.data.title,
    url: parsed.data.url,
    type: parsed.data.type,
    isFree: parsed.data.isFree,
    revision: 1,
    upvoteCount: 0,
    openFlagCount: 0,
    archivedAt: null,
  });

  // Note: step.revision does NOT change when resources change.
  roadmap.version = (roadmap.version ?? 1) + 1;
  roadmap.contentUpdatedAt = new Date();
  await roadmap.save();

  revalidateRoadmapPaths(roadmap.slug, roadmap._id.toString());
}

export async function updateRoadmapResource(formData: FormData) {
  const user = await requireAuthenticatedUser();

  const parsed = roadmapResourceUpdateSchema.safeParse({
    roadmapId: formData.get("roadmapId"),
    stepId: formData.get("stepId"),
    resourceId: formData.get("resourceId"),
    title: formData.get("title"),
    url: formData.get("url"),
    type: formData.get("type"),
    isFree: parseIsFreeInput(formData.get("isFree")),
  });

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid resource data");
  }

  await dbConnect();

  const roadmap = await Roadmap.findById(parsed.data.roadmapId);
  if (!roadmap) throw new Error("Roadmap not found");
  if (!canModerateRoadmap(user, roadmap)) throw new Error("Forbidden");

  const step = findStepByStableId(roadmap.steps, parsed.data.stepId);
  if (!step) throw new Error("Step not found");

  const resource = findResourceByStableId(
    step.resources,
    parsed.data.resourceId
  );
  if (!resource) throw new Error("Resource not found");

  resource.title = parsed.data.title;
  resource.url = parsed.data.url;
  resource.type = parsed.data.type;
  resource.isFree = parsed.data.isFree;
  resource.revision = (resource.revision ?? 1) + 1;
  // Note: step.revision does NOT change when resources change.
  roadmap.version = (roadmap.version ?? 1) + 1;
  roadmap.contentUpdatedAt = new Date();
  await roadmap.save();

  revalidateRoadmapPaths(roadmap.slug, roadmap._id.toString());
}

export async function archiveRoadmapResource(formData: FormData) {
  const user = await requireAuthenticatedUser();

  const parsed = roadmapResourceTargetSchema.safeParse({
    roadmapId: formData.get("roadmapId"),
    stepId: formData.get("stepId"),
    resourceId: formData.get("resourceId"),
  });

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid input");
  }

  await dbConnect();

  const roadmap = await Roadmap.findById(parsed.data.roadmapId);
  if (!roadmap) throw new Error("Roadmap not found");
  if (!canModerateRoadmap(user, roadmap)) throw new Error("Forbidden");

  const step = findStepByStableId(roadmap.steps, parsed.data.stepId);
  if (!step) throw new Error("Step not found");

  const resource = findResourceByStableId(
    step.resources,
    parsed.data.resourceId
  );
  if (!resource) throw new Error("Resource not found");

  resource.archivedAt = new Date();
  resource.revision = (resource.revision ?? 1) + 1;
  roadmap.version = (roadmap.version ?? 1) + 1;
  roadmap.contentUpdatedAt = new Date();
  await roadmap.save();

  revalidateRoadmapPaths(roadmap.slug, roadmap._id.toString());
}

export async function restoreRoadmapResource(formData: FormData) {
  const user = await requireAuthenticatedUser();

  const parsed = roadmapResourceTargetSchema.safeParse({
    roadmapId: formData.get("roadmapId"),
    stepId: formData.get("stepId"),
    resourceId: formData.get("resourceId"),
  });

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid input");
  }

  await dbConnect();

  const roadmap = await Roadmap.findById(parsed.data.roadmapId);
  if (!roadmap) throw new Error("Roadmap not found");
  if (!canModerateRoadmap(user, roadmap)) throw new Error("Forbidden");

  const step = findStepByStableId(roadmap.steps, parsed.data.stepId);
  if (!step) throw new Error("Step not found");

  const resource = findResourceByStableId(
    step.resources,
    parsed.data.resourceId
  );
  if (!resource) throw new Error("Resource not found");

  resource.archivedAt = null;
  resource.revision = (resource.revision ?? 1) + 1;
  roadmap.version = (roadmap.version ?? 1) + 1;
  roadmap.contentUpdatedAt = new Date();
  await roadmap.save();

  revalidateRoadmapPaths(roadmap.slug, roadmap._id.toString());
}

export async function moveRoadmapResource(
  roadmapId: string,
  stepId: string,
  resourceId: string,
  direction: "up" | "down"
) {
  const user = await requireAuthenticatedUser();

  const parsed = roadmapMoveResourceSchema.safeParse({
    roadmapId,
    stepId,
    resourceId,
    direction,
  });
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid parameters");
  }

  await dbConnect();

  const roadmap = await Roadmap.findById(parsed.data.roadmapId);
  if (!roadmap) throw new Error("Roadmap not found");
  if (!canModerateRoadmap(user, roadmap)) throw new Error("Forbidden");

  const step = findStepByStableId(roadmap.steps, parsed.data.stepId);
  if (!step) return;

  const activeIndices = step.resources
    .map((r, idx) => (!r.archivedAt ? idx : -1))
    .filter((idx) => idx !== -1);

  const posInActive = activeIndices.findIndex((idx) => {
    const r = step.resources[idx];
    return (
      r.id === parsed.data.resourceId ||
      r._id?.toString() === parsed.data.resourceId
    );
  });

  if (posInActive === -1) return;

  const swapPos =
    parsed.data.direction === "up" ? posInActive - 1 : posInActive + 1;
  if (swapPos < 0 || swapPos >= activeIndices.length) return;

  const idxA = activeIndices[posInActive];
  const idxB = activeIndices[swapPos];

  const temp = step.resources[idxA];
  step.resources[idxA] = step.resources[idxB];
  step.resources[idxB] = temp;
  roadmap.version = (roadmap.version ?? 1) + 1;
  roadmap.contentUpdatedAt = new Date();
  await roadmap.save();

  revalidateRoadmapPaths(roadmap.slug, roadmap._id.toString());
}

export async function addRoadmapModerator(formData: FormData) {
  const user = await requireAuthenticatedUser();

  const parsed = addModeratorSchema.safeParse({
    roadmapId: formData.get("roadmapId"),
    username: formData.get("username"),
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid username",
    };
  }

  await dbConnect();

  const roadmap = await Roadmap.findById(parsed.data.roadmapId);
  if (!roadmap) return { ok: false, error: "Roadmap not found" };
  if (!canManageModerators(user, roadmap)) {
    throw new Error("Forbidden");
  }

  const targetUser = await User.findOne({ username: parsed.data.username })
    .select("_id username")
    .lean();
  if (!targetUser) {
    return { ok: false, error: "User not found" };
  }

  const targetId = targetUser._id.toString();
  if (roadmap.createdBy?.toString() === targetId) {
    return { ok: false, error: "Owner already has full moderator access" };
  }

  const alreadyMod = roadmap.moderators.some(
    (m) => m.toString() === targetId
  );
  if (alreadyMod) {
    return { ok: false, error: "User is already a moderator" };
  }

  roadmap.moderators.push(new mongoose.Types.ObjectId(targetId));
  await roadmap.save();

  revalidateRoadmapPaths(roadmap.slug, roadmap._id.toString());
  revalidatePath(`/u/${targetUser.username}`);
  return { ok: true };
}

export async function removeRoadmapModerator(formData: FormData) {
  const user = await requireAuthenticatedUser();

  const parsed = removeModeratorSchema.safeParse({
    roadmapId: formData.get("roadmapId"),
    userId: formData.get("userId"),
  });

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid user id");
  }

  await dbConnect();

  const roadmap = await Roadmap.findById(parsed.data.roadmapId);
  if (!roadmap) throw new Error("Roadmap not found");
  if (!canManageModerators(user, roadmap)) {
    throw new Error("Forbidden");
  }

  roadmap.moderators = roadmap.moderators.filter(
    (m) => m.toString() !== parsed.data.userId
  );
  await roadmap.save();

  revalidateRoadmapPaths(roadmap.slug, roadmap._id.toString());
}
