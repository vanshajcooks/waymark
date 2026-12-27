"use client";

import { useState, useTransition } from "react";
import { motion } from "framer-motion";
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
      <motion.button
        type="button"
        onClick={handleClick}
        disabled={isPending}
        aria-pressed={voted}
        aria-label={label}
        whileHover={{ y: -1 }}
        whileTap={{ scale: 0.94 }}
        transition={{ type: "spring", stiffness: 500, damping: 25 }}
        className={`font-mono-tech inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-bold transition disabled:opacity-60 ${
          voted ? "wm-btn-primary" : "wm-btn-chrome"
        }`}
      >
        <motion.span
          aria-hidden
          animate={voted ? { y: [0, -2, 0] } : { y: 0 }}
          transition={{ duration: 0.22 }}
        >
          ▲
        </motion.span>
        <span>{count}</span>
      </motion.button>
      {error && (
        <span className="text-[11px] text-[var(--wm-danger-ink)]">{error}</span>
      )}
    </div>
  );
}
