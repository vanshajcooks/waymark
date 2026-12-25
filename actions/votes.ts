"use server";

import mongoose from "mongoose";
import { revalidatePath } from "next/cache";
import dbConnect from "../lib/db";
import Vote, { type VoteTargetType } from "../models/Vote";
import Roadmap from "../models/Roadmap";
import ChangeProposal from "../models/ChangeProposal";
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

  // Verify target exists for roadmap & proposal votes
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
      // Handle concurrent duplicate key gracefully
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
  }

  return { ok: true, voted };
}
