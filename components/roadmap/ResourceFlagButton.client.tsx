"use client";

import { useState } from "react";
import { flagResource } from "../../actions/flags";

interface ResourceFlagButtonProps {
  roadmapId: string;
  stepId: string;
  resourceId: string;
  canFlag: boolean;
}

export default function ResourceFlagButton({
  roadmapId,
  stepId,
  resourceId,
  canFlag,
}: ResourceFlagButtonProps) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("broken_link");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  if (!canFlag) return null;

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    const fd = new FormData();
    fd.set("roadmapId", roadmapId);
    fd.set("stepId", stepId);
    fd.set("resourceId", resourceId);
    fd.set("reason", reason);
    fd.set("note", note);

    const res = await flagResource(fd);
    setSubmitting(false);

    if (!res.ok) {
      setError(res.error ?? "Failed to flag resource");
      return;
    }

    setDone(true);
    setOpen(false);
    setNote("");
  }

  return (
    <div className="inline-block">
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v);
          setError(null);
        }}
        className="text-[11px] text-neutral-500 hover:text-amber-400 transition"
      >
        {done ? "Flagged" : "Flag"}
      </button>

      {open && (
        <form
          onSubmit={handleSubmit}
          className="mt-2 space-y-2 rounded-lg border border-neutral-800 bg-neutral-950 p-3 max-w-xs"
        >
          <p className="text-xs font-medium text-neutral-300">Flag resource</p>

          <select
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            aria-label="Flag reason"
            className="w-full rounded border border-neutral-800 bg-neutral-900 px-2 py-1 text-xs text-neutral-100"
          >
            <option value="broken_link">Broken link</option>
            <option value="outdated">Outdated content</option>
            <option value="duplicate">Duplicate resource</option>
            <option value="other">Other</option>
          </select>

          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={500}
            placeholder="Optional note for moderators..."
            className="w-full rounded border border-neutral-800 bg-neutral-900 px-2 py-1 text-xs text-neutral-100"
          />

          {error && <p className="text-[11px] text-red-400">{error}</p>}

          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={submitting}
              className="rounded bg-neutral-200 px-2.5 py-1 text-xs font-medium text-neutral-900 hover:bg-white transition disabled:opacity-60"
            >
              {submitting ? "Sending..." : "Submit flag"}
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-xs text-neutral-400 hover:text-neutral-200"
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
