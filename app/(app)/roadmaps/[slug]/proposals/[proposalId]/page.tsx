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
    <div className="space-y-8 max-w-3xl">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <Link
          href={`/roadmaps/${roadmap.slug}/proposals`}
          className="text-sm text-neutral-400 hover:text-neutral-200 transition"
        >
          ← Back to Proposals
        </Link>
        <Link
          href={`/roadmaps/${roadmap.slug}`}
          className="text-xs text-neutral-400 hover:text-neutral-200 transition"
        >
          View roadmap
        </Link>
      </div>

      <header className="flex items-start justify-between gap-4">
        <div className="space-y-2 min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="rounded border border-neutral-700 bg-neutral-950 px-2 py-0.5 text-[10px] uppercase tracking-wide text-neutral-300">
              {PROPOSAL_OPERATION_LABELS[op.type] ?? op.type}
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] capitalize border ${
                proposal.status === "approved"
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                  : proposal.status === "rejected"
                    ? "border-red-500/30 bg-red-500/10 text-red-400"
                    : "border-amber-500/30 bg-amber-500/10 text-amber-300"
              }`}
            >
              {proposal.status}
            </span>
            <span className="text-xs text-neutral-500">
              Base v{proposal.baseRoadmapVersion}
            </span>
          </div>

          <h1 className="text-2xl font-semibold tracking-tight text-neutral-100 break-words">
            {proposal.title}
          </h1>

          <p className="text-xs text-neutral-400">
            Proposed by{" "}
            <Link
              href={`/u/${authorDoc?.username ?? "user"}`}
              className="text-neutral-200 hover:underline"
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
      </header>

      {/* Rationale */}
      <section className="rounded-xl border border-neutral-800 bg-neutral-900/50 p-5 space-y-2">
        <h2 className="text-xs font-medium uppercase tracking-wider text-neutral-400">
          Rationale
        </h2>
        <p className="text-sm text-neutral-200 whitespace-pre-wrap break-words">
          {proposal.reason}
        </p>
      </section>

      {/* Proposed Change Details */}
      <section className="rounded-xl border border-neutral-800 bg-neutral-900/50 p-5 space-y-3">
        <h2 className="text-xs font-medium uppercase tracking-wider text-neutral-400">
          Proposed Change
        </h2>

        <dl className="grid gap-2 text-sm">
          {targetStep && (
            <div>
              <dt className="text-xs text-neutral-500">Target Step</dt>
              <dd className="text-neutral-200">{targetStep.title}</dd>
            </div>
          )}

          {targetResource && (
            <div>
              <dt className="text-xs text-neutral-500">Current Resource</dt>
              <dd className="text-neutral-300">{targetResource.title}</dd>
            </div>
          )}

          {op.payload?.title && (
            <div>
              <dt className="text-xs text-neutral-500">New Title</dt>
              <dd className="text-neutral-100">{op.payload.title}</dd>
            </div>
          )}

          {op.payload?.description && (
            <div>
              <dt className="text-xs text-neutral-500">Description</dt>
              <dd className="text-neutral-200 whitespace-pre-wrap">
                {op.payload.description}
              </dd>
            </div>
          )}

          {op.payload?.url && (
            <div>
              <dt className="text-xs text-neutral-500">URL</dt>
              <dd className="break-all">
                {isSafeHttpUrl(op.payload.url) ? (
                  <a
                    href={op.payload.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-neutral-200 underline underline-offset-4 hover:text-white"
                  >
                    {op.payload.url}
                  </a>
                ) : (
                  <span className="text-neutral-500 line-through">
                    {op.payload.url}
                  </span>
                )}
              </dd>
            </div>
          )}

          {op.payload?.resourceType && (
            <div>
              <dt className="text-xs text-neutral-500">Resource Type</dt>
              <dd className="uppercase text-xs text-neutral-300">
                {op.payload.resourceType}
              </dd>
            </div>
          )}

          {typeof op.payload?.isFree === "boolean" && (
            <div>
              <dt className="text-xs text-neutral-500">Cost</dt>
              <dd className="text-neutral-200">
                {op.payload.isFree ? "Free" : "Paid"}
              </dd>
            </div>
          )}

          {op.type === "reorder_steps" &&
            Array.isArray(op.orderedStepIds) && (
              <div>
                <dt className="text-xs text-neutral-500">Proposed Order</dt>
                <dd className="mt-1 space-y-1">
                  {op.orderedStepIds.map((id, i) => {
                    const step = (roadmap.steps ?? []).find(
                      (s) => s.id === id || s._id?.toString() === id
                    );
                    return (
                      <div key={id} className="text-xs text-neutral-300">
                        {i + 1}. {step?.title ?? id}
                      </div>
                    );
                  })}
                </dd>
              </div>
            )}
        </dl>
      </section>

      {/* Review Outcome (if already reviewed) */}
      {proposal.status !== "open" && (reviewerDoc || proposal.reviewNote) && (
        <section className="rounded-xl border border-neutral-800 bg-neutral-900/40 p-5 space-y-2">
          <h2 className="text-xs font-medium uppercase tracking-wider text-neutral-400">
            Review Decision
          </h2>
          {reviewerDoc && (
            <p className="text-xs text-neutral-400">
              {proposal.status === "approved" ? "Approved" : "Reviewed"} by{" "}
              <Link
                href={`/u/${reviewerDoc.username}`}
                className="text-neutral-200 hover:underline"
              >
                @{reviewerDoc.username}
              </Link>
              {proposal.reviewedAt
                ? ` on ${new Date(proposal.reviewedAt).toLocaleDateString("en-US")}`
                : ""}
            </p>
          )}
          {proposal.reviewNote && (
            <p className="text-sm text-neutral-200 whitespace-pre-wrap">
              {proposal.reviewNote}
            </p>
          )}
        </section>
      )}

      {/* Interactive Review / Rebase / Withdraw Controls */}
      <ProposalReviewActions
        proposalId={proposal._id.toString()}
        status={proposal.status}
        canModerate={canModerate}
        isAuthor={isAuthor}
        conflictReason={conflictReason}
      />

      {/* Proposal Discussion */}
      <section className="space-y-4">
        <h2 className="text-sm font-medium text-neutral-200">Discussion</h2>
        <div className="rounded-xl border border-neutral-800 bg-neutral-900/50 p-4 sm:p-5">
          <CommentThread
            roadmapId={roadmap._id.toString()}
            roadmapSlug={roadmap.slug}
            targetType="proposal"
            targetId={proposal._id.toString()}
            comments={proposalComments}
            currentUserId={user?.id ?? null}
            canModerate={canModerate}
          />
        </div>
      </section>
    </div>
  );
}
