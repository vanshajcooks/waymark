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

export const PROPOSAL_OPERATION_LABELS: Record<string, string> = {
  add_step: "Add Step",
  update_step: "Edit Step",
  archive_step: "Archive Step",
  reorder_steps: "Reorder Steps",
  add_resource: "Add Resource",
  update_resource: "Edit Resource",
  archive_resource: "Archive Resource",
};
