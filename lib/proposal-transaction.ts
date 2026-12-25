import mongoose from "mongoose";
import Roadmap from "../models/Roadmap";
import ChangeProposal from "../models/ChangeProposal";
import ChangelogEntry from "../models/ChangelogEntry";
import { applyProposalToRoadmap } from "./proposal-merge";

export type TransactionalMergeResult =
  | {
      ok: true;
      roadmapSlug: string;
      roadmapVersion: number;
      summary: string;
    }
  | {
      ok: false;
      conflict: boolean;
      error: string;
    };

/**
 * Approves and merges a ChangeProposal into its Roadmap inside a MongoDB
 * transaction, atomically updating the Roadmap, marking the ChangeProposal
 * as `approved`, and creating a `ChangelogEntry`.
 *
 * Requires MongoDB to run as a replica set (MongoDB Atlas or local single-node
 * replica set).
 */
export async function mergeProposalInTransaction(params: {
  proposalId: string;
  reviewerId: string;
  reviewNote?: string;
}): Promise<TransactionalMergeResult> {
  const session = await mongoose.startSession();

  try {
    let outcome: TransactionalMergeResult = {
      ok: false,
      conflict: false,
      error: "Transaction did not complete",
    };

    await session.withTransaction(async () => {
      const proposal = await ChangeProposal.findById(params.proposalId).session(
        session
      );

      if (!proposal) {
        outcome = { ok: false, conflict: false, error: "Proposal not found" };
        await session.abortTransaction();
        return;
      }

      if (proposal.status !== "open") {
        outcome = {
          ok: false,
          conflict: true,
          error: `Proposal is already ${proposal.status}.`,
        };
        await session.abortTransaction();
        return;
      }

      const roadmap = await Roadmap.findById(proposal.roadmapId).session(
        session
      );

      if (!roadmap) {
        outcome = { ok: false, conflict: false, error: "Roadmap not found" };
        await session.abortTransaction();
        return;
      }

      const now = new Date();
      const applyResult = applyProposalToRoadmap(roadmap, proposal, now);

      if (!applyResult.ok) {
        outcome = {
          ok: false,
          conflict: applyResult.conflict,
          error: applyResult.reason,
        };
        await session.abortTransaction();
        return;
      }

      roadmap.markModified("steps");
      await roadmap.save({ session });

      proposal.status = "approved";
      proposal.reviewedBy = new mongoose.Types.ObjectId(params.reviewerId);
      proposal.reviewedAt = now;
      proposal.reviewNote = params.reviewNote?.trim() || undefined;
      await proposal.save({ session });

      await ChangelogEntry.create(
        [
          {
            roadmapId: roadmap._id,
            proposalId: proposal._id,
            roadmapVersion: roadmap.version,
            authorId: proposal.authorId,
            approvedBy: new mongoose.Types.ObjectId(params.reviewerId),
            summary: applyResult.summary,
            operationType: proposal.operation.type,
          },
        ],
        { session }
      );

      outcome = {
        ok: true,
        roadmapSlug: roadmap.slug,
        roadmapVersion: roadmap.version,
        summary: applyResult.summary,
      };
    });

    return outcome;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (
      message.includes("Transaction numbers are only allowed") ||
      message.includes("replica set")
    ) {
      return {
        ok: false,
        conflict: false,
        error:
          "MongoDB transactions require a replica set. Enable a replica set on your MongoDB instance.",
      };
    }
    throw err;
  } finally {
    await session.endSession();
  }
}
