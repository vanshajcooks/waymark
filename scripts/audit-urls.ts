import dotenv from "dotenv";
import path from "path";

dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });

import dbConnect from "../lib/db";
import Roadmap from "../models/Roadmap";
import { isSafeHttpUrl } from "../lib/validation";

interface UnsafeUrlFinding {
  roadmapId: string;
  roadmapSlug: string;
  stepId: string;
  stepTitle: string;
  resourceId: string;
  resourceTitle: string;
  url: string;
}

/**
 * Read-only audit script: scans all Roadmap documents in MongoDB
 * and lists any resources whose URL is not a valid http:// or https:// link.
 * Does NOT modify any database records.
 */
async function auditUrls() {
  await dbConnect();

  const roadmaps = await Roadmap.find({})
    .select("slug title steps")
    .lean();

  const findings: UnsafeUrlFinding[] = [];
  let totalResources = 0;

  for (const roadmap of roadmaps) {
    const steps = Array.isArray(roadmap.steps) ? roadmap.steps : [];
    for (const step of steps) {
      const resources = Array.isArray(step.resources) ? step.resources : [];
      for (const res of resources) {
        totalResources += 1;
        const url = typeof res.url === "string" ? res.url : "";
        if (!isSafeHttpUrl(url)) {
          findings.push({
            roadmapId: String(roadmap._id),
            roadmapSlug: String(roadmap.slug ?? ""),
            stepId: String(step._id ?? ""),
            stepTitle: String(step.title ?? ""),
            resourceId: String(res._id ?? ""),
            resourceTitle: String(res.title ?? ""),
            url,
          });
        }
      }
    }
  }

  console.log(
    `Scanned ${roadmaps.length} roadmap(s) and ${totalResources} resource(s).`
  );

  if (findings.length === 0) {
    console.log("No unsafe URLs found.");
    process.exit(0);
  }

  console.log(`Found ${findings.length} unsafe URL(s):`);
  for (const item of findings) {
    console.log(
      `- [${item.roadmapSlug}] step="${item.stepTitle}" (${item.stepId}) resource="${item.resourceTitle}" (${item.resourceId}) url=${JSON.stringify(item.url)}`
    );
  }

  process.exit(1);
}

auditUrls().catch((err) => {
  console.error("URL audit failed:", err);
  process.exit(1);
});
