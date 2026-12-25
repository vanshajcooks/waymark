import { afterAll, beforeAll, describe, expect, it } from "vitest";
import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import User from "../models/User";
import Roadmap from "../models/Roadmap";
import ChangeProposal from "../models/ChangeProposal";
import ChangelogEntry from "../models/ChangelogEntry";
import Vote from "../models/Vote";
import { mergeProposalInTransaction } from "../lib/proposal-transaction";

describe("proposal merge transactions & voting (replica set integration)", () => {
  let replSet: MongoMemoryReplSet;

  beforeAll(async () => {
    replSet = await MongoMemoryReplSet.create({
      binary: {
        version: "7.0.14",
        os: {
          os: "linux",
          dist: "ubuntu",
          release: "22.04",
        },
      },
      replSet: { count: 1 },
    });

    await mongoose.connect(replSet.getUri("waymark_tx_test"));
    await Promise.all([
      User.syncIndexes(),
      Roadmap.syncIndexes(),
      ChangeProposal.syncIndexes(),
      ChangelogEntry.syncIndexes(),
      Vote.syncIndexes(),
    ]);
  }, 60_000);

  afterAll(async () => {
    await mongoose.disconnect();
    if (replSet) {
      await replSet.stop();
    }
  }, 30_000);

  it("atomically merges an approved proposal into Roadmap, updates ChangeProposal, and records ChangelogEntry", async () => {
    const author = await User.create({
      username: "tx_author",
      password: "password123",
      role: "user",
    });
    const mod = await User.create({
      username: "tx_mod",
      password: "password123",
      role: "user",
    });

    const roadmap = await Roadmap.create({
      slug: "tx-frontend",
      title: "TX Frontend",
      domain: "Web",
      status: "published",
      createdBy: mod._id,
      version: 1,
      structureRevision: 1,
      steps: [
        {
          id: "step-html",
          title: "HTML",
          description: "Basics",
          revision: 1,
          resources: [],
        },
      ],
    });

    const proposal = await ChangeProposal.create({
      roadmapId: roadmap._id,
      authorId: author._id,
      title: "Add MDN HTML",
      reason: "Best official HTML documentation",
      status: "open",
      baseRoadmapVersion: 1,
      baseStructureRevision: 1,
      baseStepRevision: 1,
      operation: {
        type: "add_resource",
        stepId: "step-html",
        payload: {
          title: "MDN HTML",
          url: "https://developer.mozilla.org/en-US/docs/Web/HTML",
          resourceType: "docs",
          isFree: true,
        },
      },
    });

    const result = await mergeProposalInTransaction({
      proposalId: proposal._id.toString(),
      reviewerId: mod._id.toString(),
      reviewNote: "Looks great",
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.roadmapVersion).toBe(2);
    }

    const [updatedRoadmap, updatedProposal, changelog] = await Promise.all([
      Roadmap.findById(roadmap._id).lean(),
      ChangeProposal.findById(proposal._id).lean(),
      ChangelogEntry.find({ roadmapId: roadmap._id }).lean(),
    ]);

    expect(updatedRoadmap?.version).toBe(2);
    expect(updatedRoadmap?.steps[0].revision).toBe(1); // unchanged on resource add
    expect(updatedRoadmap?.steps[0].resources).toHaveLength(1);
    expect(updatedRoadmap?.steps[0].resources[0].title).toBe("MDN HTML");

    expect(updatedProposal?.status).toBe("approved");
    expect(updatedProposal?.reviewedBy?.toString()).toBe(mod._id.toString());
    expect(updatedProposal?.reviewNote).toBe("Looks great");

    expect(changelog).toHaveLength(1);
    expect(changelog[0].roadmapVersion).toBe(2);
    expect(changelog[0].proposalId?.toString()).toBe(proposal._id.toString());
  });

  it("aborts transaction cleanly on conflict without mutating Roadmap, ChangeProposal, or ChangelogEntry", async () => {
    const author = await User.create({
      username: "tx_author_2",
      password: "password123",
      role: "user",
    });
    const mod = await User.create({
      username: "tx_mod_2",
      password: "password123",
      role: "user",
    });

    const roadmap = await Roadmap.create({
      slug: "tx-conflict",
      title: "TX Conflict",
      domain: "Web",
      status: "published",
      createdBy: mod._id,
      version: 2,
      structureRevision: 1,
      steps: [
        {
          id: "step-css",
          title: "CSS Updated",
          description: "Already edited",
          revision: 2, // step was edited since proposal was created
          resources: [],
        },
      ],
    });

    const staleProposal = await ChangeProposal.create({
      roadmapId: roadmap._id,
      authorId: author._id,
      title: "Rename CSS",
      reason: "Make clearer",
      status: "open",
      baseRoadmapVersion: 1,
      baseStructureRevision: 1,
      baseStepRevision: 1, // stale!
      operation: {
        type: "update_step",
        stepId: "step-css",
        payload: { title: "CSS Foundations" },
      },
    });

    const result = await mergeProposalInTransaction({
      proposalId: staleProposal._id.toString(),
      reviewerId: mod._id.toString(),
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.conflict).toBe(true);
    }

    const [unchangedRoadmap, unchangedProposal, changelogCount] =
      await Promise.all([
        Roadmap.findById(roadmap._id).lean(),
        ChangeProposal.findById(staleProposal._id).lean(),
        ChangelogEntry.countDocuments({ roadmapId: roadmap._id }),
      ]);

    expect(unchangedRoadmap?.version).toBe(2);
    expect(unchangedRoadmap?.steps[0].title).toBe("CSS Updated");
    expect(unchangedProposal?.status).toBe("open");
    expect(changelogCount).toBe(0);
  });

  it("enforces unique Vote per user/target and keeps contentUpdatedAt unchanged when upvoting a roadmap", async () => {
    const voter = await User.create({
      username: "tx_voter",
      password: "password123",
      role: "user",
    });

    const originalDate = new Date("2025-06-01T00:00:00Z");
    const roadmap = await Roadmap.create({
      slug: "tx-vote-test",
      title: "TX Vote Test",
      domain: "Systems",
      status: "published",
      contentUpdatedAt: originalDate,
      upvoteCount: 0,
      steps: [],
    });

    await Vote.create({
      userId: voter._id,
      targetType: "roadmap",
      targetId: roadmap._id.toString(),
    });

    // Duplicate vote rejected by unique compound index
    await expect(
      Vote.create({
        userId: voter._id,
        targetType: "roadmap",
        targetId: roadmap._id.toString(),
      })
    ).rejects.toThrow(/duplicate key|E11000/i);

    // Updating upvoteCount with timestamps: false leaves contentUpdatedAt untouched
    await Roadmap.updateOne(
      { _id: roadmap._id },
      { $inc: { upvoteCount: 1 } },
      { timestamps: false }
    );

    const refreshed = await Roadmap.findById(roadmap._id).lean();
    expect(refreshed?.upvoteCount).toBe(1);
    expect(refreshed?.contentUpdatedAt?.getTime()).toBe(originalDate.getTime());
  });
});
