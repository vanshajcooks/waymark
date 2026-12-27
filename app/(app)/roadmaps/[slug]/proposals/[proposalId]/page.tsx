import Link from "next/link";
import { notFound } from "next/navigation";
import dbConnect from "../../../../../../lib/db";
import Roadmap from "../../../../../../models/Roadmap";
import ChangeProposal from "../../../../../../models/ChangeProposal";
import User from "../../../../../../models/User";
import Vote from "../../../../../../models/Vote";
import { getAuthenticatedDbUser } from "../../../../../../lib/auth-guards";
import {
  canModerateRoadmap,
  canViewRoadmap,
} from "../../../../../../lib/permissions";
import { isSafeHttpUrl, isValidObjectId } from "../../../../../../lib/validation";
import { PROPOSAL_OPERATION_LABELS } from "../../../../../../lib/constants";
import { checkProposalConflict } from "../../../../../../lib/proposal-merge";
import UpvoteButton from "../../../../../../components/votes/UpvoteButton.client";
import ProposalReviewActions from "../../../../../../components/proposals/ProposalReviewActions.client";
import CommentThread from "../../../../../../components/comments/CommentThread.client";
import ReportButton from "../../../../../../components/reports/ReportButton.client";
import { loadSerializedComments } from "../../../../../../lib/comments-query";

interface ProposalDetailProps {
  params: Promise<{ slug: string; proposalId: string }>;
}

