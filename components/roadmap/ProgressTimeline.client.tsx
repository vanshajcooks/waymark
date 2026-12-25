"use client";

import { useOptimistic, startTransition } from "react";

import AnimatedTimeline from "./AnimatedTimeline";
import Timeline from "./Timeline";
import TimelineItem from "./TimelineItem";
import { toggleResourceCompletion } from "../../actions/progress";
import type { ResourceType } from "../../lib/constants";
import type { SerializedComment } from "../comments/CommentThread.client";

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

interface ProgressTimelineProps {
  roadmapId: string;
  roadmapSlug: string;
  steps: Step[];
  completedResources: string[];
  canTrackProgress?: boolean;
  currentUserId?: string | null;
  canModerate?: boolean;
}

export default function ProgressTimeline({
  roadmapId,
  roadmapSlug,
  steps,
  completedResources,
  canTrackProgress = false,
  currentUserId = null,
  canModerate = false,
}: ProgressTimelineProps) {
  const [optimisticCompletedResources, toggleOptimisticResource] =
    useOptimistic(completedResources, (state: string[], resourceId: string) =>
      state.includes(resourceId)
        ? state.filter((id) => id !== resourceId)
        : [...state, resourceId]
    );

  async function onToggleResource(resourceId: string) {
    if (!canTrackProgress) return;

    startTransition(() => {
      toggleOptimisticResource(resourceId);
    });

    const result = await toggleResourceCompletion(roadmapId, resourceId);

    if (!result?.ok) {
      startTransition(() => {
        toggleOptimisticResource(resourceId);
      });
    }
  }

  return (
    <AnimatedTimeline>
      <Timeline>
        {steps.map((step, index) => (
          <TimelineItem
            key={step.id}
            roadmapId={roadmapId}
            roadmapSlug={roadmapSlug}
            step={step}
            index={index + 1}
            completedResources={optimisticCompletedResources}
            canTrackProgress={canTrackProgress}
            currentUserId={currentUserId}
            canModerate={canModerate}
            onToggleResource={onToggleResource}
          />
        ))}
      </Timeline>
    </AnimatedTimeline>
  );
}
