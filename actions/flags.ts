"use server";

import mongoose from "mongoose";
import { revalidatePath } from "next/cache";
import dbConnect from "../lib/db";
import Roadmap from "../models/Roadmap";
import ResourceFlag from "../models/ResourceFlag";
import { requireAuthenticatedUser } from "../lib/auth-guards";
import { canModerateRoadmap, canViewRoadmap } from "../lib/permissions";
import { writeRateLimiter } from "../lib/rate-limit";
import {
  createResourceFlagSchema,
  resolveFlagSchema,
} from "../lib/validation";

export async function flagResource(formData: FormData) {
  const user = await requireAuthenticatedUser();

  const rate = writeRateLimiter.check(`flag:${user.id}`);
  if (!rate.allowed) {
    return {
      ok: false,
      error: "Too many flags submitted recently. Please slow down.",
    };
  }

  const parsed = createResourceFlagSchema.safeParse({
    roadmapId: formData.get("roadmapId"),
    stepId: formData.get("stepId"),
    resourceId: formData.get("resourceId"),
    reason: formData.get("reason"),
    note: formData.get("note") ?? "",
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid flag input",
    };
  }

  const { roadmapId, stepId, resourceId, reason, note } = parsed.data;

  await dbConnect();

  const roadmap = await Roadmap.findById(roadmapId)
    .select("slug status createdBy moderators steps")
    .lean();
  if (!roadmap) return { ok: false, error: "Roadmap not found" };
  if (!canViewRoadmap(user, roadmap)) return { ok: false, error: "Forbidden" };

  const step = (roadmap.steps ?? []).find(
    (s) => s.id === stepId || s._id?.toString() === stepId
  );
  const resource = step?.resources?.find(
    (r) => r.id === resourceId || r._id?.toString() === resourceId
  );
  if (!step || !resource || resource.archivedAt) {
    return { ok: false, error: "Resource not found" };
  }

  const stableStepId = step.id || step._id?.toString() || stepId;
  const stableResourceId = resource.id || resource._id?.toString() || resourceId;

  try {
    await ResourceFlag.create({
      roadmapId: roadmap._id,
      stepId: stableStepId,
      resourceId: stableResourceId,
      reporterId: new mongoose.Types.ObjectId(user.id),
      reason,
      note: note || undefined,
      status: "open",
    });
  } catch (err: unknown) {
    if (
      typeof err === "object" &&
      err !== null &&
      "code" in err &&
      (err as { code?: number }).code === 11000
    ) {
      return {
        ok: false,
        error: "You already have an open flag on this resource.",
      };
    }
    throw err;
  }

  // IMPORTANT: timestamps: false so flagging NEVER alters updatedAt or contentUpdatedAt
  await Roadmap.updateOne(
    { _id: roadmap._id },
    { $inc: { "steps.$[step].resources.$[res].openFlagCount": 1 } },
    {
      arrayFilters: [
        { $or: [{ "step.id": stableStepId }, { "step._id": step._id }] },
        {
          $or: [
            { "res.id": stableResourceId },
            { "res._id": resource._id },
          ],
        },
      ],
      timestamps: false,
    }
  );

  revalidatePath(`/roadmaps/${roadmap.slug}`);
  revalidatePath(`/roadmaps/${roadmap.slug}/manage`);
  return { ok: true };
}

export async function resolveResourceFlag(formData: FormData) {
  const user = await requireAuthenticatedUser();

  const parsed = resolveFlagSchema.safeParse({
    flagId: formData.get("flagId"),
    resolution: formData.get("resolution"),
  });

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid input");
  }

  await dbConnect();

  const flag = await ResourceFlag.findById(parsed.data.flagId);
  if (!flag || flag.status !== "open") {
    return;
  }

  const roadmap = await Roadmap.findById(flag.roadmapId)
    .select("slug status createdBy moderators steps")
    .lean();
  if (!roadmap) throw new Error("Roadmap not found");
  if (!canModerateRoadmap(user, roadmap)) throw new Error("Forbidden");

  flag.status = parsed.data.resolution;
  flag.resolvedBy = new mongoose.Types.ObjectId(user.id);
  flag.resolvedAt = new Date();
  await flag.save();

  // Recount open flags for this resource so counter never drifts negative
  const remainingOpen = await ResourceFlag.countDocuments({
    roadmapId: roadmap._id,
    resourceId: flag.resourceId,
    status: "open",
  });

  // IMPORTANT: timestamps: false so resolving flags NEVER changes Recently Updated order
  await Roadmap.updateOne(
    { _id: roadmap._id },
    {
      $set: {
        "steps.$[step].resources.$[res].openFlagCount": remainingOpen,
      },
    },
    {
      arrayFilters: [
        { "step.id": flag.stepId },
        { "res.id": flag.resourceId },
      ],
      timestamps: false,
    }
  );

  revalidatePath(`/roadmaps/${roadmap.slug}`);
  revalidatePath(`/roadmaps/${roadmap.slug}/manage`);
}
