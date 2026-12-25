import mongoose, { Schema, models, model, type Model } from "mongoose";

export const FLAG_REASONS = [
  "broken_link",
  "outdated",
  "duplicate",
  "other",
] as const;
export type FlagReason = (typeof FLAG_REASONS)[number];

export const FLAG_STATUSES = ["open", "resolved", "dismissed"] as const;
export type FlagStatus = (typeof FLAG_STATUSES)[number];

export interface IResourceFlag {
  roadmapId: mongoose.Types.ObjectId;
  stepId: string;
  resourceId: string;
  reporterId: mongoose.Types.ObjectId;
  reason: FlagReason;
  note?: string;
  status: FlagStatus;
  resolvedBy?: mongoose.Types.ObjectId | null;
  resolvedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const ResourceFlagSchema = new Schema<IResourceFlag>(
  {
    roadmapId: {
      type: Schema.Types.ObjectId,
      ref: "Roadmap",
      required: true,
    },
    stepId: {
      type: String,
      required: true,
      trim: true,
    },
    resourceId: {
      type: String,
      required: true,
      trim: true,
    },
    reporterId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    reason: {
      type: String,
      enum: FLAG_REASONS,
      required: true,
    },
    note: {
      type: String,
      trim: true,
      maxlength: 500,
    },
    status: {
      type: String,
      enum: FLAG_STATUSES,
      default: "open",
    },
    resolvedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

// Prevent duplicate open flags from the same user on the same resource
ResourceFlagSchema.index(
  { reporterId: 1, roadmapId: 1, resourceId: 1 },
  {
    unique: true,
    partialFilterExpression: { status: "open" },
  }
);
ResourceFlagSchema.index({ roadmapId: 1, status: 1, createdAt: -1 });

const ResourceFlag: Model<IResourceFlag> =
  (models.ResourceFlag as Model<IResourceFlag>) ||
  model<IResourceFlag>("ResourceFlag", ResourceFlagSchema);

export default ResourceFlag;
