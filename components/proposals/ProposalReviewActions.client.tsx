"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  approveChangeProposal,
  rebaseChangeProposal,
  rejectChangeProposal,
  withdrawChangeProposal,
} from "../../actions/proposals";

interface ProposalReviewActionsProps {
  proposalId: string;
  status: string;
  canModerate: boolean;
  isAuthor: boolean;
  conflictReason: string | null;
}

export default function ProposalReviewActions({
  proposalId,
  status,
  canModerate,
  isAuthor,
  conflictReason,
}: ProposalReviewActionsProps) {
  const router = useRouter();
  const [reviewNote, setReviewNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (status !== "open") {
    return null;
  }

  async function handleApprove() {
    setError(null);
    setMessage(null);
    setBusy(true);
    const fd = new FormData();
    fd.set("proposalId", proposalId);
    fd.set("reviewNote", reviewNote);
    const res = await approveChangeProposal(fd);
    setBusy(false);

    if (!res.ok) {
      setError(res.error ?? "Failed to merge proposal");
      return;
    }

    setMessage("Proposal approved and merged into the roadmap.");
    router.refresh();
  }

  async function handleReject() {
    setError(null);
    setMessage(null);
    setBusy(true);
    const fd = new FormData();
    fd.set("proposalId", proposalId);
    fd.set("reviewNote", reviewNote);
    const res = await rejectChangeProposal(fd);
    setBusy(false);

    if (!res.ok) {
      setError(res.error ?? "Failed to reject proposal");
      return;
    }

    setMessage("Proposal rejected.");
    router.refresh();
  }

  async function handleRebase() {
    setError(null);
    setMessage(null);
    setBusy(true);
    const fd = new FormData();
    fd.set("proposalId", proposalId);
    const res = await rebaseChangeProposal(fd);
    setBusy(false);

    if (!res.ok) {
      setError(res.error ?? "Could not refresh proposal");
      return;
    }

    setMessage("Proposal refreshed to the latest roadmap version.");
    router.refresh();
  }

  async function handleWithdraw() {
    setError(null);
    setMessage(null);
    setBusy(true);
    const fd = new FormData();
    fd.set("proposalId", proposalId);
    const res = await withdrawChangeProposal(fd);
    setBusy(false);

    if (!res.ok) {
      setError(res.error ?? "Failed to withdraw proposal");
      return;
    }

    router.refresh();
  }

  return (
    <section className="wm-window-white p-4 space-y-4">
      {conflictReason && (
        <div className="wm-badge-amber p-3.5 text-xs space-y-2">
          <p className="font-mono-tech font-bold uppercase">
            Merge blocked: target changed
          </p>
          <p>{conflictReason}</p>
          {(isAuthor || canModerate) && (
            <button
              type="button"
              onClick={handleRebase}
              disabled={busy}
              className="wm-btn-chrome font-mono-tech px-3 py-1.5 text-[10px] font-bold uppercase disabled:opacity-60"
            >
              {busy ? "Refreshing..." : "Refresh to latest version"}
            </button>
          )}
        </div>
      )}

      {error && (
        <p className="wm-badge-danger px-3 py-2 text-xs">
          {error}
        </p>
      )}
      {message && (
        <p className="wm-badge-accent px-3 py-2 text-xs">
          {message}
        </p>
      )}

      {canModerate && (
        <div className="space-y-3">
          <h2 className="font-mono-tech text-[11px] font-bold uppercase tracking-wider text-[var(--wm-ink)]">
            :: Moderator Review
          </h2>

          <div className="space-y-1">
            <label
              htmlFor="review-note"
              className="font-mono-tech text-[11px] font-bold uppercase tracking-wider text-[var(--wm-ink-muted)]"
            >
              Review note (optional)
            </label>
            <textarea
              id="review-note"
              rows={2}
              value={reviewNote}
              onChange={(e) => setReviewNote(e.target.value)}
              maxLength={500}
              placeholder="Optional note explaining approval or rejection..."
              className="wm-input w-full px-3 py-2 text-sm"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleApprove}
              disabled={busy || Boolean(conflictReason)}
              className="wm-btn-primary font-mono-tech px-4 py-2 text-[11px] font-bold uppercase tracking-wider disabled:opacity-50"
            >
              {busy ? "Merging..." : "Approve & Merge"}
            </button>

            <button
              type="button"
              onClick={handleReject}
              disabled={busy}
              className="wm-btn-chrome font-mono-tech px-4 py-2 text-[11px] font-bold uppercase tracking-wider text-[var(--wm-danger-ink)] disabled:opacity-50"
            >
              Reject
            </button>
          </div>
        </div>
      )}

      {isAuthor && (
        <div className="pt-2.5 border-t border-dashed border-[var(--wm-border-soft)] flex items-center justify-between gap-3">
          <span className="text-xs text-[var(--wm-ink-muted)]">
            You authored this proposal.
          </span>
          <button
            type="button"
            onClick={handleWithdraw}
            disabled={busy}
            className="font-mono-tech text-[11px] font-semibold text-[var(--wm-danger-ink)] hover:underline disabled:opacity-50"
          >
            Withdraw proposal
          </button>
        </div>
      )}
    </section>
  );
}
