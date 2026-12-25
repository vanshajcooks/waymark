"use server";

import mongoose from "mongoose";
import { revalidatePath } from "next/cache";
import dbConnect from "../lib/db";
import Vote, { type VoteTargetType } from "../models/Vote";
import Roadmap from "../models/Roadmap";
import ChangeProposal from "../models/ChangeProposal";
import Comment from "../models/Comment";
import { getAuthenticatedDbUser } from "../lib/auth-guards";
import { writeRateLimiter } from "../lib/rate-limit";
import { isValidObjectId, voteSchema } from "../lib/validation";

export async function toggleVote(
  targetType: VoteTargetType,
  targetId: string,
  revalidateSlug?: string
) {
  const user = await getAuthenticatedDbUser();
  if (!user) {
    return { ok: false, error: "Sign in to upvote" };
  }

  const rate = writeRateLimiter.check(`vote:${user.id}`);
  if (!rate.allowed) {
    return { ok: false, error: "Too many vote actions. Please slow down." };
  }

  const parsed = voteSchema.safeParse({ targetType, targetId });
  if (!parsed.success) {
    return { ok: false, error: "Invalid vote target" };
  }

  await dbConnect();

  const userObjectId = new mongoose.Types.ObjectId(user.id);
  let parsedResourceTarget: {
    roadmapId: string;
    stepId: string;
    stepObjectId?: mongoose.Types.ObjectId;
    resourceId: string;
    resourceObjectId?: mongoose.Types.ObjectId;
  } | null = null;

  if (parsed.data.targetType === "roadmap") {
    if (!isValidObjectId(parsed.data.targetId)) {
      return { ok: false, error: "Invalid roadmap id" };
    }
    const exists = await Roadmap.exists({ _id: parsed.data.targetId });
    if (!exists) return { ok: false, error: "Roadmap not found" };
  } else if (parsed.data.targetType === "proposal") {
    if (!isValidObjectId(parsed.data.targetId)) {
      return { ok: false, error: "Invalid proposal id" };
    }
    const exists = await ChangeProposal.exists({ _id: parsed.data.targetId });
    if (!exists) return { ok: false, error: "Proposal not found" };
  } else if (parsed.data.targetType === "comment") {
    if (!isValidObjectId(parsed.data.targetId)) {
      return { ok: false, error: "Invalid comment id" };
    }
    const comment = await Comment.findById(parsed.data.targetId)
      .select("deletedAt")
      .lean();
    if (!comment || comment.deletedAt) {
      return { ok: false, error: "Comment not found" };
    }
  } else if (parsed.data.targetType === "resource") {
    const colonIdx = parsed.data.targetId.indexOf(":");
    if (colonIdx === -1) {
      return { ok: false, error: "Invalid resource vote target" };
    }
    const roadmapId = parsed.data.targetId.slice(0, colonIdx);
    const resourceId = parsed.data.targetId.slice(colonIdx + 1);
    if (!isValidObjectId(roadmapId) || !resourceId) {
      return { ok: false, error: "Invalid resource vote target" };
    }

    const roadmap = await Roadmap.findById(roadmapId)
      .select("steps._id steps.id steps.resources._id steps.resources.id steps.resources.archivedAt")
      .lean();
    if (!roadmap) return { ok: false, error: "Roadmap not found" };

    for (const step of roadmap.steps ?? []) {
      const res = (step.resources ?? []).find(
        (r) =>
          !r.archivedAt &&
          (r.id === resourceId || r._id?.toString() === resourceId)
      );
      if (res) {
        parsedResourceTarget = {
          roadmapId,
          stepId: step.id || step._id?.toString() || "",
          stepObjectId: step._id,
          resourceId: res.id || res._id?.toString() || resourceId,
          resourceObjectId: res._id,
        };
        break;
      }
    }

    if (!parsedResourceTarget) {
      return { ok: false, error: "Resource not found" };
    }
  }

  const existing = await Vote.findOneAndDelete({
    userId: userObjectId,
    targetType: parsed.data.targetType,
    targetId: parsed.data.targetId,
  });

  let voted: boolean;
  let delta: number;

  if (existing) {
    voted = false;
    delta = -1;
  } else {
    try {
      await Vote.create({
        userId: userObjectId,
        targetType: parsed.data.targetType,
        targetId: parsed.data.targetId,
      });
      voted = true;
      delta = 1;
    } catch (err: unknown) {
      if (
        typeof err === "object" &&
        err !== null &&
        "code" in err &&
        (err as { code?: number }).code === 11000
      ) {
        return { ok: true, voted: true };
      }
      throw err;
    }
  }

  if (parsed.data.targetType === "roadmap") {
    // IMPORTANT: timestamps: false so voting NEVER alters updatedAt or contentUpdatedAt
    await Roadmap.updateOne(
      { _id: parsed.data.targetId },
      { $inc: { upvoteCount: delta } },
      { timestamps: false }
    );
    revalidatePath("/roadmaps");
    if (revalidateSlug) {
      revalidatePath(`/roadmaps/${revalidateSlug}`);
    }
  } else if (parsed.data.targetType === "proposal") {
    await ChangeProposal.updateOne(
      { _id: parsed.data.targetId },
      { $inc: { upvoteCount: delta } },
      { timestamps: false }
    );
    if (revalidateSlug) {
      revalidatePath(`/roadmaps/${revalidateSlug}/proposals`);
      revalidatePath(
        `/roadmaps/${revalidateSlug}/proposals/${parsed.data.targetId}`
      );
    }
  } else if (parsed.data.targetType === "comment") {
    await Comment.updateOne(
      { _id: parsed.data.targetId },
      { $inc: { upvoteCount: delta } },
      { timestamps: false }
    );
    if (revalidateSlug) {
      revalidatePath(`/roadmaps/${revalidateSlug}`);
    }
  } else if (parsed.data.targetType === "resource" && parsedResourceTarget) {
    // IMPORTANT: timestamps: false so resource voting NEVER alters updatedAt or contentUpdatedAt
    await Roadmap.updateOne(
      { _id: parsedResourceTarget.roadmapId },
      { $inc: { "steps.$[step].resources.$[res].upvoteCount": delta } },
      {
        arrayFilters: [
          {
            $or: [
              { "step.id": parsedResourceTarget.stepId },
              { "step._id": parsedResourceTarget.stepObjectId },
            ],
          },
          {
            $or: [
              { "res.id": parsedResourceTarget.resourceId },
              { "res._id": parsedResourceTarget.resourceObjectId },
            ],
          },
        ],
        timestamps: false,
      }
    );
    if (revalidateSlug) {
      revalidatePath(`/roadmaps/${revalidateSlug}`);
    }
  }

  return { ok: true, voted };
}
