import { afterAll, beforeAll, describe, expect, it } from "vitest";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import Roadmap from "../models/Roadmap";
import {
  buildRoadmapDirectoryQuery,
  buildRoadmapDirectorySort,
  escapeRegex,
  normalizeDirectorySort,
} from "../lib/roadmap-directory";

describe("roadmap directory query & sort helpers", () => {
  it("escapes regex metacharacters safely", () => {
    expect(escapeRegex("C++ (2026) [v1].*")).toBe(
      "C\\+\\+ \\(2026\\) \\[v1\\]\\.\\*"
    );
  });

  it("normalizes sort values to recent or popular", () => {
    expect(normalizeDirectorySort("popular")).toBe("popular");
    expect(normalizeDirectorySort("recent")).toBe("recent");
    expect(normalizeDirectorySort("unknown")).toBe("recent");
    expect(normalizeDirectorySort(undefined)).toBe("recent");
  });

  it("builds sort objects using contentUpdatedAt for recent and upvoteCount for popular", () => {
    expect(buildRoadmapDirectorySort("popular")).toEqual({
      upvoteCount: -1,
      contentUpdatedAt: -1,
    });
    expect(buildRoadmapDirectorySort("recent")).toEqual({
      contentUpdatedAt: -1,
      updatedAt: -1,
    });
  });

  it("builds directory queries combining published guard, search, domain, and tag", () => {
    const base = buildRoadmapDirectoryQuery({});
    expect(base).toEqual({
      $or: [{ status: "published" }, { status: { $exists: false } }],
    });

    const filtered = buildRoadmapDirectoryQuery({
      q: "C++",
      domain: "Systems",
      tag: "Low-Level",
    });
    expect(filtered).toHaveProperty("$and");
    const clauses = (filtered as { $and: unknown[] }).$and;
    expect(clauses).toHaveLength(4);
    expect(clauses[3]).toEqual({ tags: "low-level" });
  });
});

describe("roadmap directory MongoDB integration", () => {
  let mongod: MongoMemoryServer;

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create({
      binary: {
        version: "7.0.14",
        os: { os: "linux", dist: "ubuntu", release: "22.04" },
      },
    });
    await mongoose.connect(mongod.getUri("waymark_phase5_test"));
    await Roadmap.syncIndexes();

    await Roadmap.create([
      {
        slug: "rust-systems",
        title: "Rust Systems Programming",
        description: "Memory safety and concurrency",
        domain: "Systems",
        tags: ["rust", "systems"],
        status: "published",
        upvoteCount: 25,
        contentUpdatedAt: new Date("2026-01-05T00:00:00Z"),
        steps: [],
      },
      {
        slug: "frontend-web",
        title: "Frontend Web",
        description: "HTML, CSS, JS, and React",
        domain: "Web Development",
        tags: ["react", "css"],
        status: "published",
        upvoteCount: 10,
        contentUpdatedAt: new Date("2026-02-10T00:00:00Z"),
        steps: [],
      },
      {
        slug: "secret-draft",
        title: "Rust Secret Draft",
        description: "Unpublished",
        domain: "Systems",
        tags: ["rust"],
        status: "draft",
        upvoteCount: 100,
        contentUpdatedAt: new Date("2026-03-01T00:00:00Z"),
        steps: [],
      },
    ]);
  }, 60_000);

  afterAll(async () => {
    await mongoose.disconnect();
    if (mongod) await mongod.stop();
  }, 30_000);

  it("excludes draft roadmaps and supports Popular vs Recently Updated sorting", async () => {
    const popular = await Roadmap.find(buildRoadmapDirectoryQuery({}))
      .sort(buildRoadmapDirectorySort("popular"))
      .select("slug")
      .lean();
    expect(popular.map((r) => r.slug)).toEqual([
      "rust-systems",
      "frontend-web",
    ]);

    const recent = await Roadmap.find(buildRoadmapDirectoryQuery({}))
      .sort(buildRoadmapDirectorySort("recent"))
      .select("slug")
      .lean();
    expect(recent.map((r) => r.slug)).toEqual(["frontend-web", "rust-systems"]);
  });

  it("filters by search query, domain, and tag accurately", async () => {
    const byQuery = await Roadmap.find(
      buildRoadmapDirectoryQuery({ q: "concurrency" })
    )
      .select("slug")
      .lean();
    expect(byQuery.map((r) => r.slug)).toEqual(["rust-systems"]);

    const byDomain = await Roadmap.find(
      buildRoadmapDirectoryQuery({ domain: "web development" })
    )
      .select("slug")
      .lean();
    expect(byDomain.map((r) => r.slug)).toEqual(["frontend-web"]);

    const byTag = await Roadmap.find(
      buildRoadmapDirectoryQuery({ tag: "react" })
    )
      .select("slug")
      .lean();
    expect(byTag.map((r) => r.slug)).toEqual(["frontend-web"]);
  });
});
