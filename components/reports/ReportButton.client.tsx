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
        className="font-mono-tech text-[11px] text-[var(--wm-ink-muted)] hover:text-[var(--wm-danger-ink)] hover:underline transition"
      >
        {label}
      </button>

      {status && (
        <p className="mt-1 text-[11px] font-medium text-[var(--wm-accent-soft-ink)]">
          {status}
        </p>
      )}

      {open && (
        <form
          onSubmit={handleSubmit}
          className="wm-window-white mt-2 space-y-2 p-3 max-w-xs"
        >
          <p className="font-mono-tech text-[10px] font-bold uppercase tracking-wider text-[var(--wm-ink)]">
            Report {targetType}
          </p>

          <select
            name="reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            aria-label="Report reason"
            className="wm-input w-full px-2 py-1 text-xs"
          >
            <option value="spam">Spam</option>
            <option value="abuse">Abuse / Harassment</option>
            <option value="inappropriate">Inappropriate content</option>
            <option value="other">Other</option>
          </select>

          <textarea
            name="note"
            aria-label="Report details"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={2}
            maxLength={500}
            placeholder="Optional details..."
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
              {submitting ? "Sending..." : "Submit"}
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
