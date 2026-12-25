"use client";

import { useState } from "react";
import { submitReport } from "../../actions/reports";
import type { ReportTargetType } from "../../models/Report";

interface ReportButtonProps {
  targetType: ReportTargetType;
  targetId: string;
  canReport: boolean;
  label?: string;
}

export default function ReportButton({
  targetType,
  targetId,
  canReport,
  label = "Report",
}: ReportButtonProps) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("spam");
  const [note, setNote] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!canReport) return null;

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setStatus(null);
    setSubmitting(true);

    const fd = new FormData();
    fd.set("targetType", targetType);
    fd.set("targetId", targetId);
    fd.set("reason", reason);
    fd.set("note", note);

    const res = await submitReport(fd);
    setSubmitting(false);

    if (!res.ok) {
      setError(res.error ?? "Failed to submit report");
      return;
    }

    setStatus("Reported. Thanks for helping keep the community clean.");
    setNote("");
    setOpen(false);
  }

  return (
    <div className="inline-block">
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v);
          setError(null);
          setStatus(null);
        }}
        className="text-xs text-neutral-500 hover:text-red-400 transition"
      >
        {label}
      </button>

      {status && <p className="mt-1 text-[11px] text-emerald-400">{status}</p>}

      {open && (
        <form
          onSubmit={handleSubmit}
          className="mt-2 space-y-2 rounded-lg border border-neutral-800 bg-neutral-950 p-3 max-w-xs"
        >
          <p className="text-xs font-medium text-neutral-300">
            Report {targetType}
          </p>

          <select
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            aria-label="Report reason"
            className="w-full rounded border border-neutral-800 bg-neutral-900 px-2 py-1 text-xs text-neutral-100"
          >
            <option value="spam">Spam</option>
            <option value="abuse">Abuse / Harassment</option>
            <option value="inappropriate">Inappropriate content</option>
            <option value="other">Other</option>
          </select>

          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={2}
            maxLength={500}
            placeholder="Optional details..."
            className="w-full rounded border border-neutral-800 bg-neutral-900 px-2 py-1 text-xs text-neutral-100"
          />

          {error && <p className="text-[11px] text-red-400">{error}</p>}

          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={submitting}
              className="rounded bg-neutral-200 px-2.5 py-1 text-xs font-medium text-neutral-900 hover:bg-white transition disabled:opacity-60"
            >
              {submitting ? "Sending..." : "Submit"}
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
