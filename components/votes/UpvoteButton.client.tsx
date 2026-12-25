"use client";

import { useState, useTransition } from "react";
import { toggleVote } from "../../actions/votes";
import type { VoteTargetType } from "../../models/Vote";

interface UpvoteButtonProps {
  targetType: VoteTargetType;
  targetId: string;
  initialCount: number;
  initialVoted: boolean;
  canVote: boolean;
  revalidateSlug?: string;
  label?: string;
}

export default function UpvoteButton({
  targetType,
  targetId,
  initialCount,
  initialVoted,
  canVote,
  revalidateSlug,
  label = "Upvote",
}: UpvoteButtonProps) {
  const [voted, setVoted] = useState(initialVoted);
  const [count, setCount] = useState(initialCount);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleClick() {
    if (!canVote) {
      window.location.href = "/login";
      return;
    }

    setError(null);
    const nextVoted = !voted;
    const nextCount = Math.max(0, count + (nextVoted ? 1 : -1));
    setVoted(nextVoted);
    setCount(nextCount);

    startTransition(async () => {
      const res = await toggleVote(targetType, targetId, revalidateSlug);
      if (!res.ok) {
        setVoted(voted);
        setCount(count);
        setError(res.error ?? "Failed to vote");
      }
    });
  }

  return (
    <div className="inline-flex flex-col items-start gap-1">
      <button
        type="button"
        onClick={handleClick}
        disabled={isPending}
        aria-pressed={voted}
        aria-label={label}
        className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition disabled:opacity-60 ${
          voted
            ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
            : "border-neutral-700 bg-neutral-900 text-neutral-300 hover:border-neutral-600 hover:text-white"
        }`}
      >
        <span aria-hidden>▲</span>
        <span>{count}</span>
      </button>
      {error && <span className="text-[11px] text-red-400">{error}</span>}
    </div>
  );
}
