import { describe, expect, it } from "vitest";
import {
  isSessionVersionValid,
  sanitizeUsernameBase,
} from "../lib/session-validation";

describe("isSessionVersionValid", () => {
  it("treats legacy sessions (without sessionVersion) as version 1", () => {
    // Legacy token + legacy DB user (neither has sessionVersion)
    expect(isSessionVersionValid(undefined, undefined)).toBe(true);
    // Legacy token + migrated DB user at version 1
    expect(isSessionVersionValid(undefined, 1)).toBe(true);
    // Versioned token 1 + legacy DB user without sessionVersion
    expect(isSessionVersionValid(1, undefined)).toBe(true);
  });

  it("invalidates legacy sessions immediately after a password reset bumps dbSessionVersion", () => {
    expect(isSessionVersionValid(undefined, 2)).toBe(false);
    expect(isSessionVersionValid(null, 2)).toBe(false);
    expect(isSessionVersionValid(1, 2)).toBe(false);
  });

  it("accepts matching versioned sessions and rejects mismatched ones", () => {
    expect(isSessionVersionValid(2, 2)).toBe(true);
    expect(isSessionVersionValid(3, 3)).toBe(true);
    expect(isSessionVersionValid(2, 3)).toBe(false);
    expect(isSessionVersionValid(3, 2)).toBe(false);
  });
});

describe("sanitizeUsernameBase", () => {
  it("normalizes OAuth names/logins to valid lowercase username bases", () => {
    expect(sanitizeUsernameBase("Jane.Doe!")).toBe("jane-doe");
    expect(sanitizeUsernameBase("  Octo_Cat  ")).toBe("octo_cat");
    expect(sanitizeUsernameBase("a")).toBe("user");
    expect(sanitizeUsernameBase(null)).toBe("user");
  });
});
