import { beforeEach, describe, expect, it, vi } from "vitest";

const mockGetAuthenticatedDbUser = vi.fn();
const mockDbConnect = vi.fn();
const mockRoadmapFindById = vi.fn();
const mockRoadmapFindOne = vi.fn();
const mockRoadmapCreate = vi.fn();
const mockUserFindOne = vi.fn();

vi.mock("../lib/auth-guards", () => ({
  getAuthenticatedDbUser: () => mockGetAuthenticatedDbUser(),
  requireAuthenticatedUser: async () => {
    const user = await mockGetAuthenticatedDbUser();
    if (!user) throw new Error("Unauthorized");
    return user;
  },
}));

vi.mock("../lib/db", () => ({
  default: () => mockDbConnect(),
}));

vi.mock("../models/Roadmap", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../models/Roadmap")>();
  return {
    ...actual,
    default: {
      findById: (...args: unknown[]) => mockRoadmapFindById(...args),
      findOne: (...args: unknown[]) => mockRoadmapFindOne(...args),
      create: (...args: unknown[]) => mockRoadmapCreate(...args),
    },
  };
});

vi.mock("../models/User", () => ({
  default: {
    findOne: (...args: unknown[]) => mockUserFindOne(...args),
  },
}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

import {
  addRoadmapModerator,
  addRoadmapResource,
  archiveRoadmapResource,
  archiveRoadmapStep,
  createDraftRoadmap,
  removeRoadmapModerator,
  setRoadmapStatus,
  updateRoadmapResource,
} from "../actions/roadmaps";

function makeFormData(entries: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(entries)) {
    fd.set(k, v);
  }
  return fd;
}

function makeRoadmapDoc() {
  const save = vi.fn().mockResolvedValue(undefined);
  return {
    _id: { toString: () => "507f1f77bcf86cd799439011" },
    slug: "frontend",
    title: "Frontend",
    domain: "Web",
    description: "",
    tags: [],
    status: "draft" as "draft" | "published" | "archived",
    createdBy: { toString: () => "507f1f77bcf86cd799439001" },
    moderators: [{ toString: () => "507f1f77bcf86cd799439002" }],
    version: 1,
    structureRevision: 1,
    contentUpdatedAt: new Date(0),
    steps: [
      {
        id: "step-1",
        title: "HTML",
        description: "Basics",
        revision: 1,
        archivedAt: null as Date | null,
        resources: [
          {
            id: "res-1",
            title: "MDN",
            url: "https://developer.mozilla.org",
            type: "docs" as const,
            isFree: undefined as boolean | undefined,
            revision: 1,
            upvoteCount: 0,
            openFlagCount: 0,
            archivedAt: null as Date | null,
          },
        ],
      },
    ],
    save,
  };
}

describe("roadmap creation and moderator actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockDbConnect.mockResolvedValue(undefined);
  });

  it("blocks signed-out users from creating roadmaps", async () => {
    mockGetAuthenticatedDbUser.mockResolvedValue(null);

    await expect(
      createDraftRoadmap(
        makeFormData({
          title: "Rust",
          slug: "rust-lang",
          domain: "Systems",
        })
      )
    ).rejects.toThrow("Unauthorized");
  });

  it("creates a draft roadmap owned by the signed-in user", async () => {
    mockGetAuthenticatedDbUser.mockResolvedValue({
      id: "507f1f77bcf86cd799439099",
      username: "alice",
      role: "user",
      sessionVersion: 1,
    });
    mockRoadmapFindOne.mockReturnValue({
      select: () => ({ lean: async () => null }),
    });
    mockRoadmapCreate.mockResolvedValue({
      _id: { toString: () => "507f1f77bcf86cd799439088" },
      slug: "rust-lang",
    });

    const result = await createDraftRoadmap(
      makeFormData({
        title: "Rust Roadmap",
        slug: "rust-lang",
        domain: "Systems",
        tags: "rust, systems, Rust",
      })
    );

    expect(result).toEqual({
      ok: true,
      slug: "rust-lang",
      id: "507f1f77bcf86cd799439088",
    });
    expect(mockRoadmapCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "draft",
        tags: ["rust", "systems"],
      })
    );
  });

  it("blocks regular users from moderating someone else's roadmap", async () => {
    mockGetAuthenticatedDbUser.mockResolvedValue({
      id: "507f1f77bcf86cd799439099",
      username: "outsider",
      role: "user",
      sessionVersion: 1,
    });
    mockRoadmapFindById.mockResolvedValue(makeRoadmapDoc());

    await expect(
      setRoadmapStatus(
        makeFormData({
          roadmapId: "507f1f77bcf86cd799439011",
          status: "published",
        })
      )
    ).rejects.toThrow("Forbidden");
  });

  it("allows moderators to archive steps/resources without hard-deleting, and keeps step.revision unchanged on resource edits", async () => {
    mockGetAuthenticatedDbUser.mockResolvedValue({
      id: "507f1f77bcf86cd799439002", // explicit moderator
      username: "mod_user",
      role: "user",
      sessionVersion: 1,
    });
    const doc = makeRoadmapDoc();
    mockRoadmapFindById.mockResolvedValue(doc);

    // Add a resource -> step.revision stays 1
    await addRoadmapResource(
      makeFormData({
        roadmapId: "507f1f77bcf86cd799439011",
        stepId: "step-1",
        title: "HTML Guide",
        url: "https://example.com/html",
        type: "article",
        isFree: "",
      })
    );
    expect(doc.steps[0].resources).toHaveLength(2);
    expect(doc.steps[0].resources[1].isFree).toBeUndefined();
    expect(doc.steps[0].revision).toBe(1);

    // Update a resource -> resource.revision increments, step.revision stays 1
    await updateRoadmapResource(
      makeFormData({
        roadmapId: "507f1f77bcf86cd799439011",
        stepId: "step-1",
        resourceId: "res-1",
        title: "MDN Updated",
        url: "https://developer.mozilla.org/en-US/",
        type: "docs",
        isFree: "true",
      })
    );
    expect(doc.steps[0].resources[0].revision).toBe(2);
    expect(doc.steps[0].resources[0].isFree).toBe(true);
    expect(doc.steps[0].revision).toBe(1);

    // Archive resource -> sets archivedAt, keeps it in array, step.revision stays 1
    await archiveRoadmapResource(
      makeFormData({
        roadmapId: "507f1f77bcf86cd799439011",
        stepId: "step-1",
        resourceId: "res-1",
      })
    );
    expect(doc.steps[0].resources).toHaveLength(2);
    expect(doc.steps[0].resources[0].archivedAt).toBeInstanceOf(Date);
    expect(doc.steps[0].revision).toBe(1);

    // Archive step -> sets archivedAt, increments step.revision & structureRevision
    await archiveRoadmapStep(
      makeFormData({
        roadmapId: "507f1f77bcf86cd799439011",
        stepId: "step-1",
      })
    );
    expect(doc.steps).toHaveLength(1);
    expect(doc.steps[0].archivedAt).toBeInstanceOf(Date);
    expect(doc.steps[0].revision).toBe(2);
    expect(doc.structureRevision).toBe(2);
  });

  it("blocks co-moderators from adding or removing moderators", async () => {
    mockGetAuthenticatedDbUser.mockResolvedValue({
      id: "507f1f77bcf86cd799439002", // explicit moderator, NOT owner
      username: "mod_user",
      role: "user",
      sessionVersion: 1,
    });
    mockRoadmapFindById.mockResolvedValue(makeRoadmapDoc());

    await expect(
      addRoadmapModerator(
        makeFormData({
          roadmapId: "507f1f77bcf86cd799439011",
          username: "someone_else",
        })
      )
    ).rejects.toThrow("Forbidden");

    await expect(
      removeRoadmapModerator(
        makeFormData({
          roadmapId: "507f1f77bcf86cd799439011",
          userId: "507f1f77bcf86cd799439002",
        })
      )
    ).rejects.toThrow("Forbidden");
  });
});
