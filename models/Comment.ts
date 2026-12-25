import mongoose, { Schema, models, model, type Model } from "mongoose";

export const COMMENT_TARGET_TYPES = ["roadmap", "step", "proposal"] as const;
export type CommentTargetType = (typeof COMMENT_TARGET_TYPES)[number];

export interface IComment {
  roadmapId: mongoose.Types.ObjectId;
  targetType: CommentTargetType;
  targetId: string;
  parentId?: mongoose.Types.ObjectId | null;
  authorId: mongoose.Types.ObjectId;
  body: string;
  upvoteCount: number;
  isPinned: boolean;
  deletedAt?: Date | null;
  deletedBy?: mongoose.Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const CommentSchema = new Schema<IComment>(
  {
    roadmapId: {
      type: Schema.Types.ObjectId,
      ref: "Roadmap",
      required: true,
    },
    targetType: {
      type: String,
      enum: COMMENT_TARGET_TYPES,
      required: true,
    },
    targetId: {
      type: String,
      required: true,
      trim: true,
    },
    parentId: {
      type: Schema.Types.ObjectId,
      ref: "Comment",
      default: null,
    },
    authorId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    body: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2000,
    },
    upvoteCount: {
      type: Number,
      default: 0,
    },
    isPinned: {
      type: Boolean,
      default: false,
    },
    deletedAt: {
      type: Date,
      default: null,
    },
    deletedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true }
);

CommentSchema.index({
  roadmapId: 1,
  targetType: 1,
  targetId: 1,
  isPinned: -1,
  createdAt: -1,
});
CommentSchema.index({
  roadmapId: 1,
  targetType: 1,
  targetId: 1,
  isPinned: -1,
  upvoteCount: -1,
});
CommentSchema.index({ parentId: 1, createdAt: 1 });

const Comment: Model<IComment> =
  (models.Comment as Model<IComment>) ||
  model<IComment>("Comment", CommentSchema);

export default Comment;
