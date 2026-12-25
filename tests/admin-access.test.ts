import { beforeEach, describe, expect, it, vi } from "vitest";

const mockAuth = vi.fn();
const mockDbConnect = vi.fn();
const mockUserFindById = vi.fn();

vi.mock("../auth", () => ({
  auth: () => mockAuth(),
}));

vi.mock("../lib/db", () => ({
  default: () => mockDbConnect(),
}));

vi.mock("../models/User", () => ({
  default: {
    findById: (...args: unknown[]) => mockUserFindById(...args),
  },
}));

vi.mock("../models/Roadmap", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../models/Roadmap")>();
  return {
    ...actual,
    default: {
      findOne: vi.fn(),
      create: vi.fn(),
      findByIdAndDelete: vi.fn(),
      findByIdAndUpdate: vi.fn(),
      updateOne: vi.fn(),
    },
  };
});

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

import {
  addResource,
  addStep,
  createRoadmap,
  deleteRoadmap,
  resetUserPassword,
  updateRoadmap,
} from "../actions/admin-roadmaps";

function makeFormData(entries: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(entries)) {
    fd.set(k, v);
  }
  return fd;
}

describe("admin actions authorization", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockDbConnect.mockResolvedValue(undefined);
  });

  it("rejects signed-out users from all admin actions", async () => {
    mockAuth.mockResolvedValue(null);

    await expect(
      createRoadmap(
        makeFormData({ title: "Test", slug: "test", domain: "Web" })
      )
    ).rejects.toThrow("Unauthorized");

    await expect(
      deleteRoadmap(makeFormData({ roadmapId: "507f1f77bcf86cd799439011" }))
    ).rejects.toThrow("Unauthorized");

    await expect(
      updateRoadmap(
        makeFormData({
          roadmapId: "507f1f77bcf86cd799439011",
          title: "Test",
          slug: "test",
          domain: "Web",
        })
      )
    ).rejects.toThrow("Unauthorized");

    await expect(
      addStep(
        makeFormData({
          roadmapId: "507f1f77bcf86cd799439011",
          title: "Step 1",
        })
      )
    ).rejects.toThrow("Unauthorized");

    await expect(
      addResource(
        makeFormData({
          roadmapId: "507f1f77bcf86cd799439011",
          stepId: "507f1f77bcf86cd799439012",
          title: "Docs",
          url: "https://example.com",
          type: "article",
        })
      )
    ).rejects.toThrow("Unauthorized");

    await expect(
      resetUserPassword(
        makeFormData({
          userId: "507f1f77bcf86cd799439013",
          newPassword: "newpassword123",
        })
      )
    ).rejects.toThrow("Unauthorized");
  });

  it("rejects non-admin users even if session token claims role admin", async () => {
    mockAuth.mockResolvedValue({
      user: {
        id: "507f1f77bcf86cd799439011",
        username: "regular",
        role: "admin", // stale/forged token claim
        sessionVersion: 1,
      },
    });

    mockUserFindById.mockReturnValue({
      select: () => ({
        lean: async () => ({
          _id: "507f1f77bcf86cd799439011",
          username: "regular",
          role: "user", // DB says regular user
          sessionVersion: 1,
        }),
      }),
    });

    await expect(
      createRoadmap(
        makeFormData({ title: "Test", slug: "test", domain: "Web" })
      )
    ).rejects.toThrow("Unauthorized");

    await expect(
      resetUserPassword(
        makeFormData({
          userId: "507f1f77bcf86cd799439013",
          newPassword: "newpassword123",
        })
      )
    ).rejects.toThrow("Unauthorized");
  });

  it("rejects admin users whose session was invalidated by a password reset", async () => {
    mockAuth.mockResolvedValue({
      user: {
        id: "507f1f77bcf86cd799439011",
        username: "admin",
        role: "admin",
        sessionVersion: 1,
      },
    });

    mockUserFindById.mockReturnValue({
      select: () => ({
        lean: async () => ({
          _id: "507f1f77bcf86cd799439011",
          username: "admin",
          role: "admin",
          sessionVersion: 2, // bumped after password reset
        }),
      }),
    });

    await expect(
      deleteRoadmap(makeFormData({ roadmapId: "507f1f77bcf86cd799439011" }))
    ).rejects.toThrow("Unauthorized");
  });
});
