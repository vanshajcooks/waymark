"use client";

import Link from "next/link";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="wm-window-white mx-auto max-w-lg overflow-hidden">
      <div className="wm-window-bar font-mono-tech flex items-center justify-between px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider">
        <span>↙ System Notice · Error</span>
        <span aria-hidden className="flex items-center gap-1">
          <span className="wm-win-dot">×</span>
        </span>
      </div>
      <div className="p-5 space-y-4">
        <h2 className="text-base font-bold text-[var(--wm-ink)]">
          Something went wrong
        </h2>
        <p className="wm-badge-danger px-3 py-2 text-xs">
          {error.message || "An unexpected error occurred."}
        </p>
        {error.digest && (
          <p className="font-mono-tech text-[10px] text-[var(--wm-ink-muted)]">
            Error ID: {error.digest}
          </p>
        )}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => reset()}
            className="wm-btn-primary font-mono-tech px-3 py-1.5 text-[11px] font-bold uppercase"
          >
            Try again
          </button>
          <Link
            href="/roadmaps"
            className="wm-btn-chrome font-mono-tech px-3 py-1.5 text-[11px] font-bold uppercase"
          >
            Back to Roadmaps
          </Link>
        </div>
      </div>
    </div>
  );
}
