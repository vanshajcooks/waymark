import dotenv from "dotenv";
import path from "path";

dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });

import dbConnect from "../lib/db";
import Roadmap, { type ResourceType } from "../models/Roadmap";
import User from "../models/User";
import { isSafeHttpUrl, resourceTypeSchema } from "../lib/validation";

import { frontendRoadmap } from "../data/frontend-roadmap";
import { advancedUIAnimationRoadmap } from "../data/advanced-ui-animation-roadmap";
import { aiMlRoadmap } from "../data/ai-ml";
import { blockchainRoadmap } from "../data/blockchain";
import { cybersecurityRoadmap } from "../data/cybersec";
import { backendRoadmap } from "../data/backend";
import { appDevelopmentRoadmap } from "../data/apppdev";

const SEED_ROADMAPS = [
  frontendRoadmap,
  advancedUIAnimationRoadmap,
  aiMlRoadmap,
  blockchainRoadmap,
  cybersecurityRoadmap,
  backendRoadmap,
  appDevelopmentRoadmap,
];

function validateSeedRoadmaps() {
  for (const roadmap of SEED_ROADMAPS) {
    for (const step of roadmap.steps) {
      for (const resource of step.resources) {
        if (!isSafeHttpUrl(resource.url)) {
          throw new Error(
            `Unsafe URL in seed data [${roadmap.slug}] "${resource.title}": ${resource.url}`
          );
        }
      }
    }
  }
}

/**
 * Safe, idempotent seed script:
 * - Preserves existing roadmaps (never deletes/recreates by slug so step/resource IDs stay intact).
 * - Optionally creates an initial admin ONLY if SEED_ADMIN_USERNAME and SEED_ADMIN_PASSWORD are set.
 * - Never contains hardcoded passwords.
 */
async function seed() {
  validateSeedRoadmaps();
  await dbConnect();

  let inserted = 0;
  let skipped = 0;

  for (const roadmap of SEED_ROADMAPS) {
    const existing = await Roadmap.findOne({ slug: roadmap.slug })
      .select("_id")
      .lean();
    if (existing) {
      skipped += 1;
      continue;
    }

    await Roadmap.create({
      slug: roadmap.slug,
      title: roadmap.title,
      domain: roadmap.domain,
      status: "published" as const,
      contentUpdatedAt: new Date(),
      steps: roadmap.steps.map((step) => ({
        title: step.title,
        description: step.description,
        resources: step.resources.map((res) => ({
          title: res.title,
          url: res.url,
          type: resourceTypeSchema.parse(res.type) as ResourceType,
        })),
      })),
    });
    inserted += 1;
  }

  console.log(
    `Roadmaps seed complete: ${inserted} inserted, ${skipped} already existed.`
  );

  const adminUsername = process.env.SEED_ADMIN_USERNAME?.trim().toLowerCase();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD;

  if (adminUsername && adminPassword) {
    if (adminPassword.length < 8) {
      throw new Error("SEED_ADMIN_PASSWORD must be at least 8 characters.");
    }

    const existingAdmin = await User.findOne({ username: adminUsername })
      .select("_id role")
      .lean();

    if (existingAdmin) {
      console.log(
        `Admin user "${adminUsername}" already exists (role: ${existingAdmin.role}); skipping.`
      );
    } else {
      // UserSchema pre("save") hashes password once
      await User.create({
        username: adminUsername,
        password: adminPassword,
        role: "admin",
      });
      console.log(`Created admin user "${adminUsername}".`);
    }
  } else {
    console.log(
      "Skipping admin creation (set SEED_ADMIN_USERNAME and SEED_ADMIN_PASSWORD to create one)."
    );
  }

  process.exit(0);
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
