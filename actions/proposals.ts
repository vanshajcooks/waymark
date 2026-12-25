"use server";

import mongoose from "mongoose";
import { revalidatePath } from "next/cache";
import dbConnect from "../lib/db";
import Roadmap from "../models/Roadmap";
import ChangeProposal, {
  type IProposalOperation,
} from "../models/ChangeProposal";
import { requireAuthenticatedUser } from "../lib/auth-guards";
import { canModerateRoadmap, canViewRoadmap } from "../lib/permissions";
import { writeRateLimiter } from "../lib/rate-limit";
import {
  createProposalSchema,
  isSafeHttpUrl,
  objectIdSchema,
  parseIsFreeInput,
  reviewProposalSchema,
} from "../lib/validation";
import {
  checkProposalConflict,
  getBaseRevisionsForOperation,
} from "../lib/proposal-merge";
import { mergeProposalInTransaction } from "../lib/proposal-transaction";

function parseOrderedStepIds(raw: FormDataEntryValue | null): string[] | undefined {
  if (typeof raw !== "string" || !raw.trim()) return undefined;
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

export async function createChangeProposal(formData: FormData) {
  const user = await requireAuthenticatedUser();

  const rate = writeRateLimiter.check(`proposal:${user.id}`);
  if (!rate.allowed) {
    return {
      ok: false,
      error: "Too many proposals submitted recently. Please wait a bit.",
    };
  }

  const rawResourceType = formData.get("payloadResourceType");
  const parsed = createProposalSchema.safeParse({
    roadmapId: formData.get("roadmapId"),
    title: formData.get("title"),
    reason: formData.get("reason"),
    operationType: formData.get("operationType"),
    stepId:
      typeof formData.get("stepId") === "string" &&
      String(formData.get("stepId")).trim()
        ? String(formData.get("stepId")).trim()
        : undefined,
    afterStepId:
      typeof formData.get("afterStepId") === "string" &&
      String(formData.get("afterStepId")).trim()
        ? String(formData.get("afterStepId")).trim()
        : undefined,
    resourceId:
      typeof formData.get("resourceId") === "string" &&
      String(formData.get("resourceId")).trim()
        ? String(formData.get("resourceId")).trim()
        : undefined,
    orderedStepIds: parseOrderedStepIds(formData.get("orderedStepIds")),
    payloadTitle:
      typeof formData.get("payloadTitle") === "string"
        ? String(formData.get("payloadTitle")).trim()
        : undefined,
    payloadDescription:
      typeof formData.get("payloadDescription") === "string"
        ? String(formData.get("payloadDescription")).trim()
        : undefined,
    payloadUrl:
      typeof formData.get("payloadUrl") === "string"
        ? String(formData.get("payloadUrl")).trim()
        : undefined,
    payloadResourceType:
      typeof rawResourceType === "string" && rawResourceType.trim()
        ? rawResourceType.trim()
        : undefined,
    payloadIsFree: parseIsFreeInput(formData.get("payloadIsFree")),
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid proposal data",
    };
  }

  const data = parsed.data;

  if (
    (data.operationType === "add_resource" ||
      data.operationType === "update_resource") &&
    (!data.payloadUrl || !isSafeHttpUrl(data.payloadUrl))
  ) {
    return {
      ok: false,
      error: "Resource URL must be a valid http:// or https:// link",
    };
  }

  await dbConnect();

  const roadmap = await Roadmap.findById(data.roadmapId).lean();
  if (!roadmap) {
    return { ok: false, error: "Roadmap not found" };
  }

  if (!canViewRoadmap(user, roadmap)) {
    return { ok: false, error: "Forbidden" };
  }

  const operation: IProposalOperation = {
    type: data.operationType,
    stepId: data.stepId,
    afterStepId: data.afterStepId,
    resourceId: data.resourceId,
    orderedStepIds: data.orderedStepIds,
    payload:
      data.operationType === "archive_step" ||
      data.operationType === "archive_resource" ||
      data.operationType === "reorder_steps"
        ? undefined
        : {
            title: data.payloadTitle,
            description: data.payloadDescription,
            url: data.payloadUrl,
            resourceType: data.payloadResourceType,
            isFree: data.payloadIsFree,
          },
  };

  const baseRevisions = getBaseRevisionsForOperation(roadmap, operation);

  const preCheck = checkProposalConflict(roadmap, {
    title: data.title,
    ...baseRevisions,
    operation,
  });

  if (!preCheck.ok) {
    return { ok: false, error: preCheck.reason };
  }

  const created = await ChangeProposal.create({
    roadmapId: new mongoose.Types.ObjectId(data.roadmapId),
    authorId: new mongoose.Types.ObjectId(user.id),
    title: data.title,
    reason: data.reason,
    status: "open",
    ...baseRevisions,
    operation,
    upvoteCount: 0,
  });

  revalidatePath(`/roadmaps/${roadmap.slug}/proposals`);
  return {
    ok: true,
    proposalId: created._id.toString(),
    slug: roadmap.slug,
  };
}

export async function rebaseChangeProposal(formData: FormData) {
  const user = await requireAuthenticatedUser();

  const parsedId = objectIdSchema.safeParse(formData.get("proposalId"));
  if (!parsedId.success) {
    return { ok: false, error: "Invalid proposal id" };
  }

  await dbConnect();

  const proposal = await ChangeProposal.findById(parsedId.data);
  if (!proposal) return { ok: false, error: "Proposal not found" };
  if (proposal.status !== "open") {
    return { ok: false, error: "Only open proposals can be refreshed" };
  }

  const roadmap = await Roadmap.findById(proposal.roadmapId).lean();
  if (!roadmap) return { ok: false, error: "Roadmap not found" };

  const isAuthor = proposal.authorId.toString() === user.id;
  if (!isAuthor && !canModerateRoadmap(user, roadmap)) {
    return { ok: false, error: "Forbidden" };
  }

  const newBases = getBaseRevisionsForOperation(roadmap, proposal.operation);
  const recheck = checkProposalConflict(roadmap, {
    title: proposal.title,
    ...newBases,
    operation: proposal.operation,
  });

  if (!recheck.ok) {
    return { ok: false, error: recheck.reason };
  }

  proposal.baseRoadmapVersion = newBases.baseRoadmapVersion;
  proposal.baseStructureRevision = newBases.baseStructureRevision;
  proposal.baseStepRevision = newBases.baseStepRevision;
  proposal.baseResourceRevision = newBases.baseResourceRevision;
  await proposal.save();

  revalidatePath(`/roadmaps/${roadmap.slug}/proposals`);
  revalidatePath(`/roadmaps/${roadmap.slug}/proposals/${proposal._id.toString()}`);
  return { ok: true };
}

export async function withdrawChangeProposal(formData: FormData) {
  const user = await requireAuthenticatedUser();

  const parsedId = objectIdSchema.safeParse(formData.get("proposalId"));
  if (!parsedId.success) {
    return { ok: false, error: "Invalid proposal id" };
  }

  await dbConnect();

  const proposal = await ChangeProposal.findById(parsedId.data);
  if (!proposal) return { ok: false, error: "Proposal not found" };
  if (proposal.authorId.toString() !== user.id) {
    return { ok: false, error: "Only the author can withdraw this proposal" };
  }
  if (proposal.status !== "open") {
    return { ok: false, error: "Only open proposals can be withdrawn" };
  }

  const roadmap = await Roadmap.findById(proposal.roadmapId)
    .select("slug")
    .lean();

  proposal.status = "withdrawn";
  await proposal.save();

  if (roadmap?.slug) {
    revalidatePath(`/roadmaps/${roadmap.slug}/proposals`);
    revalidatePath(
      `/roadmaps/${roadmap.slug}/proposals/${proposal._id.toString()}`
    );
  }
  return { ok: true };
}

export async function approveChangeProposal(formData: FormData) {
  const user = await requireAuthenticatedUser();

  const parsed = reviewProposalSchema.safeParse({
    proposalId: formData.get("proposalId"),
    reviewNote: formData.get("reviewNote") ?? "",
  });

  if (!parsed.success) {
    return {
      ok: false,
      conflict: false,
      error: parsed.error.issues[0]?.message ?? "Invalid input",
    };
  }

  await dbConnect();

  const proposal = await ChangeProposal.findById(parsed.data.proposalId)
    .select("roadmapId")
    .lean();
  if (!proposal) {
    return { ok: false, conflict: false, error: "Proposal not found" };
  }

  const roadmap = await Roadmap.findById(proposal.roadmapId)
    .select("slug createdBy moderators status")
    .lean();
  if (!roadmap) {
    return { ok: false, conflict: false, error: "Roadmap not found" };
  }

  if (!canModerateRoadmap(user, roadmap)) {
    return { ok: false, conflict: false, error: "Forbidden" };
  }

  const result = await mergeProposalInTransaction({
    proposalId: parsed.data.proposalId,
    reviewerId: user.id,
    reviewNote: parsed.data.reviewNote,
  });

  if (result.ok) {
    revalidatePath("/roadmaps");
    revalidatePath(`/roadmaps/${result.roadmapSlug}`);
    revalidatePath(`/roadmaps/${result.roadmapSlug}/proposals`);
    revalidatePath(
      `/roadmaps/${result.roadmapSlug}/proposals/${parsed.data.proposalId}`
    );
    revalidatePath(`/roadmaps/${result.roadmapSlug}/changelog`);
  }

  return result;
}

export async function rejectChangeProposal(formData: FormData) {
  const user = await requireAuthenticatedUser();

  const parsed = reviewProposalSchema.safeParse({
    proposalId: formData.get("proposalId"),
    reviewNote: formData.get("reviewNote") ?? "",
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid input",
    };
  }

  await dbConnect();

  const proposal = await ChangeProposal.findById(parsed.data.proposalId);
  if (!proposal) return { ok: false, error: "Proposal not found" };
  if (proposal.status !== "open") {
    return { ok: false, error: `Proposal is already ${proposal.status}` };
  }

  const roadmap = await Roadmap.findById(proposal.roadmapId)
    .select("slug createdBy moderators status")
    .lean();
  if (!roadmap) return { ok: false, error: "Roadmap not found" };

  if (!canModerateRoadmap(user, roadmap)) {
    return { ok: false, error: "Forbidden" };
  }

  proposal.status = "rejected";
  proposal.reviewedBy = new mongoose.Types.ObjectId(user.id);
  proposal.reviewedAt = new Date();
  proposal.reviewNote = parsed.data.reviewNote || undefined;
  await proposal.save();

  revalidatePath(`/roadmaps/${roadmap.slug}/proposals`);
  revalidatePath(
    `/roadmaps/${roadmap.slug}/proposals/${proposal._id.toString()}`
  );
  return { ok: true };
}
