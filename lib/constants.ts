export const RESOURCE_TYPES = [
  "article",
  "video",
  "tool",
  "course",
  "book",
  "repo",
  "docs",
] as const;

export type ResourceType = (typeof RESOURCE_TYPES)[number];
