"use client";

import { useState } from "react";
import { motion } from "framer-motion";

const TILES = [
  { bg: "bg-[var(--wm-cobalt-mid)]", symbol: "*", text: "text-[var(--wm-cobalt-ink)]" },
  { bg: "bg-[var(--wm-surface)]", symbol: "", text: "" },
  { bg: "bg-[var(--wm-cobalt-top)]", symbol: "", text: "" },
  { bg: "bg-[var(--wm-surface-alt)]", symbol: "↗", text: "text-[var(--wm-ink-muted)]" },
  { bg: "bg-[var(--wm-cobalt-bot)]", symbol: "", text: "" },
  { bg: "bg-[var(--wm-surface)]", symbol: "", text: "" },
  { bg: "bg-[var(--wm-accent-top)]", symbol: "", text: "" },
  { bg: "bg-[var(--wm-accent-mid)]", symbol: "", text: "" },
  { bg: "bg-[var(--wm-accent-bot)]", symbol: "*", text: "text-[var(--wm-accent-ink)]" },
];

export default function ModularTileGrid() {
  const [pulseIdx, setPulseIdx] = useState<number | null>(null);

  return (
    <div aria-hidden="true" className="hidden md:grid grid-cols-3 gap-1">
      {TILES.map((tile, idx) => (
        <motion.button
          key={idx}
          type="button"
          tabIndex={-1}
          onClick={() => {
            setPulseIdx(idx);
            window.setTimeout(() => setPulseIdx(null), 350);
          }}
          whileHover={{ scale: 1.07, zIndex: 10 }}
          whileTap={{ scale: 0.92 }}
          animate={
            pulseIdx === idx
              ? { scale: [1, 1.14, 1], rotate: [0, 8, 0] }
              : { scale: 1, rotate: 0 }
          }
          transition={{ type: "spring", stiffness: 420, damping: 22 }}
          className={`grid place-items-center border-[1.5px] border-[var(--wm-border)] text-xs font-bold shadow-[2px_2px_0_var(--wm-shadow-soft)] ${tile.bg} ${tile.text}`}
        >
          {tile.symbol}
        </motion.button>
      ))}
    </div>
  );
}
