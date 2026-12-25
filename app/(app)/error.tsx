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
    <div className="mx-auto max-w-lg rounded-xl border border-red-500/30 bg-neutral-900 p-6 space-y-4">
      <h2 className="text-lg font-semibold text-neutral-100">
        Something went wrong
      </h2>
      <p className="text-sm text-neutral-400">
        {error.message || "An unexpected error occurred."}
      </p>
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => reset()}
          className="rounded-md bg-neutral-200 px-3 py-1.5 text-xs font-medium text-neutral-900 hover:bg-white transition"
        >
          Try again
        </button>
        <Link
          href="/roadmaps"
          className="text-xs text-neutral-400 hover:text-neutral-200 transition"
        >
          Back to Roadmaps
        </Link>
      </div>
    </div>
  );
}
