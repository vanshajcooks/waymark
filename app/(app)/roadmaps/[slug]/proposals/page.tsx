import Link from "next/link";
import { notFound } from "next/navigation";
import dbConnect from "../../../../../lib/db";
import Roadmap from "../../../../../models/Roadmap";
import ChangeProposal from "../../../../../models/ChangeProposal";
import User from "../../../../../models/User";
import Vote from "../../../../../models/Vote";
import { getAuthenticatedDbUser } from "../../../../../lib/auth-guards";
import { canViewRoadmap } from "../../../../../lib/permissions";
import { PROPOSAL_OPERATION_LABELS } from "../../../../../lib/constants";
import UpvoteButton from "../../../../../components/votes/UpvoteButton.client";

interface ProposalsPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ status?: string }>;
}

const VALID_FILTERS = ["open", "approved", "rejected", "all"] as const;

export default async function RoadmapProposalsPage({
  params,
  searchParams,
}: ProposalsPageProps) {
  const [{ slug }, sp, user] = await Promise.all([
    params,
    searchParams,
    getAuthenticatedDbUser(),
  ]);

  await dbConnect();

  const roadmap = await Roadmap.findOne({ slug })
    .select("slug title status createdBy moderators")
    .lean();

  if (!roadmap || !canViewRoadmap(user, roadmap)) {
    notFound();
  }

  const rawFilter = sp.status ?? "open";
  const statusFilter = (VALID_FILTERS as readonly string[]).includes(rawFilter)
    ? rawFilter
    : "open";

  const query =
    statusFilter === "all"
      ? { roadmapId: roadmap._id }
      : { roadmapId: roadmap._id, status: statusFilter };

  const proposals = await ChangeProposal.find(query)
    .sort({ createdAt: -1 })
    .lean();

  const authorIds = Array.from(
    new Set(proposals.map((p) => p.authorId.toString()))
  );
  const proposalIds = proposals.map((p) => p._id.toString());

  const [authors, userVotes] = await Promise.all([
    authorIds.length > 0
      ? User.find({ _id: { $in: authorIds } })
          .select("username")
          .lean()
      : [],
    user && proposalIds.length > 0
      ? Vote.find({
          userId: user.id,
          targetType: "proposal",
          targetId: { $in: proposalIds },
        })
          .select("targetId")
          .lean()
      : [],
  ]);

  const authorMap = new Map(
    (authors as Array<{ _id: { toString(): string }; username: string }>).map(
      (a) => [a._id.toString(), a.username]
    )
  );
  const votedSet = new Set(userVotes.map((v) => v.targetId));

  return (
    <div className="space-y-5 max-w-4xl">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <Link
          href={`/roadmaps/${roadmap.slug}`}
          className="font-mono-tech text-xs font-bold text-[var(--wm-cobalt-soft-ink)] hover:underline"
        >
          ← Back to {roadmap.title}
        </Link>

        <div className="flex items-center gap-2">
          <Link
            href={`/roadmaps/${roadmap.slug}/changelog`}
            className="wm-btn-chrome font-mono-tech px-3 py-1 text-[11px] font-bold uppercase"
          >
            Changelog
          </Link>
          <Link
            href={user ? `/roadmaps/${roadmap.slug}/proposals/new` : "/login"}
            className="wm-btn-primary font-mono-tech px-3 py-1 text-[11px] font-bold uppercase"
          >
            + Propose a change
          </Link>
        </div>
      </div>

      <header className="wm-window-white overflow-hidden">
        <div className="wm-window-bar font-mono-tech flex items-center justify-between px-3 py-1 text-[10px] font-bold uppercase tracking-widest">
          <span>W:/roadmaps/{roadmap.slug}/proposals</span>
          <span aria-hidden className="flex items-center gap-1">
            <span className="wm-win-dot">_</span>
            <span className="wm-win-dot">□</span>
          </span>
        </div>
        <div className="wm-halftone p-4">
          <div className="wm-surface p-3 space-y-1">
            <h1 className="h2">Change Proposals: {roadmap.title}</h1>
            <p className="text-xs text-[var(--wm-ink-muted)]">
              Community-proposed additions, edits, and updates reviewed by
              roadmap moderators.
            </p>
          </div>
        </div>
      </header>

      {/* Filter Tabs */}
      <nav className="flex items-center gap-1.5 flex-wrap">
        {VALID_FILTERS.map((tab) => {
          const active = statusFilter === tab;
          return (
            <Link
              key={tab}
              href={`/roadmaps/${roadmap.slug}/proposals?status=${tab}`}
              className={`font-mono-tech px-3 py-1 text-[11px] font-bold uppercase tracking-wider transition ${
                active ? "wm-btn-primary" : "wm-btn-chrome"
              }`}
            >
              {tab}
            </Link>
          );
        })}
      </nav>

      <section className="wm-dashed-box p-3.5 sm:p-4">
        {proposals.length === 0 ? (
          <div className="wm-surface-flat border-dashed p-6 text-sm text-[var(--wm-ink-muted)]">
            No {statusFilter === "all" ? "" : statusFilter} proposals yet.
          </div>
        ) : (
          <ul className="space-y-3">
            {proposals.map((p) => {
              const pid = p._id.toString();
              const authorUsername =
                authorMap.get(p.authorId.toString()) ?? "user";
              return (
                <li
                  key={pid}
                  className="wm-window-white p-3.5 flex items-start justify-between gap-4"
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="wm-badge-cobalt font-mono-tech px-1.5 py-0.5 text-[9px] font-bold uppercase">
                        {PROPOSAL_OPERATION_LABELS[p.operation.type] ??
                          p.operation.type}
                      </span>
                      <span
                        className={`font-mono-tech px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                          p.status === "approved"
                            ? "wm-badge-accent"
                            : p.status === "rejected"
                              ? "wm-badge-danger"
                              : "wm-badge-amber"
                        }`}
                      >
                        {p.status}
                      </span>
                    </div>

                    <Link
                      href={`/roadmaps/${roadmap.slug}/proposals/${pid}`}
                      className="block text-sm font-bold text-[var(--wm-ink)] hover:text-[var(--wm-cobalt-mid)] hover:underline break-words"
                    >
                      {p.title}
                    </Link>

                    <p className="text-xs text-[var(--wm-ink-muted)] line-clamp-2">
                      {p.reason}
                    </p>

                    <p className="font-mono-tech text-[10px] text-[var(--wm-ink-muted)]">
                      Proposed by{" "}
                      <Link
                        href={`/u/${authorUsername}`}
                        className="font-bold text-[var(--wm-cobalt-soft-ink)] hover:underline"
                      >
                        @{authorUsername}
                      </Link>{" "}
                      · {new Date(p.createdAt).toLocaleDateString("en-US")}
                    </p>
                  </div>

                  <UpvoteButton
                    targetType="proposal"
                    targetId={pid}
                    initialCount={p.upvoteCount ?? 0}
                    initialVoted={votedSet.has(pid)}
                    canVote={Boolean(user)}
                    revalidateSlug={roadmap.slug}
                    label={`Upvote proposal ${p.title}`}
                  />
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
