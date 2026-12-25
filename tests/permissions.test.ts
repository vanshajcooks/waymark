import { describe, expect, it } from "vitest";
import {
  canDeleteComment,
  canManageModerators,
  canModerateRoadmap,
  canViewRoadmap,
  type PermissionRoadmap,
  type PermissionUser,
} from "../lib/permissions";

const regularUser: PermissionUser = { id: "user-1", role: "user" };
const moderatorUser: PermissionUser = { id: "mod-1", role: "user" };
const ownerUser: PermissionUser = { id: "owner-1", role: "user" };
const globalAdmin: PermissionUser = { id: "admin-1", role: "admin" };

const publishedRoadmap: PermissionRoadmap = {
  status: "published",
  createdBy: "owner-1",
  moderators: ["mod-1"],
};

const draftRoadmap: PermissionRoadmap = {
  status: "draft",
  createdBy: "owner-1",
  moderators: ["mod-1"],
};

const archivedRoadmap: PermissionRoadmap = {
  status: "archived",
  createdBy: "owner-1",
  moderators: ["mod-1"],
};

describe("canViewRoadmap", () => {
  it("allows everyone to view published or legacy roadmaps", () => {
    expect(canViewRoadmap(null, publishedRoadmap)).toBe(true);
    expect(canViewRoadmap(regularUser, publishedRoadmap)).toBe(true);
    expect(canViewRoadmap(null, { createdBy: "owner-1", moderators: [] })).toBe(
      true
    );
  });

  it("restricts draft and archived roadmaps to owner, moderators, and global admins", () => {
    expect(canViewRoadmap(null, draftRoadmap)).toBe(false);
    expect(canViewRoadmap(regularUser, draftRoadmap)).toBe(false);
    expect(canViewRoadmap(moderatorUser, draftRoadmap)).toBe(true);
    expect(canViewRoadmap(ownerUser, draftRoadmap)).toBe(true);
    expect(canViewRoadmap(globalAdmin, draftRoadmap)).toBe(true);

    expect(canViewRoadmap(null, archivedRoadmap)).toBe(false);
    expect(canViewRoadmap(regularUser, archivedRoadmap)).toBe(false);
    expect(canViewRoadmap(moderatorUser, archivedRoadmap)).toBe(true);
    expect(canViewRoadmap(ownerUser, archivedRoadmap)).toBe(true);
    expect(canViewRoadmap(globalAdmin, archivedRoadmap)).toBe(true);
  });
});

describe("canModerateRoadmap", () => {
  it("allows owner, explicit moderators, and global admins only", () => {
    expect(canModerateRoadmap(null, publishedRoadmap)).toBe(false);
    expect(canModerateRoadmap(regularUser, publishedRoadmap)).toBe(false);
    expect(canModerateRoadmap(moderatorUser, publishedRoadmap)).toBe(true);
    expect(canModerateRoadmap(ownerUser, publishedRoadmap)).toBe(true);
    expect(canModerateRoadmap(globalAdmin, publishedRoadmap)).toBe(true);
  });
});

describe("canManageModerators", () => {
  it("allows only roadmap owner and global admin (not co-moderators)", () => {
    expect(canManageModerators(null, publishedRoadmap)).toBe(false);
    expect(canManageModerators(regularUser, publishedRoadmap)).toBe(false);
    expect(canManageModerators(moderatorUser, publishedRoadmap)).toBe(false);
    expect(canManageModerators(ownerUser, publishedRoadmap)).toBe(true);
    expect(canManageModerators(globalAdmin, publishedRoadmap)).toBe(true);
  });
});

describe("canDeleteComment", () => {
  it("allows comment author, roadmap moderator/owner, or global admin", () => {
    expect(canDeleteComment(null, publishedRoadmap, "user-1")).toBe(false);
    expect(canDeleteComment(regularUser, publishedRoadmap, "user-1")).toBe(true);
    expect(canDeleteComment(regularUser, publishedRoadmap, "other-user")).toBe(
      false
    );
    expect(canDeleteComment(moderatorUser, publishedRoadmap, "other-user")).toBe(
      true
    );
    expect(canDeleteComment(ownerUser, publishedRoadmap, "other-user")).toBe(
      true
    );
    expect(canDeleteComment(globalAdmin, publishedRoadmap, "other-user")).toBe(
      true
    );
  });
});
