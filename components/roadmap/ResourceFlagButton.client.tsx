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
        className="font-mono-tech text-[11px] text-[var(--wm-ink-muted)] hover:text-[var(--wm-amber-ink)] hover:underline transition"
      >
        {done ? "Flagged" : "Flag"}
      </button>

      {open && (
        <form
          onSubmit={handleSubmit}
          className="wm-window-white mt-2 space-y-2 p-3 max-w-xs"
        >
          <p className="font-mono-tech text-[10px] font-bold uppercase tracking-wider text-[var(--wm-ink)]">
            Flag resource
          </p>

          <select
            name="reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            aria-label="Flag reason"
            className="wm-input w-full px-2 py-1 text-xs"
          >
            <option value="broken_link">Broken link</option>
            <option value="outdated">Outdated content</option>
            <option value="duplicate">Duplicate resource</option>
            <option value="other">Other</option>
          </select>

          <input
            name="note"
            aria-label="Flag note"
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={500}
            placeholder="Optional note for moderators..."
            className="wm-input w-full px-2 py-1 text-xs"
          />

          {error && (
            <p className="text-[11px] text-[var(--wm-danger-ink)]">{error}</p>
          )}

          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={submitting}
              className="wm-btn-primary font-mono-tech px-2.5 py-1 text-[10px] font-bold uppercase disabled:opacity-60"
            >
              {submitting ? "Sending..." : "Submit flag"}
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="wm-btn-chrome font-mono-tech px-2 py-1 text-[10px] uppercase"
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
