"use client";

import { isSafeHttpUrl } from "../../lib/validation";
import type { ResourceType } from "../../lib/constants";

interface Resource {
  id: string;
  title: string;
  url: string;
  type: ResourceType;
  isFree?: boolean;
}

interface Step {
  id: string;
  title: string;
  description?: string;
  resources: Resource[];
}

interface TimelineItemProps {
  index: number;
  step: Step;
  completedResources: string[];
  canTrackProgress?: boolean;
  onToggleResource: (resourceId: string) => void;
}

export default function TimelineItem({
  index,
  step,
  completedResources,
  canTrackProgress = false,
  onToggleResource,
}: TimelineItemProps) {
  const totalResources = step.resources.length;

  const completedCount = step.resources.filter((res) =>
    completedResources.includes(res.id)
  ).length;

  const isCompleted =
    canTrackProgress && totalResources > 0 && completedCount === totalResources;

  return (
    <div
      className="
        relative space-y-6 rounded-xl
        border border-neutral-800
        bg-neutral-900/40 p-4 sm:p-6 ui-transition hover:border-neutral-700
      "
    >
      {/* Step Header */}
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <h3 className="text-lg font-medium text-neutral-100">
            {index}. {step.title}
          </h3>

          {step.description && (
            <p className="text-sm text-neutral-400">{step.description}</p>
          )}

          {canTrackProgress && totalResources > 0 && (
            <p className="text-xs text-neutral-500">
              {completedCount} / {totalResources} resources completed
            </p>
          )}
        </div>

        {isCompleted && (
          <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-400">
            Completed
          </span>
        )}
      </div>

      {/* Resources */}
      {step.resources.length > 0 && (
        <ul className="space-y-4">
          {step.resources.map((res) => {
            const checked = completedResources.includes(res.id);

            return (
              <li
                key={res.id}
                className="
                  flex items-start gap-4
                  rounded-lg
                  border border-neutral-800
                  bg-neutral-950/60 p-4 ui-transition hover:bg-neutral-900/70
                "
              >
                {canTrackProgress && (
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggleResource(res.id)}
                    className="
                      mt-1 h-4 w-4
                      rounded border border-neutral-700
                      bg-neutral-900 text-neutral-200
                      accent-neutral-200
                      transition
                      hover:scale-105
                      focus:outline-none
                      focus:ring-2 focus:ring-neutral-700
                      disabled:opacity-50
                    "
                  />
                )}

                <div className="flex flex-col gap-1 min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[10px] uppercase tracking-wide text-neutral-500 shrink-0">
                      {res.type}
                    </span>

                    {res.isFree === true && (
                      <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] text-emerald-400 shrink-0">
                        Free
                      </span>
                    )}

                    {res.isFree === false && (
                      <span className="rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-[10px] text-amber-400 shrink-0">
                        Paid
                      </span>
                    )}

                    {isSafeHttpUrl(res.url) ? (
                      <a
                        href={res.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm text-neutral-200 ui-transition hover:text-neutral-100 break-words"
                      >
                        {res.title}
                      </a>
                    ) : (
                      <span
                        title="Unsafe link blocked"
                        className="text-sm text-neutral-500 line-through break-words"
                      >
                        {res.title}
                      </span>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