export default async function ProposalDetailPage({
  params,
}: ProposalDetailProps) {
  const [{ slug, proposalId }, user] = await Promise.all([
    params,
    getAuthenticatedDbUser(),
  ]);

  if (!isValidObjectId(proposalId)) {
    notFound();
  }

  await dbConnect();

  const roadmap = await Roadmap.findOne({ slug }).lean();
  if (!roadmap || !canViewRoadmap(user, roadmap)) {
    notFound();
  }

  const proposal = await ChangeProposal.findOne({
    _id: proposalId,
    roadmapId: roadmap._id,
  }).lean();

  if (!proposal) {
    notFound();
  }

  const [authorDoc, reviewerDoc, existingVote, proposalComments] =
    await Promise.all([
      User.findById(proposal.authorId).select("username").lean(),
      proposal.reviewedBy
        ? User.findById(proposal.reviewedBy).select("username").lean()
        : null,
      user
        ? Vote.exists({
            userId: user.id,
            targetType: "proposal",
            targetId: proposal._id.toString(),
          })
        : null,
      loadSerializedComments({
        roadmapId: roadmap._id.toString(),
        targetTypes: ["proposal"],
        targetIds: [proposal._id.toString()],
        currentUserId: user?.id ?? null,
      }),
    ]);

  const conflictCheck =
    proposal.status === "open"
      ? checkProposalConflict(roadmap, proposal)
      : { ok: true as const };

  const conflictReason = !conflictCheck.ok ? conflictCheck.reason : null;

  const targetStep = proposal.operation.stepId
    ? (roadmap.steps ?? []).find(
        (s) =>
          s.id === proposal.operation.stepId ||
          s._id?.toString() === proposal.operation.stepId
      )
    : undefined;

  const targetResource =
    targetStep && proposal.operation.resourceId
      ? (targetStep.resources ?? []).find(
          (r) =>
            r.id === proposal.operation.resourceId ||
            r._id?.toString() === proposal.operation.resourceId
        )
      : undefined;

  const canModerate = canModerateRoadmap(user, roadmap);
  const isAuthor = Boolean(user && proposal.authorId.toString() === user.id);
  const op = proposal.operation;

  return (
    <div className="space-y-5 max-w-3xl">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <Link
          href={`/roadmaps/${roadmap.slug}/proposals`}
          className="font-mono-tech text-xs font-bold text-[var(--wm-cobalt-soft-ink)] hover:underline"
        >
          ← Back to Proposals
        </Link>
        <Link
          href={`/roadmaps/${roadmap.slug}`}
          className="wm-btn-chrome font-mono-tech px-2.5 py-1 text-[10px] font-bold uppercase"
        >
          View roadmap
        </Link>
      </div>

      <header className="wm-window-white overflow-hidden">
        <div className="wm-window-bar font-mono-tech flex items-center justify-between px-3 py-1 text-[10px] font-bold uppercase tracking-widest">
          <span>PROPOSAL // BASE v{proposal.baseRoadmapVersion}</span>
          <span aria-hidden className="flex items-center gap-1">
            <span className="wm-win-dot">_</span>
            <span className="wm-win-dot">□</span>
          </span>
        </div>
        <div className="wm-halftone p-4">
          <div className="wm-surface flex items-start justify-between gap-4 flex-wrap p-3.5">
            <div className="space-y-2 min-w-0 flex-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="wm-badge-cobalt font-mono-tech px-1.5 py-0.5 text-[9px] font-bold uppercase">
                  {PROPOSAL_OPERATION_LABELS[op.type] ?? op.type}
                </span>
                <span
                  className={`font-mono-tech px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                    proposal.status === "approved"
                      ? "wm-badge-accent"
                      : proposal.status === "rejected"
                        ? "wm-badge-danger"
                        : "wm-badge-amber"
                  }`}
                >
                  {proposal.status}
                </span>
                <span className="font-mono-tech text-[10px] text-[var(--wm-ink-muted)]">
                  Base v{proposal.baseRoadmapVersion}
                </span>
              </div>

              <h1 className="h2 break-words">{proposal.title}</h1>

              <p className="font-mono-tech text-[11px] text-[var(--wm-ink-muted)]">
                Proposed by{" "}
                <Link
                  href={`/u/${authorDoc?.username ?? "user"}`}
                  className="font-bold text-[var(--wm-cobalt-soft-ink)] hover:underline"
                >
                  @{authorDoc?.username ?? "user"}
                </Link>{" "}
                on {new Date(proposal.createdAt).toLocaleDateString("en-US")}
              </p>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <UpvoteButton
                targetType="proposal"
                targetId={proposal._id.toString()}
                initialCount={proposal.upvoteCount ?? 0}
                initialVoted={Boolean(existingVote)}
                canVote={Boolean(user)}
                revalidateSlug={roadmap.slug}
                label="Upvote proposal"
              />
              {!isAuthor && (
                <ReportButton
                  targetType="proposal"
                  targetId={proposal._id.toString()}
                  canReport={Boolean(user)}
                />
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Rationale */}
      <section className="wm-dashed-box p-4 space-y-2">
        <h2 className="font-mono-tech text-[10px] font-bold uppercase tracking-widest text-[var(--wm-ink-muted)]">
          :: Rationale
        </h2>
        <p className="text-sm text-[var(--wm-ink)] whitespace-pre-wrap break-words">
          {proposal.reason}
        </p>
      </section>

      {/* Proposed Change Details */}
      <section className="wm-window-white overflow-hidden">
        <div className="wm-window-bar font-mono-tech px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider">
          ↙ Proposed Change Payload
        </div>

        <dl className="p-4 grid gap-3 text-sm">
          {targetStep && (
            <div>
              <dt className="font-mono-tech text-[10px] font-bold uppercase text-[var(--wm-ink-muted)]">
                Target Step
              </dt>
              <dd className="font-medium text-[var(--wm-ink)]">
                {targetStep.title}
              </dd>
            </div>
          )}

          {targetResource && (
            <div>
              <dt className="font-mono-tech text-[10px] font-bold uppercase text-[var(--wm-ink-muted)]">
                Current Resource
              </dt>
              <dd className="text-[var(--wm-ink-muted)]">
                {targetResource.title}
              </dd>
            </div>
          )}

          {op.payload?.title && (
            <div>
              <dt className="font-mono-tech text-[10px] font-bold uppercase text-[var(--wm-ink-muted)]">
                New Title
              </dt>
              <dd className="font-semibold text-[var(--wm-ink)]">
                {op.payload.title}
              </dd>
            </div>
          )}

          {op.payload?.description && (
            <div>
              <dt className="font-mono-tech text-[10px] font-bold uppercase text-[var(--wm-ink-muted)]">
                Description
              </dt>
              <dd className="text-[var(--wm-ink)] whitespace-pre-wrap">
                {op.payload.description}
              </dd>
            </div>
          )}

          {op.payload?.url && (
            <div>
              <dt className="font-mono-tech text-[10px] font-bold uppercase text-[var(--wm-ink-muted)]">
                URL
              </dt>
              <dd className="break-all">
                {isSafeHttpUrl(op.payload.url) ? (
                  <a
                    href={op.payload.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[var(--wm-cobalt-soft-ink)] underline underline-offset-4 hover:opacity-80"
                  >
                    {op.payload.url}
                  </a>
                ) : (
                  <span className="text-[var(--wm-ink-subtle)] line-through">
                    {op.payload.url}
                  </span>
                )}
              </dd>
            </div>
          )}

          {op.payload?.resourceType && (
            <div>
              <dt className="font-mono-tech text-[10px] font-bold uppercase text-[var(--wm-ink-muted)]">
                Resource Type
              </dt>
              <dd className="font-mono-tech uppercase text-xs font-bold text-[var(--wm-ink)]">
                {op.payload.resourceType}
              </dd>
            </div>
          )}

          {typeof op.payload?.isFree === "boolean" && (
            <div>
              <dt className="font-mono-tech text-[10px] font-bold uppercase text-[var(--wm-ink-muted)]">
                Cost
              </dt>
              <dd className="font-mono-tech text-xs font-bold text-[var(--wm-ink)]">
                {op.payload.isFree ? "Free" : "Paid"}
              </dd>
            </div>
          )}

          {op.type === "reorder_steps" &&
            Array.isArray(op.orderedStepIds) && (
              <div>
                <dt className="font-mono-tech text-[10px] font-bold uppercase text-[var(--wm-ink-muted)]">
                  Proposed Order
                </dt>
                <dd className="mt-1 space-y-1">
                  {op.orderedStepIds.map((id, i) => {
                    const step = (roadmap.steps ?? []).find(
                      (s) => s.id === id || s._id?.toString() === id
                    );
                    return (
                      <div key={id} className="text-xs text-[var(--wm-ink)]">
                        {i + 1}. {step?.title ?? id}
                      </div>
                    );
                  })}
                </dd>
              </div>
            )}
        </dl>
      </section>

      {/* Review Outcome */}
      {proposal.status !== "open" && (reviewerDoc || proposal.reviewNote) && (
        <section className="wm-teal-card p-4 space-y-1.5">
          <h2 className="font-mono-tech text-[10px] font-bold uppercase tracking-widest text-[var(--wm-ink)]">
            :: Review Decision
          </h2>
          {reviewerDoc && (
            <p className="font-mono-tech text-xs text-[var(--wm-ink-muted)]">
              {proposal.status === "approved"
                ? "Approved"
                : proposal.status === "rejected"
                  ? "Rejected"
                  : "Reviewed"}{" "}
              by{" "}
              <Link
                href={`/u/${reviewerDoc.username}`}
                className="font-bold text-[var(--wm-cobalt-soft-ink)] underline"
              >
                @{reviewerDoc.username}
              </Link>
              {proposal.reviewedAt
                ? ` on ${new Date(proposal.reviewedAt).toLocaleDateString("en-US")}`
                : ""}
            </p>
          )}
          {proposal.reviewNote && (
            <p className="wm-surface-flat p-2.5 text-sm whitespace-pre-wrap">
              {proposal.reviewNote}
            </p>
          )}
        </section>
      )}

      <ProposalReviewActions
        proposalId={proposal._id.toString()}
        status={proposal.status}
        canModerate={canModerate}
        isAuthor={isAuthor}
        conflictReason={conflictReason}
      />

      {/* Proposal Discussion */}
      <section className="wm-dashed-box p-4 space-y-3">
        <h2 className="font-mono-tech border-b border-dashed border-[var(--wm-border-soft)] pb-2 text-[11px] font-bold uppercase tracking-widest text-[var(--wm-ink)]">
          :: Discussion
        </h2>
        <CommentThread
          roadmapId={roadmap._id.toString()}
          roadmapSlug={roadmap.slug}
          targetType="proposal"
          targetId={proposal._id.toString()}
          comments={proposalComments}
          currentUserId={user?.id ?? null}
          canModerate={canModerate}
        />
      </section>
    </div>
  );
}
