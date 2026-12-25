import mongoose, { Schema, models, model, type Model } from "mongoose";
import { RESOURCE_TYPES, type ResourceType } from "../lib/constants";

export const PROPOSAL_OPERATION_TYPES = [
  "add_step",
  "update_step",
  "archive_step",
  "reorder_steps",
  "add_resource",
  "update_resource",
  "archive_resource",
] as const;

export type ProposalOperationType = (typeof PROPOSAL_OPERATION_TYPES)[number];

export const PROPOSAL_STATUSES = [
  "open",
  "approved",
  "rejected",
  "withdrawn",
] as const;

export type ProposalStatus = (typeof PROPOSAL_STATUSES)[number];

export interface IProposalOperationPayload {
  title?: string;
  description?: string;
  url?: string;
  resourceType?: ResourceType;
  isFree?: boolean | null;
}

export interface IProposalOperation {
  type: ProposalOperationType;
  stepId?: string;
  afterStepId?: string;
  resourceId?: string;
  orderedStepIds?: string[];
  payload?: IProposalOperationPayload;
}

export interface IChangeProposal {
  roadmapId: mongoose.Types.ObjectId;
  authorId: mongoose.Types.ObjectId;
  title: string;
  reason: string;
  status: ProposalStatus;
  baseRoadmapVersion: number;
  baseStructureRevision: number;
  baseStepRevision?: number;
  baseResourceRevision?: number;
  operation: IProposalOperation;
  upvoteCount: number;
  reviewedBy?: mongoose.Types.ObjectId;
  reviewedAt?: Date;
  reviewNote?: string;
  createdAt: Date;
  updatedAt: Date;
}

const OperationPayloadSchema = new Schema<IProposalOperationPayload>(
  {
    title: { type: String, trim: true, maxlength: 200 },
    description: { type: String, trim: true, maxlength: 1000 },
    url: { type: String, trim: true, maxlength: 2048 },
    resourceType: { type: String, enum: RESOURCE_TYPES },
    isFree: { type: Boolean, default: undefined },
  },
  { _id: false }
);

const OperationSchema = new Schema<IProposalOperation>(
  {
    type: {
      type: String,
      enum: PROPOSAL_OPERATION_TYPES,
      required: true,
    },
    stepId: { type: String, trim: true },
    afterStepId: { type: String, trim: true },
    resourceId: { type: String, trim: true },
    orderedStepIds: { type: [String], default: undefined },
    payload: { type: OperationPayloadSchema, default: undefined },
  },
  { _id: false }
);

const ChangeProposalSchema = new Schema<IChangeProposal>(
  {
    roadmapId: {
      type: Schema.Types.ObjectId,
      ref: "Roadmap",
      required: true,
    },
    authorId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },
    reason: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },
    status: {
      type: String,
      enum: PROPOSAL_STATUSES,
      default: "open",
    },
    baseRoadmapVersion: {
      type: Number,
      required: true,
      default: 1,
    },
    baseStructureRevision: {
      type: Number,
      required: true,
      default: 1,
    },
    baseStepRevision: {
      type: Number,
    },
    baseResourceRevision: {
      type: Number,
    },
    operation: {
      type: OperationSchema,
      required: true,
    },
    upvoteCount: {
      type: Number,
      default: 0,
    },
    reviewedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },
    reviewedAt: {
      type: Date,
    },
    reviewNote: {
      type: String,
      trim: true,
      maxlength: 500,
    },
  },
  { timestamps: true }
);

ChangeProposalSchema.index({ roadmapId: 1, status: 1, createdAt: -1 });
ChangeProposalSchema.index({ authorId: 1, createdAt: -1 });

const ChangeProposal: Model<IChangeProposal> =
  (models.ChangeProposal as Model<IChangeProposal>) ||
  model<IChangeProposal>("ChangeProposal", ChangeProposalSchema);

export default ChangeProposal;
