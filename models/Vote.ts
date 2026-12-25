import mongoose, { Schema, models, model, type Model } from "mongoose";

export const VOTE_TARGET_TYPES = [
  "roadmap",
  "proposal",
  "resource",
  "comment",
] as const;

export type VoteTargetType = (typeof VOTE_TARGET_TYPES)[number];

export interface IVote {
  userId: mongoose.Types.ObjectId;
  targetType: VoteTargetType;
  targetId: string;
  createdAt: Date;
}

const VoteSchema = new Schema<IVote>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    targetType: {
      type: String,
      enum: VOTE_TARGET_TYPES,
      required: true,
    },
    targetId: {
      type: String,
      required: true,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

// Guarantees at most one upvote per user per target
VoteSchema.index(
  { userId: 1, targetType: 1, targetId: 1 },
  { unique: true }
);

const Vote: Model<IVote> =
  (models.Vote as Model<IVote>) || model<IVote>("Vote", VoteSchema);

export default Vote;
