"use server";

import mongoose from "mongoose";
import { revalidatePath } from "next/cache";
import dbConnect from "../lib/db";
import Report from "../models/Report";
import {
  requireAuthenticatedUser,
  requireGlobalAdmin,
} from "../lib/auth-guards";
import { writeRateLimiter } from "../lib/rate-limit";
import { createReportSchema, resolveReportSchema } from "../lib/validation";

export async function submitReport(formData: FormData) {
  const user = await requireAuthenticatedUser();

  const rate = writeRateLimiter.check(`report:${user.id}`);
  if (!rate.allowed) {
    return {
      ok: false,
      error: "Too many reports submitted recently. Please slow down.",
    };
  }

  const parsed = createReportSchema.safeParse({
    targetType: formData.get("targetType"),
    targetId: formData.get("targetId"),
    reason: formData.get("reason"),
    note: formData.get("note") ?? "",
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid report input",
    };
  }

  await dbConnect();

  try {
    await Report.create({
      reporterId: new mongoose.Types.ObjectId(user.id),
      targetType: parsed.data.targetType,
      targetId: parsed.data.targetId,
      reason: parsed.data.reason,
      note: parsed.data.note || undefined,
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
        error: "You already have an open report for this item.",
      };
    }
    throw err;
  }

  revalidatePath("/admin");
  return { ok: true };
}

export async function resolveReport(formData: FormData) {
  const admin = await requireGlobalAdmin();

  const parsed = resolveReportSchema.safeParse({
    reportId: formData.get("reportId"),
    resolution: formData.get("resolution"),
  });

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid input");
  }

  await dbConnect();

  await Report.findByIdAndUpdate(parsed.data.reportId, {
    $set: {
      status: parsed.data.resolution,
      resolvedBy: new mongoose.Types.ObjectId(admin.id),
      resolvedAt: new Date(),
    },
  });

  revalidatePath("/admin");
}
