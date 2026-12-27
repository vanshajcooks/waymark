"use client";

import { motion } from "framer-motion";

export default function AnimatedProgressBar({
  percent,
  heightClass = "h-2.5",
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
            "repeating-linear-gradient(90deg, var(--wm-accent) 0px, var(--wm-accent) 8px, transparent 8px, transparent 10px)",
        }}
      />
    </div>
  );
}
