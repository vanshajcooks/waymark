"use server";

import dbConnect from "../lib/db";
import Roadmap from "../models/Roadmap";
import User from "../models/User";
import { revalidatePath } from "next/cache";
import { requireGlobalAdmin } from "../lib/auth-guards";
import {
  addResourceSchema,
  addStepSchema,
  adminResetPasswordSchema,
  createRoadmapSchema,
  deleteResourceSchema,
  deleteRoadmapSchema,
  deleteStepSchema,
  moveResourceSchema,
  moveStepSchema,
  updateResourceSchema,
  updateRoadmapSchema,
  updateStepSchema,
} from "../lib/validation";

export async function createRoadmap(formData: FormData) {
  const admin = await requireGlobalAdmin();

  const parsed = createRoadmapSchema.safeParse({
    title: formData.get("title"),
    slug: formData.get("slug"),
    domain: formData.get("domain"),
  });

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid form data");
  }

  const { title, slug, domain } = parsed.data;

  await dbConnect();

  const existing = await Roadmap.findOne({ slug });
  if (existing) {
    throw new Error("Roadmap with this slug already exists");
  }

  await Roadmap.create({
    title,
    slug,
    domain,
    status: "published",
    createdBy: admin.id,
    contentUpdatedAt: new Date(),
    steps: [],
  });

  revalidatePath("/admin");
  revalidatePath("/roadmaps");
}

export async function deleteRoadmap(formData: FormData) {
  await requireGlobalAdmin();

  const parsed = deleteRoadmapSchema.safeParse({
    roadmapId: formData.get("roadmapId"),
  });

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid roadmap id");
  }

  await dbConnect();
  // Archive instead of hard-deleting so existing user progress is preserved
  await Roadmap.findByIdAndUpdate(parsed.data.roadmapId, {
    $set: { status: "archived", contentUpdatedAt: new Date() },
  });

  revalidatePath("/admin");
  revalidatePath("/roadmaps");
}

export async function updateRoadmap(formData: FormData) {
  await requireGlobalAdmin();

  const parsed = updateRoadmapSchema.safeParse({
    roadmapId: formData.get("roadmapId"),
    title: formData.get("title"),
    domain: formData.get("domain"),
    slug: formData.get("slug"),
  });

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid form data");
  }

  const { roadmapId, title, domain, slug } = parsed.data;

  await dbConnect();

  const existing = await Roadmap.findOne({
    slug,
    _id: { $ne: roadmapId },
  });

  if (existing) {
    throw new Error("Slug already in use");
  }

  await Roadmap.findByIdAndUpdate(roadmapId, {
    title,
    domain,
    slug,
    contentUpdatedAt: new Date(),
  });

  revalidatePath("/admin");
  revalidatePath(`/admin/roadmaps/${roadmapId}`);
  revalidatePath("/roadmaps");
  revalidatePath(`/roadmaps/${slug}`);
}

export async function addStep(formData: FormData) {
  await requireGlobalAdmin();

  const parsed = addStepSchema.safeParse({
    roadmapId: formData.get("roadmapId"),
    title: formData.get("title"),
    description: formData.get("description") ?? "",
  });

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid form data");
  }

  const { roadmapId, title, description } = parsed.data;

  await dbConnect();

  const updated = await Roadmap.findByIdAndUpdate(
    roadmapId,
    {
      $push: {
        steps: {
          title,
          description,
          resources: [],
        },
      },
      $set: { contentUpdatedAt: new Date() },
    },
    { new: true }
  );

  revalidatePath(`/admin/roadmaps/${roadmapId}`);
  if (updated?.slug) {
    revalidatePath(`/roadmaps/${updated.slug}`);
  }
}

export async function deleteStep(formData: FormData) {
  await requireGlobalAdmin();

  const parsed = deleteStepSchema.safeParse({
    roadmapId: formData.get("roadmapId"),
    stepId: formData.get("stepId"),
  });

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid form data");
  }

  const { roadmapId, stepId } = parsed.data;

  await dbConnect();

  // Archive instead of hard-deleting so user progress is preserved
  const updated = await Roadmap.findOneAndUpdate(
    { _id: roadmapId, "steps._id": stepId },
    {
      $set: {
        "steps.$.archivedAt": new Date(),
        contentUpdatedAt: new Date(),
      },
      $inc: {
        version: 1,
        structureRevision: 1,
        "steps.$.revision": 1,
      },
    },
    { new: true }
  );

  revalidatePath(`/admin/roadmaps/${roadmapId}`);
  if (updated?.slug) {
    revalidatePath(`/roadmaps/${updated.slug}`);
  }
}

export async function addResource(formData: FormData) {
  await requireGlobalAdmin();

  const parsed = addResourceSchema.safeParse({
    roadmapId: formData.get("roadmapId"),
    stepId: formData.get("stepId"),
    title: formData.get("title"),
    url: formData.get("url"),
    type: formData.get("type"),
  });

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid form data");
  }

  const { roadmapId, stepId, title, url, type } = parsed.data;

  await dbConnect();

  await Roadmap.updateOne(
    { _id: roadmapId, "steps._id": stepId },
    {
      $push: {
        "steps.$.resources": {
          title,
          url,
          type,
        },
      },
      $set: { contentUpdatedAt: new Date() },
    }
  );

  revalidatePath(`/admin/roadmaps/${roadmapId}`);
  revalidatePath("/roadmaps");
}

