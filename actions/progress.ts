"use server";

import dbConnect from "../lib/db";
import Progress from "../models/Progress";
import Roadmap from "../models/Roadmap";
import { revalidatePath } from "next/cache";
import { getAuthenticatedDbUser } from "../lib/auth-guards";
import { toggleProgressSchema } from "../lib/validation";

export async function toggleResourceCompletion(
  roadmapId: string,
  resourceId: string
) {
  try {
    const user = await getAuthenticatedDbUser();
    if (!user) {
      return { ok: false, error: "Unauthorized" };
    }

    const parsed = toggleProgressSchema.safeParse({ roadmapId, resourceId });
    if (!parsed.success) {
      return { ok: false, error: "Invalid input" };
    }

    await dbConnect();

    const roadmap = await Roadmap.findById(parsed.data.roadmapId)
      .select("slug steps.resources._id steps.resources.id")
      .lean();

    if (!roadmap) {
      return { ok: false, error: "Roadmap not found" };
    }

    const resourceExists = Array.isArray(roadmap.steps)
      ? roadmap.steps.some(
          (step: {
            resources?: Array<{ _id?: { toString(): string }; id?: string }>;
          }) =>
            Array.isArray(step.resources) &&
            step.resources.some(
              (res) =>
                res.id === parsed.data.resourceId ||
                res._id?.toString() === parsed.data.resourceId
            )
        )
      : false;

    if (!resourceExists) {
      return { ok: false, error: "Resource not found in roadmap" };
    }

    let progress = await Progress.findOne({
      userId: user.id,
      roadmapId: parsed.data.roadmapId,
    });

    if (!progress) {
      progress = await Progress.create({
        userId: user.id,
        roadmapId: parsed.data.roadmapId,
        completedResources: [],
      });
    }

    const alreadyCompleted = progress.completedResources.includes(
      parsed.data.resourceId
    );

    if (alreadyCompleted) {
      progress.completedResources = progress.completedResources.filter(
        (id: string) => id !== parsed.data.resourceId
      );
    } else {
      progress.completedResources.push(parsed.data.resourceId);
    }

    await progress.save();

    revalidatePath(`/roadmaps/${roadmap.slug}`);
    revalidatePath("/roadmaps");
    return { ok: true };
  } catch (err) {
    console.error("Progress toggle failed:", err);
    return { ok: false, error: "Failed to update progress" };
  }
}
