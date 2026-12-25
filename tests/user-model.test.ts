import { describe, expect, it } from "vitest";
import mongoose from "mongoose";
import User from "../models/User";
import { usernameSchema } from "../lib/validation";

describe("User model schema & indexes", () => {
  it("uses a partial unique index (not sparse) on oauthAccounts", () => {
    const indexes = User.schema.indexes();
    const oauthIndex = indexes.find(
      ([fields]: [Record<string, unknown>, Record<string, unknown>]) =>
        fields["oauthAccounts.provider"] === 1 &&
        fields["oauthAccounts.providerAccountId"] === 1
    );

    expect(oauthIndex).toBeDefined();
    const options = oauthIndex?.[1] as Record<string, unknown>;
    expect(options.unique).toBe(true);
    expect(options.sparse).toBeUndefined();
    expect(options.partialFilterExpression).toEqual({
      "oauthAccounts.provider": { $type: "string" },
      "oauthAccounts.providerAccountId": { $type: "string" },
    });
  });

  it("allows saving a legacy user with a non-matching username while registration rejects it", async () => {
    // Registration schema rejects legacy username containing spaces/dots
    expect(usernameSchema.safeParse("legacy.user name").success).toBe(false);

    // Mongoose User schema still validates legacy user (e.g. during password reset)
    const legacyUser = new User({
      username: "legacy.user name",
      password: "newpassword123",
      role: "user",
      sessionVersion: 2,
      oauthAccounts: [],
    });

    await expect(legacyUser.validate()).resolves.toBeUndefined();
  });

  it("allows two credentials-only users without OAuth accounts to be validated/created", async () => {
    const u1 = new User({
      username: "alice_test",
      password: "password123",
      role: "user",
      oauthAccounts: [],
    });
    const u2 = new User({
      username: "bob_test",
      password: "password123",
      role: "user",
      oauthAccounts: [],
    });

    await expect(u1.validate()).resolves.toBeUndefined();
    await expect(u2.validate()).resolves.toBeUndefined();
    expect(u1.oauthAccounts).toEqual([]);
    expect(u2.oauthAccounts).toEqual([]);

    // Optional live MongoDB integration check when TEST_MONGODB_URI is provided
    const testUri = process.env.TEST_MONGODB_URI;
    if (testUri) {
      await mongoose.connect(testUri);
      try {
        await User.syncIndexes();
        const suffix = Date.now();
        const created1 = await User.create({
          username: `no_oauth_1_${suffix}`,
          password: "password123",
          role: "user",
        });
        const created2 = await User.create({
          username: `no_oauth_2_${suffix}`,
          password: "password123",
          role: "user",
        });
        expect(created1._id).toBeDefined();
        expect(created2._id).toBeDefined();

        // Clean up test docs
        await User.deleteMany({ _id: { $in: [created1._id, created2._id] } });
      } finally {
        await mongoose.disconnect();
      }
    }
  });
});
