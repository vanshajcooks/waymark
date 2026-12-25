"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createChangeProposal } from "../../actions/proposals";
import {
  PROPOSAL_OPERATION_LABELS,
  RESOURCE_TYPES,
  type ResourceType,
} from "../../lib/constants";

interface StepOption {
  id: string;
  title: string;
  description: string;
  resources: Array<{
    id: string;
    title: string;
    url: string;
    type: ResourceType;
    isFree?: boolean;
  }>;
}

interface ProposalFormProps {
  roadmapId: string;
  roadmapSlug: string;
  steps: StepOption[];
}

const OPERATIONS = [
  "add_resource",
  "update_resource",
  "archive_resource",
  "add_step",
  "update_step",
  "archive_step",
  "reorder_steps",
] as const;

type OpType = (typeof OPERATIONS)[number];

export default function ProposalForm({
  roadmapId,
  roadmapSlug,
  steps,
}: ProposalFormProps) {
  const router = useRouter();
  const [operationType, setOperationType] = useState<OpType>(
    steps.length > 0 ? "add_resource" : "add_step"
  );
  const [selectedStepId, setSelectedStepId] = useState<string>(
    steps[0]?.id ?? ""
  );
  const [selectedResourceId, setSelectedResourceId] = useState<string>(
    steps[0]?.resources[0]?.id ?? ""
  );
  const [orderedIds, setOrderedIds] = useState<string[]>(
    steps.map((s) => s.id)
  );
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const selectedStep = steps.find((s) => s.id === selectedStepId);
  const selectedResource = selectedStep?.resources.find(
    (r) => r.id === selectedResourceId
  );

  function handleStepChange(newStepId: string) {
    setSelectedStepId(newStepId);
    const step = steps.find((s) => s.id === newStepId);
    setSelectedResourceId(step?.resources[0]?.id ?? "");
  }

  function moveOrderItem(index: number, dir: -1 | 1) {
    const swap = index + dir;
    if (swap < 0 || swap >= orderedIds.length) return;
    const copy = [...orderedIds];
    const tmp = copy[index];
    copy[index] = copy[swap];
    copy[swap] = tmp;
    setOrderedIds(copy);
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    const formData = new FormData(e.currentTarget);
    if (operationType === "reorder_steps") {
      formData.set("orderedStepIds", orderedIds.join(","));
    }

    const res = await createChangeProposal(formData);
    setSubmitting(false);

    if (!res.ok) {
      setError(res.error ?? "Failed to submit proposal");
      return;
    }

    router.push(`/roadmaps/${roadmapSlug}/proposals/${res.proposalId}`);
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-5 rounded-xl border border-neutral-800 bg-neutral-900/60 p-5 sm:p-6 max-w-2xl"
    >
      <input type="hidden" name="roadmapId" value={roadmapId} />

      {error && (
        <div className="rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
          {error}
        </div>
      )}

      <div className="space-y-1.5">
        <label htmlFor="prop-op" className="text-xs text-neutral-400">
          Change type
        </label>
        <select
          id="prop-op"
          name="operationType"
          value={operationType}
          onChange={(e) => setOperationType(e.target.value as OpType)}
          className="w-full rounded-md border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm text-neutral-100 focus:outline-none focus:border-neutral-600"
        >
          {OPERATIONS.map((op) => (
            <option key={op} value={op}>
              {PROPOSAL_OPERATION_LABELS[op]}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="prop-title" className="text-xs text-neutral-400">
          Proposal summary title
        </label>
        <input
          id="prop-title"
          name="title"
          type="text"
          required
          minLength={3}
          maxLength={150}
          placeholder="e.g. Add official TypeScript Handbook link"
          className="w-full rounded-md border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm text-neutral-100 focus:outline-none focus:border-neutral-600"
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="prop-reason" className="text-xs text-neutral-400">
          Why should this change be made?
        </label>
        <textarea
          id="prop-reason"
          name="reason"
          rows={3}
          required
          minLength={5}
          maxLength={1000}
          placeholder="Explain why this improves the roadmap for learners..."
          className="w-full rounded-md border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm text-neutral-100 focus:outline-none focus:border-neutral-600"
        />
      </div>

      {/* Step selector for step/resource-targeted ops */}
      {(operationType === "add_resource" ||
        operationType === "update_resource" ||
        operationType === "archive_resource" ||
        operationType === "update_step" ||
        operationType === "archive_step") && (
        <div className="space-y-1.5">
          <label htmlFor="prop-step" className="text-xs text-neutral-400">
            Target step
          </label>
          {steps.length === 0 ? (
            <p className="text-xs text-amber-400">
              This roadmap has no active steps yet. Choose &quot;Add Step&quot;
              first.
            </p>
          ) : (
            <select
              id="prop-step"
              name="stepId"
              value={selectedStepId}
              onChange={(e) => handleStepChange(e.target.value)}
              required
              className="w-full rounded-md border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm text-neutral-100 focus:outline-none focus:border-neutral-600"
            >
              {steps.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                </option>
              ))}
            </select>
          )}
        </div>
      )}

      {/* Resource selector for update_resource / archive_resource */}
      {(operationType === "update_resource" ||
        operationType === "archive_resource") &&
        selectedStep && (
          <div className="space-y-1.5">
            <label htmlFor="prop-res" className="text-xs text-neutral-400">
              Target resource
            </label>
            {selectedStep.resources.length === 0 ? (
              <p className="text-xs text-amber-400">
                Selected step has no active resources.
              </p>
            ) : (
              <select
                id="prop-res"
                name="resourceId"
                value={selectedResourceId}
                onChange={(e) => setSelectedResourceId(e.target.value)}
                required
                className="w-full rounded-md border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm text-neutral-100 focus:outline-none focus:border-neutral-600"
              >
                {selectedStep.resources.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.title} ({r.type})
                  </option>
                ))}
              </select>
            )}
          </div>
        )}

      {/* Optional position selector for add_step */}
      {operationType === "add_step" && steps.length > 0 && (
        <div className="space-y-1.5">
          <label htmlFor="prop-after" className="text-xs text-neutral-400">
            Insert position (optional)
          </label>
          <select
            id="prop-after"
            name="afterStepId"
            defaultValue=""
            className="w-full rounded-md border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm text-neutral-100 focus:outline-none focus:border-neutral-600"
          >
            <option value="">Append to end of roadmap</option>
            {steps.map((s) => (
              <option key={s.id} value={s.id}>
                After: {s.title}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Step fields for add_step / update_step */}
      {(operationType === "add_step" || operationType === "update_step") && (
        <div className="space-y-3 rounded-lg border border-neutral-800 bg-neutral-950/60 p-4">
          <div className="space-y-1.5">
            <label htmlFor="prop-st-title" className="text-xs text-neutral-400">
              Step title
            </label>
            <input
              id="prop-st-title"
              name="payloadTitle"
              type="text"
              required
              key={`st-title-${operationType}-${selectedStep?.id ?? "new"}`}
              defaultValue={
                operationType === "update_step" ? selectedStep?.title ?? "" : ""
              }
              maxLength={200}
              className="w-full rounded-md border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm text-neutral-100 focus:outline-none focus:border-neutral-600"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="prop-st-desc" className="text-xs text-neutral-400">
              Step description
            </label>
            <textarea
              id="prop-st-desc"
              name="payloadDescription"
              rows={2}
              key={`st-desc-${operationType}-${selectedStep?.id ?? "new"}`}
              defaultValue={
                operationType === "update_step"
                  ? selectedStep?.description ?? ""
                  : ""
              }
              maxLength={1000}
              className="w-full rounded-md border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm text-neutral-100 focus:outline-none focus:border-neutral-600"
            />
          </div>
        </div>
      )}

      {/* Resource fields for add_resource / update_resource */}
      {(operationType === "add_resource" ||
        operationType === "update_resource") && (
        <div className="space-y-3 rounded-lg border border-neutral-800 bg-neutral-950/60 p-4">
          <div className="space-y-1.5">
            <label htmlFor="prop-r-title" className="text-xs text-neutral-400">
              Resource title
            </label>
            <input
              id="prop-r-title"
              name="payloadTitle"
              type="text"
              required
              key={`r-title-${operationType}-${selectedResource?.id ?? "new"}`}
              defaultValue={
                operationType === "update_resource"
                  ? selectedResource?.title ?? ""
                  : ""
              }
              maxLength={200}
              className="w-full rounded-md border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm text-neutral-100 focus:outline-none focus:border-neutral-600"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="prop-r-url" className="text-xs text-neutral-400">
              Resource URL (http:// or https://)
            </label>
            <input
              id="prop-r-url"
              name="payloadUrl"
              type="url"
              required
              placeholder="https://..."
              key={`r-url-${operationType}-${selectedResource?.id ?? "new"}`}
              defaultValue={
                operationType === "update_resource"
                  ? selectedResource?.url ?? ""
                  : ""
              }
              className="w-full rounded-md border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm text-neutral-100 focus:outline-none focus:border-neutral-600"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="prop-r-type" className="text-xs text-neutral-400">
                Resource type
              </label>
              <select
                id="prop-r-type"
                name="payloadResourceType"
                key={`r-type-${operationType}-${selectedResource?.id ?? "new"}`}
                defaultValue={
                  operationType === "update_resource"
                    ? selectedResource?.type ?? "article"
                    : "article"
                }
                className="w-full rounded-md border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm text-neutral-100 focus:outline-none focus:border-neutral-600"
              >
                {RESOURCE_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="prop-r-free" className="text-xs text-neutral-400">
                Cost
              </label>
              <select
                id="prop-r-free"
                name="payloadIsFree"
                key={`r-free-${operationType}-${selectedResource?.id ?? "new"}`}
                defaultValue={
                  operationType === "update_resource"
                    ? selectedResource?.isFree === true
                      ? "true"
                      : selectedResource?.isFree === false
                        ? "false"
                        : ""
                    : ""
                }
                className="w-full rounded-md border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm text-neutral-100 focus:outline-none focus:border-neutral-600"
              >
                <option value="">Unknown</option>
                <option value="true">Free</option>
                <option value="false">Paid</option>
              </select>
            </div>
          </div>
        </div>
      )}

      {/* Reorder steps UI */}
      {operationType === "reorder_steps" && (
        <div className="space-y-2 rounded-lg border border-neutral-800 bg-neutral-950/60 p-4">
          <p className="text-xs text-neutral-400">
            Arrange the proposed step order:
          </p>
          <ul className="space-y-2">
            {orderedIds.map((id, idx) => {
              const s = steps.find((st) => st.id === id);
              if (!s) return null;
              return (
                <li
                  key={id}
                  className="flex items-center justify-between gap-2 rounded border border-neutral-800 bg-neutral-900 px-3 py-2 text-sm"
                >
                  <span className="truncate">
                    {idx + 1}. {s.title}
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => moveOrderItem(idx, -1)}
                      disabled={idx === 0}
                      aria-label="Move up"
                      className="rounded border border-neutral-700 px-2 py-0.5 text-xs text-neutral-300 hover:text-white disabled:opacity-40"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      onClick={() => moveOrderItem(idx, 1)}
                      disabled={idx === orderedIds.length - 1}
                      aria-label="Move down"
                      className="rounded border border-neutral-700 px-2 py-0.5 text-xs text-neutral-300 hover:text-white disabled:opacity-40"
                    >
                      ↓
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="rounded-md bg-neutral-200 px-4 py-2 text-sm font-medium text-neutral-900 transition hover:bg-white disabled:opacity-60"
      >
        {submitting ? "Submitting..." : "Submit change proposal"}
      </button>
    </form>
  );
}
