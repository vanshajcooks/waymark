export type DirectorySort = "recent" | "popular";

export interface DirectoryFilterInput {
  q?: string | null;
  domain?: string | null;
  tag?: string | null;
  sort?: string | null;
}

export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function normalizeDirectorySort(raw?: string | null): DirectorySort {
  return raw === "popular" ? "popular" : "recent";
}

export function buildRoadmapDirectoryQuery(
  input: DirectoryFilterInput
): Record<string, unknown> {
  const conditions: Array<Record<string, unknown>> = [
    { $or: [{ status: "published" }, { status: { $exists: false } }] },
  ];

  const q = input.q?.trim().slice(0, 100);
  if (q) {
    const safePattern = escapeRegex(q);
    const regex = { $regex: safePattern, $options: "i" };
    conditions.push({
      $or: [
        { title: regex },
        { description: regex },
        { domain: regex },
        { tags: regex },
      ],
    });
  }

  const domain = input.domain?.trim().slice(0, 100);
  if (domain) {
    conditions.push({
      domain: { $regex: `^${escapeRegex(domain)}$`, $options: "i" },
    });
  }

  const tag = input.tag?.trim().toLowerCase().slice(0, 30);
  if (tag) {
    conditions.push({ tags: tag });
  }

  if (conditions.length === 1) {
    return conditions[0];
  }

  return { $and: conditions };
}

export function buildRoadmapDirectorySort(
  sort: DirectorySort
): Record<string, 1 | -1> {
  if (sort === "popular") {
    return { upvoteCount: -1, contentUpdatedAt: -1 };
  }
  return { contentUpdatedAt: -1, updatedAt: -1 };
}
