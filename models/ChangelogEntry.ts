import mongoose, { Schema, models, model, type Model } from "mongoose";

export interface IChangelogEntry {
  roadmapId: mongoose.Types.ObjectId;
  proposalId?: mongoose.Types.ObjectId;
  roadmapVersion: number;
  authorId: mongoose.Types.ObjectId;
  approvedBy: mongoose.Types.ObjectId;
  summary: string;
  operationType: string;
  createdAt: Date;
}

const ChangelogEntrySchema = new Schema<IChangelogEntry>(
  {
    roadmapId: {
      type: Schema.Types.ObjectId,
      ref: "Roadmap",
      required: true,
    },
    proposalId: {
      type: Schema.Types.ObjectId,
      ref: "ChangeProposal",
    },
    roadmapVersion: {
      type: Number,
      required: true,
    },
    authorId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    approvedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    summary: {
      type: String,
      required: true,
      trim: true,
      maxlength: 300,
    },
    operationType: {
      type: String,
      required: true,
      trim: true,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

ChangelogEntrySchema.index({ roadmapId: 1, roadmapVersion: -1, createdAt: -1 });

const ChangelogEntry: Model<IChangelogEntry> =
  (models.ChangelogEntry as Model<IChangelogEntry>) ||
  model<IChangelogEntry>("ChangelogEntry", ChangelogEntrySchema);

export default ChangelogEntry;
