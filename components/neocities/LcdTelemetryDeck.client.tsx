"use client";

import { motion } from "framer-motion";

interface LcdTelemetryDeckProps {
  roadmapsCount: number;
  openProposalsCount: number;
  resourcesCount: number;
}

function padOdometer(n: number, digits = 4): string {
  return String(Math.max(0, n)).padStart(digits, "0");
}

const WAVE_PATH =
  "M 0 17 Q 12.5 5, 25 17 T 50 17 T 75 17 T 100 17 T 125 17 T 150 17 T 175 17 T 200 17 T 225 17 T 250 17";

/**
 * Softsignal-inspired Phosphor LCD Oscilloscope + Classic Digital Odometer Deck.
 */
export default function LcdTelemetryDeck({
  roadmapsCount,
  openProposalsCount,
  resourcesCount,
}: LcdTelemetryDeckProps) {
  return (
    <div className="wm-teal-card hidden lg:block p-3 space-y-2.5">
      <div className="font-mono-tech flex items-center justify-between border-b border-dashed border-[var(--wm-border-soft)] pb-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--wm-ink)]">
        <span className="inline-flex items-center gap-1.5">
          <span
            aria-hidden
            className="inline-block h-2 w-2 rounded-full bg-[var(--wm-accent-top)] shadow-[0_0_6px_var(--wm-accent-top)]"
          />
          Signal Deck
        </span>
        <span className="text-[var(--wm-ink-muted)]">[03]</span>
      </div>

      {/* Phosphor LCD Oscilloscope */}
      <div className="wm-lcd relative h-14 overflow-hidden px-2 py-1.5">
        <div className="font-mono-tech flex items-center justify-between text-[8px] uppercase tracking-widest opacity-80">
          <span>CH-01 // ATLAS</span>
          <span>SYNC OK</span>
        </div>
        <svg
          aria-hidden="true"
          viewBox="0 0 200 34"
          className="mt-1 h-7 w-full overflow-hidden"
          preserveAspectRatio="none"
        >
          <motion.g
            animate={{ x: [0, -50] }}
            transition={{
              duration: 2.8,
              repeat: Infinity,
              ease: "linear",
            }}
          >
            <path
              d={WAVE_PATH}
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
            />
          </motion.g>
        </svg>
      </div>

      {/* Digital Odometer Telemetry */}
      <dl className="space-y-1.5 text-[11px]">
        <div className="flex items-center justify-between gap-2">
          <dt className="font-mono-tech text-[10px] uppercase text-[var(--wm-ink-muted)]">
            Roadmaps
          </dt>
          <dd className="wm-odometer px-1.5 py-0.5 text-[10px] font-bold">
            {padOdometer(roadmapsCount, 4)}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-2">
          <dt className="font-mono-tech text-[10px] uppercase text-[var(--wm-ink-muted)]">
            Resources
          </dt>
          <dd className="wm-odometer px-1.5 py-0.5 text-[10px] font-bold">
            {padOdometer(resourcesCount, 4)}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-2">
          <dt className="font-mono-tech text-[10px] uppercase text-[var(--wm-ink-muted)]">
            Proposals
          </dt>
          <dd className="wm-odometer px-1.5 py-0.5 text-[10px] font-bold">
            {padOdometer(openProposalsCount, 4)}
          </dd>
        </div>
      </dl>
    </div>
  );
}