export async function deleteResource(formData: FormData) {
  await requireGlobalAdmin();

  const parsed = deleteResourceSchema.safeParse({
    roadmapId: formData.get("roadmapId"),
    stepId: formData.get("stepId"),
    resourceId: formData.get("resourceId"),
  });

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid form data");
  }

  const { roadmapId, stepId, resourceId } = parsed.data;

  await dbConnect();

  // Archive instead of hard-deleting so user progress is preserved
  await Roadmap.updateOne(
    {
      _id: roadmapId,
      "steps._id": stepId,
      "steps.resources._id": resourceId,
    },
    {
      $set: {
        "steps.$[step].resources.$[res].archivedAt": new Date(),
        contentUpdatedAt: new Date(),
      },
      $inc: {
        version: 1,
        "steps.$[step].resources.$[res].revision": 1,
      },
    },
    {
      arrayFilters: [{ "step._id": stepId }, { "res._id": resourceId }],
    }
  );

  revalidatePath(`/admin/roadmaps/${roadmapId}`);
  revalidatePath("/roadmaps");
}

export async function moveStep(
  roadmapId: string,
  stepId: string,
  direction: "up" | "down"
) {
  await requireGlobalAdmin();

  const parsed = moveStepSchema.safeParse({ roadmapId, stepId, direction });
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid parameters");
  }

  await dbConnect();

  const roadmap = await Roadmap.findById(parsed.data.roadmapId);
  if (!roadmap) {
    throw new Error("Roadmap not found");
  }

  const index = roadmap.steps.findIndex(
    (step: { _id?: { toString(): string } }) =>
      step._id?.toString() === parsed.data.stepId
  );

  if (index === -1) return;

  const swapWith = parsed.data.direction === "up" ? index - 1 : index + 1;
  if (swapWith < 0 || swapWith >= roadmap.steps.length) {
    return;
  }

  const temp = roadmap.steps[index];
  roadmap.steps[index] = roadmap.steps[swapWith];
  roadmap.steps[swapWith] = temp;
  roadmap.contentUpdatedAt = new Date();

  await roadmap.save();

  revalidatePath(`/admin/roadmaps/${parsed.data.roadmapId}`);
  revalidatePath(`/roadmaps/${roadmap.slug}`);
}

export async function moveResource(
  roadmapId: string,
  stepId: string,
  resourceId: string,
  direction: "up" | "down"
) {
  await requireGlobalAdmin();

  const parsed = moveResourceSchema.safeParse({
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
  if (!roadmap) {
    throw new Error("Roadmap not found");
  }

  const step = roadmap.steps.find(
    (s: { _id?: { toString(): string } }) =>
      s._id?.toString() === parsed.data.stepId
  );
  if (!step || !Array.isArray(step.resources)) return;

  const index = step.resources.findIndex(
    (r: { _id?: { toString(): string } }) =>
      r._id?.toString() === parsed.data.resourceId
  );
  if (index === -1) return;

  const swapWith = parsed.data.direction === "up" ? index - 1 : index + 1;
  if (swapWith < 0 || swapWith >= step.resources.length) {
    return;
  }

  const temp = step.resources[index];
  step.resources[index] = step.resources[swapWith];
  step.resources[swapWith] = temp;
  roadmap.contentUpdatedAt = new Date();

  await roadmap.save();

  revalidatePath(`/admin/roadmaps/${parsed.data.roadmapId}`);
  revalidatePath(`/roadmaps/${roadmap.slug}`);
}

export async function updateStep(formData: FormData) {
  await requireGlobalAdmin();

  const parsed = updateStepSchema.safeParse({
    roadmapId: formData.get("roadmapId"),
    stepId: formData.get("stepId"),
    title: formData.get("title"),
    description: formData.get("description") ?? "",
  });

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid form data");
  }

  const { roadmapId, stepId, title, description } = parsed.data;

  await dbConnect();

  await Roadmap.updateOne(
    { _id: roadmapId, "steps._id": stepId },
    {
      $set: {
        "steps.$.title": title,
        "steps.$.description": description,
        contentUpdatedAt: new Date(),
      },
    }
  );

  revalidatePath(`/admin/roadmaps/${roadmapId}`);
  revalidatePath("/roadmaps");
}

export async function updateResource(formData: FormData) {
  await requireGlobalAdmin();

  const parsed = updateResourceSchema.safeParse({
    roadmapId: formData.get("roadmapId"),
    stepId: formData.get("stepId"),
    resourceId: formData.get("resourceId"),
    title: formData.get("title"),
    url: formData.get("url"),
    type: formData.get("type"),
  });

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid form data");
  }

  const { roadmapId, stepId, resourceId, title, url, type } = parsed.data;

  await dbConnect();

  await Roadmap.updateOne(
    {
      _id: roadmapId,
      "steps._id": stepId,
      "steps.resources._id": resourceId,
    },
    {
      $set: {
        "steps.$[step].resources.$[res].title": title,
        "steps.$[step].resources.$[res].url": url,
        "steps.$[step].resources.$[res].type": type,
        contentUpdatedAt: new Date(),
      },
    },
    {
      arrayFilters: [{ "step._id": stepId }, { "res._id": resourceId }],
    }
  );

  revalidatePath(`/admin/roadmaps/${roadmapId}`);
  revalidatePath("/roadmaps");
}

/**
 * Global admin password reset: sets a new password (hashed once by UserSchema
 * pre("save")) and increments sessionVersion to immediately invalidate all
 * active sessions for that user. Does not reject legacy usernames.
 */
export async function resetUserPassword(formData: FormData) {
  await requireGlobalAdmin();

  const parsed = adminResetPasswordSchema.safeParse({
    userId: formData.get("userId"),
    newPassword: formData.get("newPassword"),
  });

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid reset input");
  }

  await dbConnect();

  const user = await User.findById(parsed.data.userId);
  if (!user) {
    throw new Error("User not found");
  }

  user.password = parsed.data.newPassword;
  user.sessionVersion = (user.sessionVersion ?? 1) + 1;
  await user.save();

  revalidatePath("/admin");
}
