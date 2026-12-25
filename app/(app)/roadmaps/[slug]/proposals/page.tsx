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
    <div className="space-y-8">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <Link
          href={`/roadmaps/${roadmap.slug}`}
          className="text-sm text-neutral-400 hover:text-neutral-200 transition"
        >
          ← Back to {roadmap.title}
        </Link>

        <div className="flex items-center gap-3">
          <Link
            href={`/roadmaps/${roadmap.slug}/changelog`}
            className="text-xs text-neutral-400 hover:text-neutral-200 transition"
          >
            Changelog
          </Link>
          <Link
            href={
              user
                ? `/roadmaps/${roadmap.slug}/proposals/new`
                : `/login`
            }
            className="rounded-md bg-neutral-200 px-3 py-1.5 text-xs font-medium text-neutral-900 hover:bg-white transition"
          >
            + Propose a change
          </Link>
        </div>
      </div>

      <header className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight text-neutral-100">
          Change Proposals — {roadmap.title}
        </h1>
        <p className="text-sm text-neutral-400">
          Community-proposed additions, edits, and updates reviewed by roadmap
          moderators.
        </p>
      </header>

      {/* Filter Tabs */}
      <nav className="flex items-center gap-2 flex-wrap">
        {VALID_FILTERS.map((tab) => {
          const active = statusFilter === tab;
          return (
            <Link
              key={tab}
              href={`/roadmaps/${roadmap.slug}/proposals?status=${tab}`}
              className={`rounded-md border px-3 py-1.5 text-xs capitalize transition ${
                active
                  ? "border-neutral-600 bg-neutral-800 text-neutral-100"
                  : "border-neutral-800 bg-neutral-900/50 text-neutral-400 hover:text-neutral-200"
              }`}
            >
              {tab}
            </Link>
          );
        })}
      </nav>

      {proposals.length === 0 ? (
        <div className="rounded-xl border border-neutral-800 bg-neutral-900/40 p-6 text-sm text-neutral-400">
          No {statusFilter === "all" ? "" : statusFilter} proposals yet.
        </div>
      ) : (
        <ul className="space-y-3">
          {proposals.map((p) => {
            const pid = p._id.toString();
            const authorUsername = authorMap.get(p.authorId.toString()) ?? "user";
            return (
              <li
                key={pid}
                className="flex items-start justify-between gap-4 rounded-xl border border-neutral-800 bg-neutral-900/50 p-4 hover:border-neutral-700 transition"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="rounded border border-neutral-700 bg-neutral-950 px-2 py-0.5 text-[10px] uppercase tracking-wide text-neutral-300">
                      {PROPOSAL_OPERATION_LABELS[p.operation.type] ??
                        p.operation.type}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] capitalize border ${
                        p.status === "approved"
                          ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                          : p.status === "rejected"
                            ? "border-red-500/30 bg-red-500/10 text-red-400"
                            : "border-amber-500/30 bg-amber-500/10 text-amber-300"
                      }`}
                    >
                      {p.status}
                    </span>
                  </div>

                  <Link
                    href={`/roadmaps/${roadmap.slug}/proposals/${pid}`}
                    className="block text-sm font-medium text-neutral-100 hover:text-white break-words"
                  >
                    {p.title}
                  </Link>

                  <p className="text-xs text-neutral-400 line-clamp-2">
                    {p.reason}
                  </p>

                  <p className="text-[11px] text-neutral-500">
                    Proposed by{" "}
                    <Link
                      href={`/u/${authorUsername}`}
                      className="text-neutral-300 hover:underline"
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
    </div>
  );
}
