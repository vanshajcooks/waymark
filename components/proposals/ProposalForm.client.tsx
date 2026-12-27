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
    <div className="wm-window-white">
      <div className="wm-window-bar font-mono-tech flex items-center justify-between px-4 py-2 text-[11px] font-bold uppercase tracking-wider">
        <span>Proposal Editor</span>
        <span className="text-[10px] text-[var(--wm-ink-muted)]">
          Change Request
        </span>
      </div>

      <form onSubmit={handleSubmit} className="p-4 sm:p-5 space-y-4">
        <input type="hidden" name="roadmapId" value={roadmapId} />

        {error && (
          <div className="wm-badge-danger px-3 py-2 text-xs">
            {error}
          </div>
        )}

        <div className="space-y-1">
          <label
            htmlFor="prop-op"
            className="font-mono-tech text-[11px] font-bold uppercase tracking-wider text-[var(--wm-ink-muted)]"
          >
            Change type
          </label>
          <select
            id="prop-op"
            name="operationType"
            value={operationType}
            onChange={(e) => setOperationType(e.target.value as OpType)}
            className="wm-input w-full px-3 py-2 text-sm"
          >
            {OPERATIONS.map((op) => (
              <option key={op} value={op}>
                {PROPOSAL_OPERATION_LABELS[op]}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label
            htmlFor="prop-title"
            className="font-mono-tech text-[11px] font-bold uppercase tracking-wider text-[var(--wm-ink-muted)]"
          >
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
            className="wm-input w-full px-3 py-2 text-sm"
          />
        </div>

        <div className="space-y-1">
          <label
            htmlFor="prop-reason"
            className="font-mono-tech text-[11px] font-bold uppercase tracking-wider text-[var(--wm-ink-muted)]"
          >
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
            className="wm-input w-full px-3 py-2 text-sm"
          />
        </div>

        {(operationType === "add_resource" ||
          operationType === "update_resource" ||
          operationType === "archive_resource" ||
          operationType === "update_step" ||
          operationType === "archive_step") && (
          <div className="space-y-1">
            <label
              htmlFor="prop-step"
              className="font-mono-tech text-[11px] font-bold uppercase tracking-wider text-[var(--wm-ink-muted)]"
            >
              Target step
            </label>
            {steps.length === 0 ? (
              <p className="text-xs text-[var(--wm-amber-ink)]">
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
                className="wm-input w-full px-3 py-2 text-sm"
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

        {(operationType === "update_resource" ||
          operationType === "archive_resource") &&
          selectedStep && (
            <div className="space-y-1">
              <label
                htmlFor="prop-res"
                className="font-mono-tech text-[11px] font-bold uppercase tracking-wider text-[var(--wm-ink-muted)]"
              >
                Target resource
              </label>
              {selectedStep.resources.length === 0 ? (
                <p className="text-xs text-[var(--wm-amber-ink)]">
                  Selected step has no active resources.
                </p>
              ) : (
                <select
                  id="prop-res"
                  name="resourceId"
                  value={selectedResourceId}
                  onChange={(e) => setSelectedResourceId(e.target.value)}
                  required
                  className="wm-input w-full px-3 py-2 text-sm"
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

        {operationType === "add_step" && steps.length > 0 && (
          <div className="space-y-1">
            <label
              htmlFor="prop-after"
              className="font-mono-tech text-[11px] font-bold uppercase tracking-wider text-[var(--wm-ink-muted)]"
            >
              Insert position (optional)
            </label>
            <select
              id="prop-after"
              name="afterStepId"
              defaultValue=""
              className="wm-input w-full px-3 py-2 text-sm"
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

        {(operationType === "add_step" || operationType === "update_step") && (
          <div className="space-y-3 border border-dashed border-[var(--wm-border-soft)] bg-[var(--wm-surface-alt)] p-3.5">
            <div className="space-y-1">
              <label
                htmlFor="prop-st-title"
                className="font-mono-tech text-[11px] font-bold uppercase tracking-wider text-[var(--wm-ink-muted)]"
              >
                Step title
              </label>
              <input
                id="prop-st-title"
                name="payloadTitle"
                type="text"
                required
                key={`st-title-${operationType}-${selectedStep?.id ?? "new"}`}
                defaultValue={
                  operationType === "update_step"
                    ? selectedStep?.title ?? ""
                    : ""
                }
                maxLength={200}
                className="wm-input w-full px-3 py-2 text-sm"
              />
            </div>
            <div className="space-y-1">
              <label
                htmlFor="prop-st-desc"
                className="font-mono-tech text-[11px] font-bold uppercase tracking-wider text-[var(--wm-ink-muted)]"
              >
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
                className="wm-input w-full px-3 py-2 text-sm"
              />
            </div>
          </div>
        )}

        {(operationType === "add_resource" ||
          operationType === "update_resource") && (
          <div className="space-y-3 border border-dashed border-[var(--wm-border-soft)] bg-[var(--wm-surface-alt)] p-3.5">
            <div className="space-y-1">
              <label
                htmlFor="prop-r-title"
                className="font-mono-tech text-[11px] font-bold uppercase tracking-wider text-[var(--wm-ink-muted)]"
              >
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
                className="wm-input w-full px-3 py-2 text-sm"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="prop-r-url"
                className="font-mono-tech text-[11px] font-bold uppercase tracking-wider text-[var(--wm-ink-muted)]"
              >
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
                className="wm-input w-full px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label
                  htmlFor="prop-r-type"
                  className="font-mono-tech text-[11px] font-bold uppercase tracking-wider text-[var(--wm-ink-muted)]"
                >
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
                  className="wm-input w-full px-3 py-2 text-sm"
                >
                  {RESOURCE_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="prop-r-free"
                  className="font-mono-tech text-[11px] font-bold uppercase tracking-wider text-[var(--wm-ink-muted)]"
                >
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
                  className="wm-input w-full px-3 py-2 text-sm"
                >
                  <option value="">Unknown</option>
                  <option value="true">Free</option>
                  <option value="false">Paid</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {operationType === "reorder_steps" && (
          <div className="space-y-2 border border-dashed border-[var(--wm-border-soft)] bg-[var(--wm-surface-alt)] p-3.5">
            <p className="font-mono-tech text-[11px] font-bold uppercase text-[var(--wm-ink-muted)]">
              Arrange the proposed step order:
            </p>
            <ul className="space-y-1.5">
              {orderedIds.map((id, idx) => {
                const s = steps.find((st) => st.id === id);
                if (!s) return null;
                return (
                  <li
                    key={id}
                    className="wm-surface-flat flex items-center justify-between gap-2 px-3 py-2 text-sm"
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
                        className="wm-btn-chrome px-2 py-0.5 text-xs disabled:opacity-40"
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        onClick={() => moveOrderItem(idx, 1)}
                        disabled={idx === orderedIds.length - 1}
                        aria-label="Move down"
                        className="wm-btn-chrome px-2 py-0.5 text-xs disabled:opacity-40"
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
          className="wm-btn-primary font-mono-tech px-4 py-2 text-xs font-bold uppercase tracking-wider disabled:opacity-60"
        >
          {submitting ? "Submitting..." : "Submit change proposal"}
        </button>
      </form>
    </div>
  );
}
