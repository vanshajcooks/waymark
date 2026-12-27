"use client";

import { motion } from "framer-motion";

/**
 * Segmented Retro OS Progress Bar (inspired by classic OS loading dialogs)
 * with smooth Framer Motion spring animation.
 */
export default function AnimatedProgressBar({
  percent,
  heightClass = "h-3",
}: {
  percent: number;
  heightClass?: string;
}) {
  const clamped = Math.max(0, Math.min(100, percent));

  return (
    <div
      className={`wm-progress-track relative ${heightClass} w-full overflow-hidden p-[1px]`}
    >
      <motion.div
        className="wm-progress-fill relative h-full"
        initial={false}
        animate={{ width: `${clamped}%` }}
        transition={{ type: "spring", stiffness: 220, damping: 26 }}
        style={{
          backgroundImage:
            "repeating-linear-gradient(90deg, var(--wm-accent-top) 0px, var(--wm-accent-bot) 8px, transparent 8px, transparent 10px)",
        }}
      />
    </div>
  );
}
