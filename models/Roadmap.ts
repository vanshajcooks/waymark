import crypto from "crypto";
import mongoose, { Schema, models, model, type Model } from "mongoose";
import { RESOURCE_TYPES, type ResourceType } from "../lib/constants";

export { RESOURCE_TYPES, type ResourceType };

export interface IResource {
  _id?: mongoose.Types.ObjectId;
  id: string;
  title: string;
  url: string;
  type: ResourceType;
  isFree?: boolean;
  revision: number;
  upvoteCount: number;
  openFlagCount: number;
  archivedAt?: Date | null;
}

export interface IRoadmapStep {
  _id?: mongoose.Types.ObjectId;
  id: string;
  title: string;
  description?: string;
  revision: number;
  archivedAt?: Date | null;
  resources: IResource[];
}

export interface IRoadmap {
  slug: string;
  title: string;
  description?: string;
  domain: string;
  tags: string[];
  status: "draft" | "published" | "archived";
  createdBy?: mongoose.Types.ObjectId;
  moderators: mongoose.Types.ObjectId[];
  version: number;
  structureRevision: number;
  upvoteCount: number;
  contentUpdatedAt: Date;
  steps: IRoadmapStep[];
}

const ResourceSchema = new Schema<IResource>(
  {
    id: {
      type: String,
      required: true,
      default: () => crypto.randomUUID(),
    },
    title: {
      type: String,
      required: true,
    },
    url: {
      type: String,
      required: true,
    },
    type: {
      type: String,
      enum: RESOURCE_TYPES,
      required: true,
    },
    // Intentionally optional (unknown by default)
    isFree: {
      type: Boolean,
      default: undefined,
    },
    revision: {
      type: Number,
      default: 1,
    },
    upvoteCount: {
      type: Number,
      default: 0,
    },
    openFlagCount: {
      type: Number,
      default: 0,
    },
    archivedAt: {
      type: Date,
      default: null,
    },
  },
  { _id: true }
);

const RoadmapStepSchema = new Schema<IRoadmapStep>(
  {
    id: {
      type: String,
      required: true,
      default: () => crypto.randomUUID(),
    },
    title: {
      type: String,
      required: true,
    },
    description: {
      type: String,
    },
    revision: {
      type: Number,
      default: 1,
    },
    archivedAt: {
      type: Date,
      default: null,
    },
    resources: {
      type: [ResourceSchema],
      default: [],
    },
  },
  { _id: true }
);

const RoadmapSchema = new Schema<IRoadmap>(
  {
    slug: {
      type: String,
      required: true,
      unique: true,
    },
    title: {
      type: String,
      required: true,
    },
    description: {
      type: String,
      default: "",
    },
    domain: {
      type: String,
      required: true,
    },
    tags: {
      type: [String],
      default: [],
    },
    status: {
      type: String,
      enum: ["draft", "published", "archived"],
      default: "draft",
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },
    moderators: {
      type: [Schema.Types.ObjectId],
      ref: "User",
      default: [],
    },
    version: {
      type: Number,
      default: 1,
    },
    structureRevision: {
      type: Number,
      default: 1,
    },
    upvoteCount: {
      type: Number,
      default: 0,
    },
    contentUpdatedAt: {
      type: Date,
      default: Date.now,
    },
    steps: {
      type: [RoadmapStepSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

RoadmapSchema.index({ status: 1, contentUpdatedAt: -1 });
RoadmapSchema.index({ status: 1, upvoteCount: -1 });
RoadmapSchema.index({
  title: "text",
  description: "text",
  domain: "text",
  tags: "text",
});

const Roadmap: Model<IRoadmap> =
  (models.Roadmap as Model<IRoadmap>) ||
  model<IRoadmap>("Roadmap", RoadmapSchema);

export default Roadmap;
