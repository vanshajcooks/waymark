import dotenv from "dotenv";
import path from "path";

dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });

import dbConnect from "../lib/db";
import User from "../models/User";
import Roadmap from "../models/Roadmap";
import { isValidUsername } from "../lib/validation";

/**
 * Waymark Phase 1 Migration Script (idempotent)
 *
 * Usage:
 *   npm run migrate:waymark                  # dry-run (default, makes NO writes)
 *   npm run migrate:waymark -- --dry-run     # explicit dry-run
 *   npm run migrate:waymark -- --confirm     # apply changes (BACKUP DB FIRST!)
 *
 * Optional env:
 *   MIGRATE_DEFAULT_OWNER_USERNAME=<username>  # sets createdBy on roadmaps missing createdBy
 */
async function migrate() {
  const args = new Set(process.argv.slice(2));
  const isConfirm = args.has("--confirm") && !args.has("--dry-run");
  const mode = isConfirm ? "APPLY" : "DRY-RUN";

  console.log("========================================");
  console.log(`Waymark Migration [${mode}]`);
  console.log("========================================");
  if (!isConfirm) {
    console.log(
      "Running in DRY-RUN mode. No database writes will be performed."
    );
    console.log(
      "IMPORTANT: Take a full database backup and test on a copy before running with --confirm."
    );
  } else {
    console.log(
      "APPLY mode enabled. Ensure you have a verified database backup."
    );
  }

  await dbConnect();

  // ---------------------------
  // 1. Users audit & backfill
  // ---------------------------
  const users = await User.find({})
    .select("_id username role sessionVersion oauthAccounts")
    .lean();

  const lowerBuckets = new Map<
    string,
    Array<{ id: string; username: string }>
  >();
  const invalidUsernames: Array<{ id: string; username: string }> = [];
  let usersNeedingBackfill = 0;

  for (const u of users) {
    const id = u._id.toString();
    const rawUsername = String(u.username ?? "");
    const lower = rawUsername.trim().toLowerCase();

    if (!isValidUsername(lower)) {
      invalidUsernames.push({ id, username: rawUsername });
    }

    const bucket = lowerBuckets.get(lower) ?? [];
    bucket.push({ id, username: rawUsername });
    lowerBuckets.set(lower, bucket);

    if (
      typeof u.sessionVersion !== "number" ||
      !Array.isArray(u.oauthAccounts)
    ) {
      usersNeedingBackfill += 1;
    }
  }

  const collidingUsernames = Array.from(lowerBuckets.entries())
    .filter(([, list]) => list.length > 1)
    .map(([normalized, list]) => ({ normalized, users: list }));

  console.log("\n--- Users Report ---");
  console.log(`Total users scanned: ${users.length}`);
  console.log(
    `Users needing backfill (sessionVersion / oauthAccounts): ${usersNeedingBackfill}`
  );
  console.log(
    `Legacy usernames failing ^[a-z0-9_-]{3,24}$ (NOT renamed): ${invalidUsernames.length}`
  );
  for (const item of invalidUsernames) {
    console.log(`  - [INVALID_USERNAME] id=${item.id} username=${JSON.stringify(item.username)}`);
  }

  console.log(
    `Usernames colliding after lowercasing (NOT renamed): ${collidingUsernames.length}`
  );
  for (const collision of collidingUsernames) {
    console.log(
      `  - [COLLISION] normalized=${JSON.stringify(collision.normalized)} matches=${JSON.stringify(collision.users)}`
    );
  }

  if (isConfirm) {
    for (const u of users) {
      const update: Record<string, unknown> = {};
      if (typeof u.sessionVersion !== "number") {
        update.sessionVersion = 1;
      }
      if (!Array.isArray(u.oauthAccounts)) {
        update.oauthAccounts = [];
      }
      if (Object.keys(update).length > 0) {
        await User.updateOne({ _id: u._id }, { $set: update });
      }
    }
    await User.syncIndexes();
    console.log("Applied user backfill and synced User indexes.");
  }

  // ---------------------------
  // 2. Roadmaps audit & backfill
  // ---------------------------
  let defaultOwnerId: unknown = undefined;
  const ownerUsername = process.env.MIGRATE_DEFAULT_OWNER_USERNAME
    ?.trim()
    .toLowerCase();
  if (ownerUsername) {
    const owner = await User.findOne({ username: ownerUsername })
      .select("_id")
      .lean();
    if (owner) {
      defaultOwnerId = owner._id;
    } else {
      console.log(
        `Warning: MIGRATE_DEFAULT_OWNER_USERNAME="${ownerUsername}" not found; createdBy will remain unset.`
      );
    }
  }

  const roadmaps = await Roadmap.find({}).lean();
  let roadmapsNeedingUpdate = 0;
  let stepsBackfilled = 0;
  let resourcesBackfilled = 0;

  for (const rm of roadmaps) {
    let changed = false;
    const setFields: Record<string, unknown> = {};

    if (typeof rm.version !== "number") {
      setFields.version = 1;
      changed = true;
    }
    if (typeof rm.structureRevision !== "number") {
      setFields.structureRevision = 1;
      changed = true;
    }
    if (!rm.status) {
      setFields.status = "published";
      changed = true;
    }
    if (!Array.isArray(rm.tags)) {
      setFields.tags = [];
      changed = true;
    }
    if (!Array.isArray(rm.moderators)) {
      setFields.moderators = [];
      changed = true;
    }
    if (typeof rm.upvoteCount !== "number") {
      setFields.upvoteCount = 0;
      changed = true;
    }
    if (!rm.contentUpdatedAt) {
      const rmWithDates = rm as unknown as { updatedAt?: Date; createdAt?: Date };
      setFields.contentUpdatedAt =
        rmWithDates.updatedAt ?? rmWithDates.createdAt ?? new Date();
      changed = true;
    }
    if (!rm.createdBy && defaultOwnerId) {
      setFields.createdBy = defaultOwnerId;
      changed = true;
    }

    const updatedSteps = (Array.isArray(rm.steps) ? rm.steps : []).map(
      (step) => {
        let stepChanged = false;
        const stepId = step.id || step._id?.toString();
        if (!step.id && stepId) {
          stepsBackfilled += 1;
          stepChanged = true;
        }
        if (typeof step.revision !== "number") {
          stepChanged = true;
        }
        if (step.archivedAt === undefined) {
          stepChanged = true;
        }

        const updatedResources = (
          Array.isArray(step.resources) ? step.resources : []
        ).map((res) => {
          let resChanged = false;
          const resId = res.id || res._id?.toString();
          if (!res.id && resId) {
            resourcesBackfilled += 1;
            resChanged = true;
          }
          if (typeof res.revision !== "number") {
            resChanged = true;
          }
          if (typeof res.upvoteCount !== "number") {
            resChanged = true;
          }
          if (typeof res.openFlagCount !== "number") {
            resChanged = true;
          }
          if (res.archivedAt === undefined) {
            resChanged = true;
          }

          if (resChanged) stepChanged = true;

          // IMPORTANT: Do NOT set isFree by default; leave unknown if undefined
          return {
            ...res,
            id: resId,
            revision: typeof res.revision === "number" ? res.revision : 1,
            upvoteCount:
              typeof res.upvoteCount === "number" ? res.upvoteCount : 0,
            openFlagCount:
              typeof res.openFlagCount === "number" ? res.openFlagCount : 0,
            archivedAt: res.archivedAt ?? null,
          };
        });

        if (stepChanged) changed = true;

        return {
          ...step,
          id: stepId,
          revision: typeof step.revision === "number" ? step.revision : 1,
          archivedAt: step.archivedAt ?? null,
          resources: updatedResources,
        };
      }
    );

    if (changed) {
      roadmapsNeedingUpdate += 1;
      if (isConfirm) {
        await Roadmap.updateOne(
          { _id: rm._id },
          {
            $set: {
              ...setFields,
              steps: updatedSteps,
            },
          }
        );
      }
    }
  }

  console.log("\n--- Roadmaps Report ---");
  console.log(`Total roadmaps scanned: ${roadmaps.length}`);
  console.log(`Roadmaps needing backfill: ${roadmapsNeedingUpdate}`);
  console.log(`Steps backfilled with stable id: ${stepsBackfilled}`);
  console.log(`Resources backfilled with stable id: ${resourcesBackfilled}`);
  console.log(`Resource isFree values modified: 0 (left unknown)`);

  if (isConfirm) {
    console.log("\nMigration applied successfully.");
  } else {
    console.log(
      "\nDry-run complete. Re-run with --confirm on a backed-up DB copy to apply."
    );
  }

  process.exit(0);
}

migrate().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
