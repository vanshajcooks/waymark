import { describe, expect, it } from "vitest";
import {
  addResourceSchema,
  createRoadmapSchema,
  isSafeHttpUrl,
  isValidObjectId,
  toggleProgressSchema,
} from "../lib/validation";

describe("isValidObjectId", () => {
  it("accepts valid 24-char hex ObjectIds", () => {
    expect(isValidObjectId("507f1f77bcf86cd799439011")).toBe(true);
    expect(isValidObjectId("ABCDEF0123456789abcdef01")).toBe(true);
  });

  it("rejects invalid ObjectIds", () => {
    expect(isValidObjectId("")).toBe(false);
    expect(isValidObjectId("12345")).toBe(false);
    expect(isValidObjectId("507f1f77bcf86cd79943901g")).toBe(false);
    expect(isValidObjectId("507f1f77bcf86cd7994390111")).toBe(false);
  });
});

describe("isSafeHttpUrl", () => {
  it("allows http and https URLs", () => {
    expect(isSafeHttpUrl("https://developer.mozilla.org/en-US/")).toBe(true);
    expect(isSafeHttpUrl("http://example.com/docs?q=1#top")).toBe(true);
    expect(isSafeHttpUrl("  https://nextjs.org  ")).toBe(true);
  });

  it("rejects non-http(s) schemes and malformed URLs", () => {
    expect(isSafeHttpUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeHttpUrl("JAVASCRIPT:alert(1)")).toBe(false);
    expect(isSafeHttpUrl("data:text/html,<script>alert(1)</script>")).toBe(false);
    expect(isSafeHttpUrl("vbscript:msgbox(1)")).toBe(false);
    expect(isSafeHttpUrl("file:///etc/passwd")).toBe(false);
    expect(isSafeHttpUrl("//evil.com/path")).toBe(false);
    expect(isSafeHttpUrl("not-a-url")).toBe(false);
    expect(isSafeHttpUrl("")).toBe(false);
  });
});

describe("admin & progress schemas", () => {
  it("rejects unsafe URLs in addResourceSchema", () => {
    const result = addResourceSchema.safeParse({
      roadmapId: "507f1f77bcf86cd799439011",
      stepId: "507f1f77bcf86cd799439012",
      title: "XSS attempt",
      url: "javascript:alert(document.cookie)",
      type: "article",
    });
    expect(result.success).toBe(false);
  });

  it("accepts valid addResourceSchema input", () => {
    const result = addResourceSchema.safeParse({
      roadmapId: "507f1f77bcf86cd799439011",
      stepId: "507f1f77bcf86cd799439012",
      title: "MDN Docs",
      url: "https://developer.mozilla.org",
      type: "article",
    });
    expect(result.success).toBe(true);
  });

  it("validates createRoadmapSchema slugs", () => {
    expect(
      createRoadmapSchema.safeParse({
        title: "Frontend",
        slug: "frontend-2026",
        domain: "Web",
      }).success
    ).toBe(true);

    expect(
      createRoadmapSchema.safeParse({
        title: "Frontend",
        slug: "Frontend With Spaces",
        domain: "Web",
      }).success
    ).toBe(false);
  });

  it("validates toggleProgressSchema", () => {
    expect(
      toggleProgressSchema.safeParse({
        roadmapId: "507f1f77bcf86cd799439011",
        resourceId: "507f1f77bcf86cd799439012",
      }).success
    ).toBe(true);

    expect(
      toggleProgressSchema.safeParse({
        roadmapId: "bad-id",
        resourceId: "507f1f77bcf86cd799439012",
      }).success
    ).toBe(false);
  });
});
