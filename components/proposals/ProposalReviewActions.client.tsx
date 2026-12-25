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
    <section className="space-y-4 rounded-xl border border-neutral-800 bg-neutral-900/60 p-5">
      {conflictReason && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-200 space-y-2">
          <p className="font-medium text-amber-300">Merge blocked — target changed</p>
          <p>{conflictReason}</p>
          {(isAuthor || canModerate) && (
            <button
              type="button"
              onClick={handleRebase}
              disabled={busy}
              className="rounded border border-amber-400/40 bg-amber-500/20 px-3 py-1.5 text-xs font-medium text-amber-100 hover:bg-amber-500/30 transition disabled:opacity-60"
            >
              {busy ? "Refreshing..." : "Refresh to latest version"}
            </button>
          )}
        </div>
      )}

      {error && (
        <p className="rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
          {error}
        </p>
      )}
      {message && (
        <p className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
          {message}
        </p>
      )}

      {canModerate && (
        <div className="space-y-3">
          <h2 className="text-sm font-medium text-neutral-200">
            Moderator review
          </h2>

          <div className="space-y-1">
            <label htmlFor="review-note" className="text-xs text-neutral-400">
              Review note (optional)
            </label>
            <textarea
              id="review-note"
              rows={2}
              value={reviewNote}
              onChange={(e) => setReviewNote(e.target.value)}
              maxLength={500}
              placeholder="Optional note explaining approval or rejection..."
              className="w-full rounded-md border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm text-neutral-100 focus:outline-none focus:border-neutral-600"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleApprove}
              disabled={busy || Boolean(conflictReason)}
              className="rounded-md bg-neutral-200 px-4 py-2 text-xs font-medium text-neutral-900 hover:bg-white transition disabled:opacity-50"
            >
              {busy ? "Merging..." : "Approve & Merge"}
            </button>

            <button
              type="button"
              onClick={handleReject}
              disabled={busy}
              className="rounded-md border border-neutral-700 bg-neutral-950 px-4 py-2 text-xs font-medium text-neutral-300 hover:border-red-500/40 hover:text-red-300 transition disabled:opacity-50"
            >
              Reject
            </button>
          </div>
        </div>
      )}

      {isAuthor && (
        <div className="pt-2 border-t border-neutral-800 flex items-center justify-between gap-3">
          <span className="text-xs text-neutral-500">
            You authored this proposal.
          </span>
          <button
            type="button"
            onClick={handleWithdraw}
            disabled={busy}
            className="text-xs text-neutral-400 hover:text-red-400 transition disabled:opacity-50"
          >
            Withdraw proposal
          </button>
        </div>
      )}
    </section>
  );
}
