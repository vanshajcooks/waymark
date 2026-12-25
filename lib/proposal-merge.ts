import crypto from "crypto";
import type { ResourceType } from "./constants";
import { isSafeHttpUrl } from "./validation";

export interface MergeableResource {
  _id?: { toString(): string };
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

export interface MergeableStep {
  _id?: { toString(): string };
  id: string;
  title: string;
  description?: string;
  revision: number;
  archivedAt?: Date | null;
  resources: MergeableResource[];
}

export interface MergeableRoadmap {
  version: number;
  structureRevision: number;
  contentUpdatedAt: Date;
  steps: MergeableStep[];
}

export interface MergeableProposal {
  title: string;
  baseRoadmapVersion: number;
  baseStructureRevision: number;
  baseStepRevision?: number;
  baseResourceRevision?: number;
  operation: {
    type:
      | "add_step"
      | "update_step"
      | "archive_step"
      | "reorder_steps"
      | "add_resource"
      | "update_resource"
      | "archive_resource";
    stepId?: string;
    afterStepId?: string;
    resourceId?: string;
    orderedStepIds?: string[];
    payload?: {
      title?: string;
      description?: string;
      url?: string;
      resourceType?: ResourceType;
      isFree?: boolean | null;
    };
  };
}

export type MergeCheckResult =
  | { ok: true }
  | { ok: false; conflict: boolean; reason: string };

export type MergeApplyResult =
  | { ok: true; summary: string }
  | { ok: false; conflict: boolean; reason: string };

function stepStableId(step: MergeableStep): string {
  return step.id || step._id?.toString() || "";
}

function resourceStableId(res: MergeableResource): string {
  return res.id || res._id?.toString() || "";
}

function findStep(
  roadmap: MergeableRoadmap,
  stepId: string | undefined
): MergeableStep | undefined {
  if (!stepId) return undefined;
  return roadmap.steps.find(
    (s) => s.id === stepId || s._id?.toString() === stepId
  );
}

function findResource(
  step: MergeableStep,
  resourceId: string | undefined
): MergeableResource | undefined {
  if (!resourceId) return undefined;
  return step.resources.find(
    (r) => r.id === resourceId || r._id?.toString() === resourceId
  );
}

function normalizeText(value: string): string {
  return value.trim().toLowerCase();
}

function normalizeUrl(raw: string): string {
  const trimmed = raw.trim();
  try {
    const parsed = new URL(trimmed);
    // Normalize protocol, host, and trailing slash on root/path
    const pathname =
      parsed.pathname.length > 1 && parsed.pathname.endsWith("/")
        ? parsed.pathname.slice(0, -1)
        : parsed.pathname;
    return `${parsed.protocol}//${parsed.host.toLowerCase()}${pathname}${parsed.search}`;
  } catch {
    return trimmed.toLowerCase();
  }
}

/**
 * Checks whether a proposal can cleanly merge into the current roadmap state
 * without mutating `roadmap`.
 */
export function checkProposalConflict(
  roadmap: MergeableRoadmap,
  proposal: MergeableProposal
): MergeCheckResult {
  const op = proposal.operation;

  switch (op.type) {
    case "add_step": {
      const title = op.payload?.title?.trim();
      if (!title) {
        return { ok: false, conflict: false, reason: "Step title is required." };
      }

      if (op.afterStepId) {
        const afterStep = findStep(roadmap, op.afterStepId);
        if (!afterStep || afterStep.archivedAt) {
          return {
            ok: false,
            conflict: true,
            reason:
              "The target position step was archived or removed. Please update the proposal.",
          };
        }
      }

      const duplicateTitle = roadmap.steps.some(
        (s) => !s.archivedAt && normalizeText(s.title) === normalizeText(title)
      );
      if (duplicateTitle) {
        return {
          ok: false,
          conflict: true,
          reason: `An active step titled "${title}" already exists in this roadmap.`,
        };
      }

      return { ok: true };
    }

    case "update_step": {
      const step = findStep(roadmap, op.stepId);
      if (!step || step.archivedAt) {
        return {
          ok: false,
          conflict: true,
          reason:
            "Target step no longer exists or was archived. Please update the proposal.",
        };
      }

      const currentRev = step.revision ?? 1;
      if (
        proposal.baseStepRevision !== undefined &&
        currentRev !== proposal.baseStepRevision
      ) {
        return {
          ok: false,
          conflict: true,
          reason:
            "Target step changed since this proposal was created. Please refresh and update the proposal before merging.",
        };
      }

      if (!op.payload?.title?.trim()) {
        return { ok: false, conflict: false, reason: "Step title is required." };
      }

      return { ok: true };
    }

    case "archive_step": {
      const step = findStep(roadmap, op.stepId);
      if (!step || step.archivedAt) {
        return {
          ok: false,
          conflict: true,
          reason: "Target step is already archived or missing.",
        };
      }

      const currentRev = step.revision ?? 1;
      if (
        proposal.baseStepRevision !== undefined &&
        currentRev !== proposal.baseStepRevision
      ) {
        return {
          ok: false,
          conflict: true,
          reason:
            "Target step changed since this proposal was created. Please refresh and update the proposal before merging.",
        };
      }

      return { ok: true };
    }

    case "reorder_steps": {
      const currentStructure = roadmap.structureRevision ?? 1;
      if (currentStructure !== proposal.baseStructureRevision) {
        return {
          ok: false,
          conflict: true,
          reason:
            "Step order or structure changed since this proposal was created. Please refresh and update the proposal before merging.",
        };
      }

      const activeIds = roadmap.steps
        .filter((s) => !s.archivedAt)
        .map(stepStableId);
      const proposedIds = op.orderedStepIds ?? [];

      if (
        activeIds.length !== proposedIds.length ||
        new Set(proposedIds).size !== activeIds.length ||
        !activeIds.every((id) => proposedIds.includes(id))
      ) {
        return {
          ok: false,
          conflict: true,
          reason:
            "Proposed step order does not match the current active steps.",
        };
      }

      return { ok: true };
    }

    case "add_resource": {
      const step = findStep(roadmap, op.stepId);
      if (!step || step.archivedAt) {
        return {
          ok: false,
          conflict: true,
          reason:
            "Target step was archived or removed. Please update the proposal.",
        };
      }

      const title = op.payload?.title?.trim();
      const url = op.payload?.url?.trim();
      if (!title || !url || !isSafeHttpUrl(url)) {
        return {
          ok: false,
          conflict: false,
          reason: "Resource requires a valid title and http:// or https:// URL.",
        };
      }

      const normalized = normalizeUrl(url);
      const duplicateUrl = step.resources.some(
        (r) => !r.archivedAt && normalizeUrl(r.url) === normalized
      );
      if (duplicateUrl) {
        return {
          ok: false,
          conflict: true,
          reason: "A resource with this URL already exists in the target step.",
        };
      }

      return { ok: true };
    }

    case "update_resource": {
      const step = findStep(roadmap, op.stepId);
      if (!step || step.archivedAt) {
        return {
          ok: false,
          conflict: true,
          reason: "Parent step was archived or removed.",
        };
      }

      const resource = findResource(step, op.resourceId);
      if (!resource || resource.archivedAt) {
        return {
          ok: false,
          conflict: true,
          reason: "Target resource was archived or removed.",
        };
      }

      const currentRev = resource.revision ?? 1;
      if (
        proposal.baseResourceRevision !== undefined &&
        currentRev !== proposal.baseResourceRevision
      ) {
        return {
          ok: false,
          conflict: true,
          reason:
            "Target resource changed since this proposal was created. Please refresh and update the proposal before merging.",
        };
      }

      const title = op.payload?.title?.trim();
      const url = op.payload?.url?.trim();
      if (!title || !url || !isSafeHttpUrl(url)) {
        return {
          ok: false,
          conflict: false,
          reason: "Resource requires a valid title and http:// or https:// URL.",
        };
      }

      return { ok: true };
    }

    case "archive_resource": {
      const step = findStep(roadmap, op.stepId);
      if (!step || step.archivedAt) {
        return {
          ok: false,
          conflict: true,
          reason: "Parent step was archived or removed.",
        };
      }

      const resource = findResource(step, op.resourceId);
      if (!resource || resource.archivedAt) {
        return {
          ok: false,
          conflict: true,
          reason: "Target resource is already archived or missing.",
        };
      }

      const currentRev = resource.revision ?? 1;
      if (
        proposal.baseResourceRevision !== undefined &&
        currentRev !== proposal.baseResourceRevision
      ) {
        return {
          ok: false,
          conflict: true,
          reason:
            "Target resource changed since this proposal was created. Please refresh and update the proposal before merging.",
        };
      }

      return { ok: true };
    }
  }
}

/**
 * Validates conflicts and applies the proposal operation directly onto `roadmap`
 * (in-place mutation ready for `roadmap.save({ session })` inside a transaction).
 */
export function applyProposalToRoadmap(
  roadmap: MergeableRoadmap,
  proposal: MergeableProposal,
  now: Date = new Date()
): MergeApplyResult {
  const check = checkProposalConflict(roadmap, proposal);
  if (!check.ok) {
    return check;
  }

  const op = proposal.operation;

  switch (op.type) {
    case "add_step": {
      const title = op.payload!.title!.trim();
      const description = op.payload?.description?.trim() ?? "";
      const newStep: MergeableStep = {
        id: crypto.randomUUID(),
        title,
        description,
        revision: 1,
        archivedAt: null,
        resources: [],
      };

      if (op.afterStepId) {
        const afterIdx = roadmap.steps.findIndex(
          (s) => s.id === op.afterStepId || s._id?.toString() === op.afterStepId
        );
        roadmap.steps.splice(afterIdx + 1, 0, newStep);
      } else {
        roadmap.steps.push(newStep);
      }

      roadmap.structureRevision = (roadmap.structureRevision ?? 1) + 1;
      roadmap.version = (roadmap.version ?? 1) + 1;
      roadmap.contentUpdatedAt = now;
      return { ok: true, summary: `Added step "${title}"` };
    }

    case "update_step": {
      const step = findStep(roadmap, op.stepId)!;
      const newTitle = op.payload!.title!.trim();
      step.title = newTitle;
      if (op.payload?.description !== undefined) {
        step.description = op.payload.description.trim();
      }
      step.revision = (step.revision ?? 1) + 1;
      roadmap.version = (roadmap.version ?? 1) + 1;
      roadmap.contentUpdatedAt = now;
      return { ok: true, summary: `Updated step "${newTitle}"` };
    }

    case "archive_step": {
      const step = findStep(roadmap, op.stepId)!;
      step.archivedAt = now;
      step.revision = (step.revision ?? 1) + 1;
      roadmap.structureRevision = (roadmap.structureRevision ?? 1) + 1;
      roadmap.version = (roadmap.version ?? 1) + 1;
      roadmap.contentUpdatedAt = now;
      return { ok: true, summary: `Archived step "${step.title}"` };
    }

    case "reorder_steps": {
      const activeById = new Map<string, MergeableStep>();
      const archivedSteps: MergeableStep[] = [];

      for (const s of roadmap.steps) {
        if (s.archivedAt) {
          archivedSteps.push(s);
        } else {
          activeById.set(stepStableId(s), s);
        }
      }

      const reorderedActive = op.orderedStepIds!.map(
        (id) => activeById.get(id)!
      );
      roadmap.steps = [...reorderedActive, ...archivedSteps];
      roadmap.structureRevision = (roadmap.structureRevision ?? 1) + 1;
      roadmap.version = (roadmap.version ?? 1) + 1;
      roadmap.contentUpdatedAt = now;
      return { ok: true, summary: "Reordered roadmap steps" };
    }

    case "add_resource": {
      const step = findStep(roadmap, op.stepId)!;
      const title = op.payload!.title!.trim();
      const url = op.payload!.url!.trim();
      const resourceType = op.payload?.resourceType ?? "article";
      const isFree =
        typeof op.payload?.isFree === "boolean"
          ? op.payload.isFree
          : undefined;

      step.resources.push({
        id: crypto.randomUUID(),
        title,
        url,
        type: resourceType,
        isFree,
        revision: 1,
        upvoteCount: 0,
        openFlagCount: 0,
        archivedAt: null,
      });

      // step.revision intentionally NOT incremented when resources change
      roadmap.version = (roadmap.version ?? 1) + 1;
      roadmap.contentUpdatedAt = now;
      return {
        ok: true,
        summary: `Added resource "${title}" to "${step.title}"`,
      };
    }

    case "update_resource": {
      const step = findStep(roadmap, op.stepId)!;
      const resource = findResource(step, op.resourceId)!;
      const title = op.payload!.title!.trim();
      const url = op.payload!.url!.trim();

      resource.title = title;
      resource.url = url;
      if (op.payload?.resourceType) {
        resource.type = op.payload.resourceType;
      }
      if (op.payload?.isFree === null) {
        resource.isFree = undefined;
      } else if (typeof op.payload?.isFree === "boolean") {
        resource.isFree = op.payload.isFree;
      }
      resource.revision = (resource.revision ?? 1) + 1;

      // step.revision intentionally NOT incremented when resources change
      roadmap.version = (roadmap.version ?? 1) + 1;
      roadmap.contentUpdatedAt = now;
      return {
        ok: true,
        summary: `Updated resource "${title}" in "${step.title}"`,
      };
    }

    case "archive_resource": {
      const step = findStep(roadmap, op.stepId)!;
      const resource = findResource(step, op.resourceId)!;
      resource.archivedAt = now;
      resource.revision = (resource.revision ?? 1) + 1;

      // step.revision intentionally NOT incremented when resources change
      roadmap.version = (roadmap.version ?? 1) + 1;
      roadmap.contentUpdatedAt = now;
      return {
        ok: true,
        summary: `Archived resource "${resource.title}" from "${step.title}"`,
      };
    }
  }
}

export function getBaseRevisionsForOperation(
  roadmap: MergeableRoadmap,
  operation: MergeableProposal["operation"]
): {
  baseRoadmapVersion: number;
  baseStructureRevision: number;
  baseStepRevision?: number;
  baseResourceRevision?: number;
} {
  const baseRoadmapVersion = roadmap.version ?? 1;
  const baseStructureRevision = roadmap.structureRevision ?? 1;

  const step = findStep(roadmap, operation.stepId);
  const baseStepRevision = step ? (step.revision ?? 1) : undefined;

  const resource =
    step && operation.resourceId
      ? findResource(step, operation.resourceId)
      : undefined;
  const baseResourceRevision = resource ? (resource.revision ?? 1) : undefined;

  return {
    baseRoadmapVersion,
    baseStructureRevision,
    baseStepRevision,
    baseResourceRevision,
  };
}

export { resourceStableId, stepStableId };
