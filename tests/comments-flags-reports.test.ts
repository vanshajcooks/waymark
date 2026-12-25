import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";

const mockGetAuthenticatedDbUser = vi.fn();

vi.mock("../lib/auth-guards", () => ({
  getAuthenticatedDbUser: () => mockGetAuthenticatedDbUser(),
  requireAuthenticatedUser: async () => {
    const user = await mockGetAuthenticatedDbUser();
    if (!user) throw new Error("Unauthorized");
    return user;
  },
  requireGlobalAdmin: async () => {
    const user = await mockGetAuthenticatedDbUser();
    if (!user || user.role !== "admin") throw new Error("Unauthorized");
    return user;
  },
}));

vi.mock("../lib/db", () => ({
  default: async () => mongoose,
}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

import User from "../models/User";
import Roadmap from "../models/Roadmap";
import Comment from "../models/Comment";
import ResourceFlag from "../models/ResourceFlag";
import Report from "../models/Report";
import Vote from "../models/Vote";
import {
  createComment,
  softDeleteComment,
  togglePinComment,
} from "../actions/comments";
import { flagResource, resolveResourceFlag } from "../actions/flags";
import { resolveReport, submitReport } from "../actions/reports";
import { toggleVote } from "../actions/votes";

function makeFormData(entries: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(entries)) {
    fd.set(k, v);
  }
  return fd;
}

describe("Phase 4: comments, resource voting/flags, and spam reporting", () => {
  let mongod: MongoMemoryServer;

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create({
      binary: {
        version: "7.0.14",
        os: { os: "linux", dist: "ubuntu", release: "22.04" },
      },
    });
    await mongoose.connect(mongod.getUri("waymark_phase4_test"));
    await Promise.all([
      User.syncIndexes(),
      Roadmap.syncIndexes(),
      Comment.syncIndexes(),
      ResourceFlag.syncIndexes(),
      Report.syncIndexes(),
      Vote.syncIndexes(),
    ]);
  }, 60_000);

  afterAll(async () => {
    await mongoose.disconnect();
    if (mongod) await mongod.stop();
  }, 30_000);

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("enforces 1-level replies and comment pin/delete permissions", async () => {
    const owner = await User.create({
      username: "p4_owner",
      password: "password123",
      role: "user",
    });
    const alice = await User.create({
      username: "p4_alice",
      password: "password123",
      role: "user",
    });
    const bob = await User.create({
      username: "p4_bob",
      password: "password123",
      role: "user",
    });

    const roadmap = await Roadmap.create({
      slug: "p4-comments-roadmap",
      title: "Comments Roadmap",
      domain: "Web",
      status: "published",
      createdBy: owner._id,
      steps: [],
    });

    // Alice posts a top-level comment
    mockGetAuthenticatedDbUser.mockResolvedValue({
      id: alice._id.toString(),
      username: alice.username,
      role: "user",
      sessionVersion: 1,
    });
    const topRes = await createComment(
      makeFormData({
        roadmapId: roadmap._id.toString(),
        targetType: "roadmap",
        targetId: roadmap._id.toString(),
        body: "Great roadmap!",
      })
    );
    expect(topRes.ok).toBe(true);
    const topId = topRes.commentId!;

    // Bob replies (1 level deep) -> allowed
    mockGetAuthenticatedDbUser.mockResolvedValue({
      id: bob._id.toString(),
      username: bob.username,
      role: "user",
      sessionVersion: 1,
    });
    const replyRes = await createComment(
      makeFormData({
        roadmapId: roadmap._id.toString(),
        targetType: "roadmap",
        targetId: roadmap._id.toString(),
        parentId: topId,
        body: "Agreed!",
      })
    );
    expect(replyRes.ok).toBe(true);
    const replyId = replyRes.commentId!;

    // Replying to a reply (2 levels deep) -> rejected
    const nestedRes = await createComment(
      makeFormData({
        roadmapId: roadmap._id.toString(),
        targetType: "roadmap",
        targetId: roadmap._id.toString(),
        parentId: replyId,
        body: "Nested reply",
      })
    );
    expect(nestedRes.ok).toBe(false);
    expect(nestedRes.error).toMatch(/one level/i);

    // Non-mod Bob cannot pin or delete Alice's comment
    const pinFail = await togglePinComment(makeFormData({ commentId: topId }));
    expect(pinFail.ok).toBe(false);
    const delFail = await softDeleteComment(makeFormData({ commentId: topId }));
    expect(delFail.ok).toBe(false);

    // Owner CAN pin Alice's comment
    mockGetAuthenticatedDbUser.mockResolvedValue({
      id: owner._id.toString(),
      username: owner.username,
      role: "user",
      sessionVersion: 1,
    });
    const pinOk = await togglePinComment(makeFormData({ commentId: topId }));
    expect(pinOk.ok).toBe(true);
    expect(pinOk.isPinned).toBe(true);

    // Alice CAN soft-delete her own comment (which also clears isPinned)
    mockGetAuthenticatedDbUser.mockResolvedValue({
      id: alice._id.toString(),
      username: alice.username,
      role: "user",
      sessionVersion: 1,
    });
    const delOk = await softDeleteComment(makeFormData({ commentId: topId }));
    expect(delOk.ok).toBe(true);
    const deletedDoc = await Comment.findById(topId).lean();
    expect(deletedDoc?.deletedAt).toBeInstanceOf(Date);
    expect(deletedDoc?.isPinned).toBe(false);
  });

  it("keeps contentUpdatedAt and updatedAt unchanged when upvoting or flagging a resource, and blocks duplicate open flags", async () => {
    const owner = await User.create({
      username: "p4_flag_owner",
      password: "password123",
      role: "user",
    });
    const learner = await User.create({
      username: "p4_flag_learner",
      password: "password123",
      role: "user",
    });

    const originalContentDate = new Date("2025-05-01T00:00:00Z");
    const roadmap = await Roadmap.create({
      slug: "p4-vote-flag-roadmap",
      title: "Vote & Flag Roadmap",
      domain: "Systems",
      status: "published",
      createdBy: owner._id,
      contentUpdatedAt: originalContentDate,
      steps: [
        {
          id: "step-a",
          title: "Step A",
          revision: 1,
          resources: [
            {
              id: "res-a",
              title: "Docs",
              url: "https://example.com/docs",
              type: "docs",
              revision: 1,
              upvoteCount: 0,
              openFlagCount: 0,
            },
          ],
        },
      ],
    });
    const initialUpdatedAt = (
      await Roadmap.findById(roadmap._id).select("updatedAt").lean()
    ) as unknown as { updatedAt: Date };

    mockGetAuthenticatedDbUser.mockResolvedValue({
      id: learner._id.toString(),
      username: learner.username,
      role: "user",
      sessionVersion: 1,
    });

    // Upvote resource
    const voteRes = await toggleVote(
      "resource",
      `${roadmap._id.toString()}:res-a`,
      roadmap.slug
    );
    expect(voteRes.ok).toBe(true);

    // Flag resource
    const flagRes = await flagResource(
      makeFormData({
        roadmapId: roadmap._id.toString(),
        stepId: "step-a",
        resourceId: "res-a",
        reason: "broken_link",
        note: "Returns 404",
      })
    );
    expect(flagRes.ok).toBe(true);

    // Duplicate open flag from same user rejected
    const dupFlag = await flagResource(
      makeFormData({
        roadmapId: roadmap._id.toString(),
        stepId: "step-a",
        resourceId: "res-a",
        reason: "outdated",
      })
    );
    expect(dupFlag.ok).toBe(false);

    // Verify counts updated WITHOUT changing contentUpdatedAt or updatedAt
    const afterVoteAndFlag = (await Roadmap.findById(roadmap._id).lean()) as unknown as {
      contentUpdatedAt: Date;
      updatedAt: Date;
      steps: Array<{ resources: Array<{ upvoteCount: number; openFlagCount: number }> }>;
    };
    expect(afterVoteAndFlag.steps[0].resources[0].upvoteCount).toBe(1);
    expect(afterVoteAndFlag.steps[0].resources[0].openFlagCount).toBe(1);
    expect(afterVoteAndFlag.contentUpdatedAt.getTime()).toBe(
      originalContentDate.getTime()
    );
    expect(afterVoteAndFlag.updatedAt.getTime()).toBe(
      initialUpdatedAt.updatedAt.getTime()
    );

    // Owner resolves the flag -> openFlagCount returns to 0, timestamps still untouched
    const openFlagDoc = await ResourceFlag.findOne({
      roadmapId: roadmap._id,
      status: "open",
    }).lean();
    mockGetAuthenticatedDbUser.mockResolvedValue({
      id: owner._id.toString(),
      username: owner.username,
      role: "user",
      sessionVersion: 1,
    });
    await resolveResourceFlag(
      makeFormData({
        flagId: openFlagDoc!._id.toString(),
        resolution: "resolved",
      })
    );
    const afterResolve = (await Roadmap.findById(roadmap._id).lean()) as unknown as {
      contentUpdatedAt: Date;
      steps: Array<{ resources: Array<{ openFlagCount: number }> }>;
    };
    expect(afterResolve.steps[0].resources[0].openFlagCount).toBe(0);
    expect(afterResolve.contentUpdatedAt.getTime()).toBe(
      originalContentDate.getTime()
    );
  });

  it("allows users to report spam and restricts report resolution to global admins", async () => {
    const user = await User.create({
      username: "p4_reporter",
      password: "password123",
      role: "user",
    });
    const admin = await User.create({
      username: "p4_admin",
      password: "password123",
      role: "admin",
    });

    mockGetAuthenticatedDbUser.mockResolvedValue({
      id: user._id.toString(),
      username: user.username,
      role: "user",
      sessionVersion: 1,
    });

    const reportRes = await submitReport(
      makeFormData({
        targetType: "roadmap",
        targetId: "507f1f77bcf86cd799439011",
        reason: "spam",
        note: "Spam links",
      })
    );
    expect(reportRes.ok).toBe(true);

    // Duplicate open report rejected
    const dupReport = await submitReport(
      makeFormData({
        targetType: "roadmap",
        targetId: "507f1f77bcf86cd799439011",
        reason: "spam",
      })
    );
    expect(dupReport.ok).toBe(false);

    const reportDoc = await Report.findOne({
      reporterId: user._id,
      status: "open",
    }).lean();
    expect(reportDoc).toBeTruthy();

    // Non-admin cannot resolve report
    await expect(
      resolveReport(
        makeFormData({
          reportId: reportDoc!._id.toString(),
          resolution: "resolved",
        })
      )
    ).rejects.toThrow("Unauthorized");

    // Global admin CAN resolve report
    mockGetAuthenticatedDbUser.mockResolvedValue({
      id: admin._id.toString(),
      username: admin.username,
      role: "admin",
      sessionVersion: 1,
    });
    await resolveReport(
      makeFormData({
        reportId: reportDoc!._id.toString(),
        resolution: "resolved",
      })
    );
    const updatedReport = await Report.findById(reportDoc!._id).lean();
    expect(updatedReport?.status).toBe("resolved");
  });
});
