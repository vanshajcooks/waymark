"use server";

import { auth } from "../auth";
import dbConnect from "../lib/db";
import Roadmap from "../models/Roadmap";
import User from "../models/User";
import { revalidatePath } from "next/cache";
import {
  addResourceSchema,
  addStepSchema,
  createRoadmapSchema,
  deleteResourceSchema,
  deleteRoadmapSchema,
  deleteStepSchema,
  isValidObjectId,
  moveResourceSchema,
  moveStepSchema,
  updateResourceSchema,
  updateRoadmapSchema,
  updateStepSchema,
} from "../lib/validation";

async function requireAdmin() {
  const session = await auth();
  if (!session?.user?.id || !isValidObjectId(session.user.id)) {
    throw new Error("Unauthorized");
  }

  await dbConnect();

  const dbUser = await User.findById(session.user.id).select("role").lean();
  if (!dbUser || dbUser.role !== "admin") {
    throw new Error("Unauthorized");
  }

  return session;
}

export async function createRoadmap(formData: FormData) {
  await requireAdmin();

  const parsed = createRoadmapSchema.safeParse({
    title: formData.get("title"),
    slug: formData.get("slug"),
    domain: formData.get("domain"),
  });

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid form data");
  }

  const { title, slug, domain } = parsed.data;

  const existing = await Roadmap.findOne({ slug });
  if (existing) {
    throw new Error("Roadmap with this slug already exists");
  }

  await Roadmap.create({
    title,
    slug,
    domain,
    steps: [],
  });

  revalidatePath("/admin");
  revalidatePath("/roadmaps");
}

export async function deleteRoadmap(formData: FormData) {
  await requireAdmin();

  const parsed = deleteRoadmapSchema.safeParse({
    roadmapId: formData.get("roadmapId"),
  });

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid roadmap id");
  }

  await Roadmap.findByIdAndDelete(parsed.data.roadmapId);

  revalidatePath("/admin");
  revalidatePath("/roadmaps");
}

export async function updateRoadmap(formData: FormData) {
  await requireAdmin();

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
  });

  revalidatePath("/admin");
  revalidatePath(`/admin/roadmaps/${roadmapId}`);
  revalidatePath("/roadmaps");
  revalidatePath(`/roadmaps/${slug}`);
}

export async function addStep(formData: FormData) {
  await requireAdmin();

  const parsed = addStepSchema.safeParse({
    roadmapId: formData.get("roadmapId"),
    title: formData.get("title"),
    description: formData.get("description") ?? "",
  });

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid form data");
  }

  const { roadmapId, title, description } = parsed.data;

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
    },
    { new: true }
  );

  revalidatePath(`/admin/roadmaps/${roadmapId}`);
  if (updated?.slug) {
    revalidatePath(`/roadmaps/${updated.slug}`);
  }
}

export async function deleteStep(formData: FormData) {
  await requireAdmin();

  const parsed = deleteStepSchema.safeParse({
    roadmapId: formData.get("roadmapId"),
    stepId: formData.get("stepId"),
  });

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid form data");
  }

  const { roadmapId, stepId } = parsed.data;

  const updated = await Roadmap.findByIdAndUpdate(
    roadmapId,
    {
      $pull: {
        steps: { _id: stepId },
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
  await requireAdmin();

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
    }
  );

  revalidatePath(`/admin/roadmaps/${roadmapId}`);
  revalidatePath("/roadmaps");
}

export async function deleteResource(formData: FormData) {
  await requireAdmin();

  const parsed = deleteResourceSchema.safeParse({
    roadmapId: formData.get("roadmapId"),
    stepId: formData.get("stepId"),
    resourceId: formData.get("resourceId"),
  });

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid form data");
  }

  const { roadmapId, stepId, resourceId } = parsed.data;

  await Roadmap.updateOne(
    { _id: roadmapId, "steps._id": stepId },
    {
      $pull: {
        "steps.$.resources": { _id: resourceId },
      },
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
  await requireAdmin();

  const parsed = moveStepSchema.safeParse({ roadmapId, stepId, direction });
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid parameters");
  }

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
  await requireAdmin();

  const parsed = moveResourceSchema.safeParse({
    roadmapId,
    stepId,
    resourceId,
    direction,
  });
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid parameters");
  }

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

  await roadmap.save();

  revalidatePath(`/admin/roadmaps/${parsed.data.roadmapId}`);
  revalidatePath(`/roadmaps/${roadmap.slug}`);
}

export async function updateStep(formData: FormData) {
  await requireAdmin();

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

  await Roadmap.updateOne(
    { _id: roadmapId, "steps._id": stepId },
    {
      $set: {
        "steps.$.title": title,
        "steps.$.description": description,
      },
    }
  );

  revalidatePath(`/admin/roadmaps/${roadmapId}`);
  revalidatePath("/roadmaps");
}

export async function updateResource(formData: FormData) {
  await requireAdmin();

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
      },
    },
    {
      arrayFilters: [{ "step._id": stepId }, { "res._id": resourceId }],
    }
  );

  revalidatePath(`/admin/roadmaps/${roadmapId}`);
  revalidatePath("/roadmaps");
}
