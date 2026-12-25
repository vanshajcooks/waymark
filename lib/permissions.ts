export interface PermissionUser {
  id: string;
  role: "user" | "admin";
}

export interface IdLike {
  toString(): string;
}

export interface PermissionRoadmap {
  status?: "draft" | "published" | "archived";
  createdBy?: string | IdLike | null;
  moderators?: Array<string | IdLike> | null;
}

function toIdString(value: string | IdLike | null | undefined): string | null {
  if (!value) return null;
  return typeof value === "string" ? value : value.toString();
}

export function isGlobalAdmin(
  user: PermissionUser | null | undefined
): boolean {
  return Boolean(user && user.role === "admin");
}

export function isRoadmapOwner(
  user: PermissionUser | null | undefined,
  roadmap: PermissionRoadmap | null | undefined
): boolean {
  if (!user || !roadmap) return false;
  const ownerId = toIdString(roadmap.createdBy);
  return ownerId !== null && ownerId === user.id;
}

export function isExplicitRoadmapModerator(
  user: PermissionUser | null | undefined,
  roadmap: PermissionRoadmap | null | undefined
): boolean {
  if (!user || !roadmap || !Array.isArray(roadmap.moderators)) return false;
  return roadmap.moderators.some((mod) => toIdString(mod) === user.id);
}

/**
 * Published (or legacy roadmaps with undefined status) are publicly visible.
 * Draft and archived roadmaps are visible only to owners, moderators, and global admins.
 */
export function canViewRoadmap(
  user: PermissionUser | null | undefined,
  roadmap: PermissionRoadmap | null | undefined
): boolean {
  if (!roadmap) return false;
  if (!roadmap.status || roadmap.status === "published") {
    return true;
  }
  return canModerateRoadmap(user, roadmap);
}

/**
 * Roadmap moderators, roadmap owners, and global admins can moderate a roadmap
 * (edit metadata/steps/resources, publish/archive, review proposals/flags, pin/delete comments).
 */
export function canModerateRoadmap(
  user: PermissionUser | null | undefined,
  roadmap: PermissionRoadmap | null | undefined
): boolean {
  if (!user || !roadmap) return false;
  return (
    isGlobalAdmin(user) ||
    isRoadmapOwner(user, roadmap) ||
    isExplicitRoadmapModerator(user, roadmap)
  );
}

/**
 * Only the roadmap owner and global admins can add or remove moderators.
 */
export function canManageModerators(
  user: PermissionUser | null | undefined,
  roadmap: PermissionRoadmap | null | undefined
): boolean {
  if (!user || !roadmap) return false;
  return isGlobalAdmin(user) || isRoadmapOwner(user, roadmap);
}

/**
 * Comments can be deleted by their author, any moderator/owner of the roadmap, or a global admin.
 */
export function canDeleteComment(
  user: PermissionUser | null | undefined,
  roadmap: PermissionRoadmap | null | undefined,
  commentAuthorId: string | IdLike | null | undefined
): boolean {
  if (!user) return false;
  const authorId = toIdString(commentAuthorId);
  if (authorId !== null && authorId === user.id) return true;
  return canModerateRoadmap(user, roadmap);
}
