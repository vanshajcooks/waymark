"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import dbConnect from "../lib/db";
import User from "../models/User";
import { authRateLimiter } from "../lib/rate-limit";
import {
  registerSchema,
  updateProfileSchema,
  usernameSchema,
} from "../lib/validation";
import { requireAuthenticatedUser } from "../lib/auth-guards";

export async function registerUser(formData: FormData) {
  const hdrs = await headers();
  const ip =
    hdrs.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    hdrs.get("x-real-ip")?.trim() ||
    "unknown-ip";

  const ipRate = authRateLimiter.check(`register:ip:${ip}`);
  if (!ipRate.allowed) {
    return {
      ok: false,
      error: "Too many registration attempts. Please try again later.",
    };
  }

  const parsed = registerSchema.safeParse({
    username: formData.get("username"),
    password: formData.get("password"),
    displayName: formData.get("displayName") ?? "",
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid registration input",
    };
  }

  const { username, password, displayName } = parsed.data;

  const userRate = authRateLimiter.check(`register:user:${username}`);
  if (!userRate.allowed) {
    return {
      ok: false,
      error: "Too many registration attempts. Please try again later.",
    };
  }

  await dbConnect();

  const existing = await User.findOne({ username }).select("_id").lean();
  if (existing) {
    return { ok: false, error: "Username is already taken" };
  }

  // Password is hashed once by UserSchema pre("save")
  await User.create({
    username,
    password,
    displayName: displayName || undefined,
    role: "user",
    sessionVersion: 1,
    oauthAccounts: [],
  });

  return { ok: true, username };
}

export async function updateProfile(formData: FormData) {
  const currentUser = await requireAuthenticatedUser();

  const parsed = updateProfileSchema.safeParse({
    displayName: formData.get("displayName") ?? "",
    bio: formData.get("bio") ?? "",
    newUsername:
      typeof formData.get("newUsername") === "string"
        ? formData.get("newUsername")
        : undefined,
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid profile input",
    };
  }

  const { displayName, bio, newUsername } = parsed.data;

  await dbConnect();

  const userDoc = await User.findById(currentUser.id);
  if (!userDoc) {
    return { ok: false, error: "User not found" };
  }

  const oldUsername = userDoc.username;

  // Enforce the new username regex ONLY when changing username
  if (newUsername && newUsername !== userDoc.username) {
    const validUsername = usernameSchema.safeParse(newUsername);
    if (!validUsername.success) {
      return {
        ok: false,
        error: validUsername.error.issues[0]?.message ?? "Invalid username",
      };
    }

    const collision = await User.findOne({
      username: validUsername.data,
      _id: { $ne: userDoc._id },
    })
      .select("_id")
      .lean();

    if (collision) {
      return { ok: false, error: "Username is already taken" };
    }

    userDoc.username = validUsername.data;
  }

  userDoc.displayName = displayName;
  userDoc.bio = bio;
  await userDoc.save();

  revalidatePath(`/u/${oldUsername}`);
  revalidatePath(`/u/${userDoc.username}`);
  return { ok: true, username: userDoc.username };
}
