"use client";

import { isSafeHttpUrl } from "../../lib/validation";
import type { ResourceType } from "../../lib/constants";
import UpvoteButton from "../votes/UpvoteButton.client";
import ResourceFlagButton from "./ResourceFlagButton.client";
import CommentThread, {
  type SerializedComment,
} from "../comments/CommentThread.client";

const RESOURCE_TYPE_STYLES: Record<ResourceType, string> = {
  article: "wm-badge-cobalt",
  video: "wm-badge-danger",
  tool: "wm-badge-amber",
  course: "wm-badge-cobalt",
  book: "wm-badge-accent",
  repo: "wm-badge-neutral",
  docs: "wm-badge-accent",
};

interface Resource {
  id: string;
  title: string;
  url: string;
  type: ResourceType;
  isFree?: boolean;
  upvoteCount?: number;
  openFlagCount?: number;
  userVoted?: boolean;
}

interface Step {
  id: string;
  title: string;
  description?: string;
  resources: Resource[];
  comments?: SerializedComment[];
}

interface TimelineItemProps {
  roadmapId: string;
  roadmapSlug: string;
  index: number;
  step: Step;
  completedResources: string[];
  canTrackProgress?: boolean;
  currentUserId?: string | null;
  canModerate?: boolean;
  onToggleResource: (resourceId: string) => void;
}

export default function TimelineItem({
  roadmapId,
  roadmapSlug,
  index,
  step,
  completedResources,
  canTrackProgress = false,
  currentUserId = null,
  canModerate = false,
  onToggleResource,
}: TimelineItemProps) {
  const totalResources = step.resources.length;

  const completedCount = step.resources.filter((res) =>
    completedResources.includes(res.id)
  ).length;

  const isCompleted =
    canTrackProgress && totalResources > 0 && completedCount === totalResources;

  const stepComments = step.comments ?? [];
  const paddedIdx = String(index).padStart(2, "0");

  return (
    <article
      data-wm-step
      className="wm-window-white overflow-hidden ui-transition hover:shadow-[4px_4px_0_var(--wm-shadow)]"
    >
      {/* Retro OS Step Header Bar */}
      <div className="wm-window-bar font-mono-tech flex items-center justify-between gap-3 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider">
        <h3 className="min-w-0 truncate">
          {paddedIdx}. {step.title}
        </h3>
        <span className="flex items-center gap-2 shrink-0">
          <span>
            {isCompleted
              ? `${completedCount}/${totalResources} DONE ✓`
              : canTrackProgress && totalResources > 0
                ? `${completedCount}/${totalResources} DONE`
                : `${totalResources} RES`}
          </span>
          <span aria-hidden className="hidden sm:inline-flex items-center gap-0.5">
            <span className="wm-win-dot">_</span>
            <span className="wm-win-dot">□</span>
          </span>
        </span>
      </div>

      {/* Step Body */}
      <div className="p-3 sm:p-4 space-y-3">
        {step.description && (
          <p className="text-xs sm:text-sm text-[var(--wm-ink-muted)]">
            {step.description}
          </p>
        )}

        {/* Resources */}
        {step.resources.length > 0 && (
          <ul className="space-y-2">
            {step.resources.map((res) => {
              const checked = completedResources.includes(res.id);

              return (
                <li
                  key={res.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border border-[var(--wm-border-soft)] bg-[var(--wm-surface-alt)] px-3 py-2.5 hover:border-[var(--wm-cobalt-mid)] hover:bg-[var(--wm-surface)] transition"
                >
                  <div className="flex items-start gap-2.5 min-w-0 flex-1">
                    {canTrackProgress && (
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => onToggleResource(res.id)}
                        aria-label={`Mark ${res.title} completed`}
                        className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-[var(--wm-accent-mid)]"
                      />
                    )}

                    <div className="flex flex-col gap-1 min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`font-mono-tech px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider shrink-0 ${
                            RESOURCE_TYPE_STYLES[res.type] ?? "wm-badge-neutral"
                          }`}
                        >
                          {res.type}
                        </span>

                        {res.isFree === true && (
                          <span className="wm-badge-accent font-mono-tech px-1.5 py-0.5 text-[9px] font-bold uppercase shrink-0">
                            Free
                          </span>
                        )}

                        {res.isFree === false && (
                          <span className="wm-badge-amber font-mono-tech px-1.5 py-0.5 text-[9px] font-bold uppercase shrink-0">
                            Paid
                          </span>
                        )}

                        {(res.openFlagCount ?? 0) > 0 && (
                          <span className="wm-badge-danger font-mono-tech px-1.5 py-0.5 text-[9px] font-bold uppercase shrink-0">
                            Flagged ({res.openFlagCount})
                          </span>
                        )}

                        {isSafeHttpUrl(res.url) ? (
                          <a
                            href={res.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-sm font-medium text-[var(--wm-ink)] hover:text-[var(--wm-cobalt-mid)] hover:underline break-words"
                          >
                            {res.title}
                          </a>
                        ) : (
                          <span
                            title="Unsafe link blocked"
                            className="text-sm text-[var(--wm-ink-subtle)] line-through break-words"
                          >
                            {res.title}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0 self-end sm:self-center">
                    <UpvoteButton
                      targetType="resource"
                      targetId={`${roadmapId}:${res.id}`}
                      initialCount={res.upvoteCount ?? 0}
                      initialVoted={Boolean(res.userVoted)}
                      canVote={Boolean(currentUserId)}
                      revalidateSlug={roadmapSlug}
                      label={`Upvote ${res.title}`}
                    />
                    <ResourceFlagButton
                      roadmapId={roadmapId}
                      stepId={step.id}
                      resourceId={res.id}
                      canFlag={Boolean(currentUserId)}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Diagonal Hatch Step-Discussion Footer */}
      <details className="border-t-[1.5px] border-[var(--wm-border)]">
        <summary className="wm-hatch font-mono-tech cursor-pointer px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider hover:opacity-90">
          Step discussion ({stepComments.length})
        </summary>
        <div className="border-t border-dashed border-[var(--wm-border-soft)] bg-[var(--wm-surface)] p-3 sm:p-4">
          <CommentThread
            roadmapId={roadmapId}
            roadmapSlug={roadmapSlug}
            targetType="step"
            targetId={step.id}
            comments={stepComments}
            currentUserId={currentUserId}
            canModerate={canModerate}
            compact
          />
        </div>
      </details>
    </article>
  );
}
