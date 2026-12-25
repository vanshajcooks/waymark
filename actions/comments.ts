"use server";

import mongoose from "mongoose";
import { revalidatePath } from "next/cache";
import dbConnect from "../lib/db";
import Comment from "../models/Comment";
import Roadmap from "../models/Roadmap";
import ChangeProposal from "../models/ChangeProposal";
import { requireAuthenticatedUser } from "../lib/auth-guards";
import {
  canDeleteComment,
  canModerateRoadmap,
  canViewRoadmap,
} from "../lib/permissions";
import { writeRateLimiter } from "../lib/rate-limit";
import {
  commentActionSchema,
  createCommentSchema,
  isValidObjectId,
} from "../lib/validation";

function revalidateCommentPaths(
  slug: string,
  targetType: string,
  targetId: string
) {
  revalidatePath(`/roadmaps/${slug}`);
  if (targetType === "proposal") {
    revalidatePath(`/roadmaps/${slug}/proposals/${targetId}`);
  }
}

export async function createComment(formData: FormData) {
  const user = await requireAuthenticatedUser();

  const rate = writeRateLimiter.check(`comment:${user.id}`);
  if (!rate.allowed) {
    return {
      ok: false,
      error: "Too many comments posted recently. Please slow down.",
    };
  }

  const rawParentId = formData.get("parentId");
  const parsed = createCommentSchema.safeParse({
    roadmapId: formData.get("roadmapId"),
    targetType: formData.get("targetType"),
    targetId: formData.get("targetId"),
    parentId:
      typeof rawParentId === "string" && rawParentId.trim()
        ? rawParentId.trim()
        : undefined,
    body: formData.get("body"),
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid comment input",
    };
  }

  const data = parsed.data;

  await dbConnect();

  const roadmap = await Roadmap.findById(data.roadmapId)
    .select("slug status createdBy moderators steps.id steps._id")
    .lean();
  if (!roadmap) {
    return { ok: false, error: "Roadmap not found" };
  }
  if (!canViewRoadmap(user, roadmap)) {
    return { ok: false, error: "Forbidden" };
  }

  // Validate target exists on this roadmap
  if (data.targetType === "roadmap") {
    if (data.targetId !== roadmap._id.toString()) {
      return { ok: false, error: "Invalid roadmap target" };
    }
  } else if (data.targetType === "step") {
    const stepExists = (roadmap.steps ?? []).some(
      (s) => s.id === data.targetId || s._id?.toString() === data.targetId
    );
    if (!stepExists) {
      return { ok: false, error: "Step not found in roadmap" };
    }
  } else if (data.targetType === "proposal") {
    if (!isValidObjectId(data.targetId)) {
      return { ok: false, error: "Invalid proposal id" };
    }
    const proposalExists = await ChangeProposal.exists({
      _id: data.targetId,
      roadmapId: roadmap._id,
    });
    if (!proposalExists) {
      return { ok: false, error: "Proposal not found" };
    }
  }

  // Enforce strictly 1 reply level (no replying to a reply)
  if (data.parentId) {
    const parent = await Comment.findById(data.parentId)
      .select("roadmapId targetType targetId parentId deletedAt")
      .lean();

    if (
      !parent ||
      parent.roadmapId.toString() !== roadmap._id.toString() ||
      parent.targetType !== data.targetType ||
      parent.targetId !== data.targetId
    ) {
      return { ok: false, error: "Parent comment not found" };
    }

    if (parent.parentId) {
      return {
        ok: false,
        error: "Replies are limited to one level deep.",
      };
    }

    if (parent.deletedAt) {
      return { ok: false, error: "Cannot reply to a deleted comment." };
    }
  }

  const created = await Comment.create({
    roadmapId: roadmap._id,
    targetType: data.targetType,
    targetId: data.targetId,
    parentId: data.parentId
      ? new mongoose.Types.ObjectId(data.parentId)
      : null,
    authorId: new mongoose.Types.ObjectId(user.id),
    body: data.body,
    upvoteCount: 0,
    isPinned: false,
  });

  revalidateCommentPaths(roadmap.slug, data.targetType, data.targetId);
  return { ok: true, commentId: created._id.toString() };
}

export async function togglePinComment(formData: FormData) {
  const user = await requireAuthenticatedUser();

  const parsed = commentActionSchema.safeParse({
    commentId: formData.get("commentId"),
  });
  if (!parsed.success) {
    return { ok: false, error: "Invalid comment id" };
  }

  await dbConnect();

  const comment = await Comment.findById(parsed.data.commentId);
  if (!comment || comment.deletedAt) {
    return { ok: false, error: "Comment not found" };
  }

  if (comment.parentId) {
    return { ok: false, error: "Only top-level comments can be pinned" };
  }

  const roadmap = await Roadmap.findById(comment.roadmapId)
    .select("slug status createdBy moderators")
    .lean();
  if (!roadmap) {
    return { ok: false, error: "Roadmap not found" };
  }

  if (!canModerateRoadmap(user, roadmap)) {
    return { ok: false, error: "Forbidden" };
  }

  comment.isPinned = !comment.isPinned;
  await comment.save();

  revalidateCommentPaths(roadmap.slug, comment.targetType, comment.targetId);
  return { ok: true, isPinned: comment.isPinned };
}

export async function softDeleteComment(formData: FormData) {
  const user = await requireAuthenticatedUser();

  const parsed = commentActionSchema.safeParse({
    commentId: formData.get("commentId"),
  });
  if (!parsed.success) {
    return { ok: false, error: "Invalid comment id" };
  }

  await dbConnect();

  const comment = await Comment.findById(parsed.data.commentId);
  if (!comment) {
    return { ok: false, error: "Comment not found" };
  }

  const roadmap = await Roadmap.findById(comment.roadmapId)
    .select("slug status createdBy moderators")
    .lean();
  if (!roadmap) {
    return { ok: false, error: "Roadmap not found" };
  }

  if (!canDeleteComment(user, roadmap, comment.authorId)) {
    return { ok: false, error: "Forbidden" };
  }

  comment.deletedAt = new Date();
  comment.deletedBy = new mongoose.Types.ObjectId(user.id);
  comment.isPinned = false;
  await comment.save();

  revalidateCommentPaths(roadmap.slug, comment.targetType, comment.targetId);
  return { ok: true };
}
