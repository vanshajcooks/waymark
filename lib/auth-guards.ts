import { auth } from "../auth";
import dbConnect from "./db";
import User from "../models/User";
import { isValidObjectId } from "./validation";
import { isSessionVersionValid } from "./session-validation";

export interface AuthenticatedDbUser {
  id: string;
  username: string;
  role: "user" | "admin";
  sessionVersion: number;
  displayName?: string;
  bio?: string;
  avatarUrl?: string;
}

/**
 * Loads the currently authenticated user from MongoDB and verifies:
 * 1. Session exists and user id is a valid ObjectId.
 * 2. User still exists in the database.
 * 3. Token sessionVersion matches DB sessionVersion (so password resets
 *    immediately invalidate existing sessions, including legacy tokens).
 */
export async function getAuthenticatedDbUser(): Promise<AuthenticatedDbUser | null> {
  const session = await auth();
  if (!session?.user?.id || !isValidObjectId(session.user.id)) {
    return null;
  }

  await dbConnect();

  const dbUser = await User.findById(session.user.id)
    .select("username role sessionVersion displayName bio avatarUrl")
    .lean();

  if (!dbUser) {
    return null;
  }

  if (
    !isSessionVersionValid(session.user.sessionVersion, dbUser.sessionVersion)
  ) {
    return null;
  }

  return {
    id: dbUser._id.toString(),
    username: dbUser.username,
    role: dbUser.role === "admin" ? "admin" : "user",
    sessionVersion: dbUser.sessionVersion ?? 1,
    displayName: dbUser.displayName,
    bio: dbUser.bio,
    avatarUrl: dbUser.avatarUrl,
  };
}

export async function requireAuthenticatedUser(): Promise<AuthenticatedDbUser> {
  const user = await getAuthenticatedDbUser();
  if (!user) {
    throw new Error("Unauthorized");
  }
  return user;
}

export async function requireGlobalAdmin(): Promise<AuthenticatedDbUser> {
  const user = await getAuthenticatedDbUser();
  if (!user || user.role !== "admin") {
    throw new Error("Unauthorized");
  }
  return user;
}
