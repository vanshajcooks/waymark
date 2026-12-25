import { describe, expect, it } from "vitest";
import {
  applyProposalToRoadmap,
  checkProposalConflict,
  type MergeableProposal,
  type MergeableRoadmap,
} from "../lib/proposal-merge";

function makeRoadmap(): MergeableRoadmap {
  return {
    version: 1,
    structureRevision: 1,
    contentUpdatedAt: new Date("2026-01-01T00:00:00Z"),
    steps: [
      {
        id: "step-1",
        title: "HTML Basics",
        description: "Learn tags",
        revision: 1,
        archivedAt: null,
        resources: [
          {
            id: "res-1",
            title: "MDN HTML",
            url: "https://developer.mozilla.org/en-US/docs/Web/HTML",
            type: "docs",
            isFree: true,
            revision: 1,
            upvoteCount: 0,
            openFlagCount: 0,
            archivedAt: null,
          },
        ],
      },
      {
        id: "step-2",
        title: "CSS Basics",
        description: "Learn styling",
        revision: 1,
        archivedAt: null,
        resources: [],
      },
    ],
  };
}

describe("proposal merge engine & conflict rules", () => {
  it("adds a resource without incrementing step.revision and blocks only on archived step or duplicate URL", () => {
    const roadmap = makeRoadmap();
    // Simulate step-1 fields changing (step.revision becomes 2)
    roadmap.steps[0].revision = 2;

    const addProposal: MergeableProposal = {
      title: "Add HTML Guide",
      baseRoadmapVersion: 1,
      baseStructureRevision: 1,
      baseStepRevision: 1, // intentionally older than step.revision=2
      operation: {
        type: "add_resource",
        stepId: "step-1",
        payload: {
          title: "Web.dev HTML",
          url: "https://web.dev/learn/html",
          resourceType: "course",
          isFree: true,
        },
      },
    };

    // Allowed because add_resource only blocks on archived step or duplicate URL
    const applied = applyProposalToRoadmap(roadmap, addProposal);
    expect(applied.ok).toBe(true);
    expect(roadmap.steps[0].resources).toHaveLength(2);
    expect(roadmap.steps[0].revision).toBe(2); // unchanged!
    expect(roadmap.version).toBe(2);

    // Duplicate URL (even with trailing slash / uppercase host) is blocked
    const dupProposal: MergeableProposal = {
      ...addProposal,
      operation: {
        type: "add_resource",
        stepId: "step-1",
        payload: {
          title: "Duplicate",
          url: "https://WEB.DEV/learn/html/",
          resourceType: "article",
        },
      },
    };
    const dupCheck = checkProposalConflict(roadmap, dupProposal);
    expect(dupCheck.ok).toBe(false);

    // Archived step blocks add_resource
    roadmap.steps[0].archivedAt = new Date();
    const archivedCheck = checkProposalConflict(roadmap, {
      ...addProposal,
      operation: {
        type: "add_resource",
        stepId: "step-1",
        payload: {
          title: "Another",
          url: "https://example.com/new",
          resourceType: "article",
        },
      },
    });
    expect(archivedCheck.ok).toBe(false);
  });

  it("updates and archives resources without changing step.revision, and blocks on resource.revision mismatch", () => {
    const roadmap = makeRoadmap();

    const updateRes: MergeableProposal = {
      title: "Update MDN",
      baseRoadmapVersion: 1,
      baseStructureRevision: 1,
      baseResourceRevision: 1,
      operation: {
        type: "update_resource",
        stepId: "step-1",
        resourceId: "res-1",
        payload: {
          title: "MDN HTML Docs",
          url: "https://developer.mozilla.org/en-US/docs/Web/HTML",
          resourceType: "docs",
          isFree: true,
        },
      },
    };

    expect(applyProposalToRoadmap(roadmap, updateRes).ok).toBe(true);
    expect(roadmap.steps[0].resources[0].revision).toBe(2);
    expect(roadmap.steps[0].revision).toBe(1); // step.revision unchanged!

    // Stale resource proposal (baseResourceRevision=1 vs current 2) is blocked
    const staleArchive: MergeableProposal = {
      title: "Archive old MDN",
      baseRoadmapVersion: 1,
      baseStructureRevision: 1,
      baseResourceRevision: 1,
      operation: {
        type: "archive_resource",
        stepId: "step-1",
        resourceId: "res-1",
      },
    };
    const staleResult = applyProposalToRoadmap(roadmap, staleArchive);
    expect(staleResult.ok).toBe(false);
    if (!staleResult.ok) expect(staleResult.conflict).toBe(true);

    // Refreshed proposal (baseResourceRevision=2) succeeds and archives (does not hard-delete)
    const freshArchive = { ...staleArchive, baseResourceRevision: 2 };
    expect(applyProposalToRoadmap(roadmap, freshArchive).ok).toBe(true);
    expect(roadmap.steps[0].resources).toHaveLength(1);
    expect(roadmap.steps[0].resources[0].id).toBe("res-1");
    expect(roadmap.steps[0].resources[0].archivedAt).toBeInstanceOf(Date);
    expect(roadmap.steps[0].revision).toBe(1); // still unchanged!
  });

  it("blocks update_step and archive_step only when step.revision changed", () => {
    const roadmap = makeRoadmap();

    // Editing a resource does NOT block a pending update_step proposal
    const resAdd: MergeableProposal = {
      title: "Add res",
      baseRoadmapVersion: 1,
      baseStructureRevision: 1,
      operation: {
        type: "add_resource",
        stepId: "step-1",
        payload: {
          title: "Extra",
          url: "https://example.com/extra",
          resourceType: "article",
        },
      },
    };
    expect(applyProposalToRoadmap(roadmap, resAdd).ok).toBe(true);

    const stepUpdate: MergeableProposal = {
      title: "Rename step",
      baseRoadmapVersion: 1,
      baseStructureRevision: 1,
      baseStepRevision: 1,
      operation: {
        type: "update_step",
        stepId: "step-1",
        payload: { title: "HTML Foundations", description: "Updated" },
      },
    };
    // Still merges cleanly because step.revision remained 1!
    expect(applyProposalToRoadmap(roadmap, stepUpdate).ok).toBe(true);
    expect(roadmap.steps[0].revision).toBe(2);

    // Now a second proposal with baseStepRevision=1 IS blocked
    const staleStepArchive: MergeableProposal = {
      title: "Archive step",
      baseRoadmapVersion: 1,
      baseStructureRevision: 1,
      baseStepRevision: 1,
      operation: { type: "archive_step", stepId: "step-1" },
    };
    const res = applyProposalToRoadmap(roadmap, staleStepArchive);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.conflict).toBe(true);
  });

  it("blocks add_step only when afterStepId is archived or duplicate title exists", () => {
    const roadmap = makeRoadmap();

    const addStep: MergeableProposal = {
      title: "Add JS step",
      baseRoadmapVersion: 1,
      baseStructureRevision: 1,
      operation: {
        type: "add_step",
        afterStepId: "step-1",
        payload: { title: "JavaScript Basics", description: "JS intro" },
      },
    };

    expect(applyProposalToRoadmap(roadmap, addStep).ok).toBe(true);
    expect(roadmap.steps.map((s) => s.title)).toEqual([
      "HTML Basics",
      "JavaScript Basics",
      "CSS Basics",
    ]);

    // Duplicate title (case-insensitive) is blocked
    const dupTitle = checkProposalConflict(roadmap, {
      ...addStep,
      operation: {
        type: "add_step",
        payload: { title: "javascript basics" },
      },
    });
    expect(dupTitle.ok).toBe(false);

    // Archived afterStepId is blocked
    roadmap.steps[0].archivedAt = new Date();
    const archivedAfter = checkProposalConflict(roadmap, {
      ...addStep,
      operation: {
        type: "add_step",
        afterStepId: "step-1",
        payload: { title: "TypeScript" },
      },
    });
    expect(archivedAfter.ok).toBe(false);
  });

  it("blocks reorder_steps when structureRevision changed and preserves archived steps", () => {
    const roadmap = makeRoadmap();
    roadmap.steps.push({
      id: "step-archived",
      title: "Old Step",
      revision: 2,
      archivedAt: new Date(),
      resources: [],
    });

    const reorder: MergeableProposal = {
      title: "Swap CSS and HTML",
      baseRoadmapVersion: 1,
      baseStructureRevision: 1,
      operation: {
        type: "reorder_steps",
        orderedStepIds: ["step-2", "step-1"],
      },
    };

    expect(applyProposalToRoadmap(roadmap, reorder).ok).toBe(true);
    expect(roadmap.steps.map((s) => s.id)).toEqual([
      "step-2",
      "step-1",
      "step-archived",
    ]);
    expect(roadmap.structureRevision).toBe(2);

    // Stale reorder with baseStructureRevision=1 is now blocked
    const staleReorder = applyProposalToRoadmap(roadmap, reorder);
    expect(staleReorder.ok).toBe(false);
    if (!staleReorder.ok) expect(staleReorder.conflict).toBe(true);
  });
});
