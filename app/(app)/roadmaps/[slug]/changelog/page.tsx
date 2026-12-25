import Link from "next/link";
import { notFound } from "next/navigation";
import dbConnect from "../../../../../lib/db";
import Roadmap from "../../../../../models/Roadmap";
import ChangelogEntry from "../../../../../models/ChangelogEntry";
import User from "../../../../../models/User";
import { getAuthenticatedDbUser } from "../../../../../lib/auth-guards";
import { canViewRoadmap } from "../../../../../lib/permissions";
import { PROPOSAL_OPERATION_LABELS } from "../../../../../lib/constants";

interface ChangelogPageProps {
  params: Promise<{ slug: string }>;
}

export default async function RoadmapChangelogPage({
  params,
}: ChangelogPageProps) {
  const [{ slug }, user] = await Promise.all([
    params,
    getAuthenticatedDbUser(),
  ]);

  await dbConnect();

  const roadmap = await Roadmap.findOne({ slug })
    .select("slug title version status createdBy moderators")
    .lean();

  if (!roadmap || !canViewRoadmap(user, roadmap)) {
    notFound();
  }

  const entries = await ChangelogEntry.find({ roadmapId: roadmap._id })
    .sort({ roadmapVersion: -1, createdAt: -1 })
    .lean();

  const userIds = Array.from(
    new Set(
      entries.flatMap((e) => [e.authorId.toString(), e.approvedBy.toString()])
    )
  );
  const users =
    userIds.length > 0
      ? await User.find({ _id: { $in: userIds } })
          .select("username")
          .lean()
      : [];

  const usernameMap = new Map(
    (users as Array<{ _id: { toString(): string }; username: string }>).map(
      (u) => [u._id.toString(), u.username]
    )
  );

  return (
    <div className="space-y-8 max-w-3xl">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <Link
          href={`/roadmaps/${roadmap.slug}`}
          className="text-sm text-neutral-400 hover:text-neutral-200 transition"
        >
          ← Back to {roadmap.title}
        </Link>
        <Link
          href={`/roadmaps/${roadmap.slug}/proposals`}
          className="text-xs text-neutral-400 hover:text-neutral-200 transition"
        >
          View Proposals
        </Link>
      </div>

      <header className="space-y-2">
        <div className="flex items-center gap-3 flex-wrap">
          <h1 className="text-2xl font-semibold tracking-tight text-neutral-100">
            Changelog — {roadmap.title}
          </h1>
          <span className="rounded-full border border-neutral-700 bg-neutral-900 px-2.5 py-0.5 text-xs text-neutral-300">
            v{roadmap.version ?? 1}
          </span>
        </div>
        <p className="text-sm text-neutral-400">
          History of community-proposed changes approved and merged into this
          roadmap.
        </p>
      </header>

      {entries.length === 0 ? (
        <div className="rounded-xl border border-neutral-800 bg-neutral-900/40 p-6 text-sm text-neutral-400">
          No merged proposals recorded in the changelog yet.
        </div>
      ) : (
        <ol className="space-y-3">
          {entries.map((entry) => {
            const author = usernameMap.get(entry.authorId.toString()) ?? "user";
            const approver =
              usernameMap.get(entry.approvedBy.toString()) ?? "mod";
            return (
              <li
                key={entry._id.toString()}
                className="rounded-xl border border-neutral-800 bg-neutral-900/50 p-4 space-y-2"
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-xs font-medium text-emerald-300">
                      v{entry.roadmapVersion}
                    </span>
                    <span className="rounded border border-neutral-700 bg-neutral-950 px-2 py-0.5 text-[10px] uppercase tracking-wide text-neutral-300">
                      {PROPOSAL_OPERATION_LABELS[entry.operationType] ??
                        entry.operationType}
                    </span>
                  </div>
                  <span className="text-xs text-neutral-500">
                    {new Date(entry.createdAt).toLocaleDateString("en-US")}
                  </span>
                </div>

                <p className="text-sm font-medium text-neutral-100">
                  {entry.summary}
                </p>

                <div className="flex items-center justify-between gap-3 flex-wrap text-xs text-neutral-400">
                  <span>
                    Proposed by{" "}
                    <Link
                      href={`/u/${author}`}
                      className="text-neutral-200 hover:underline"
                    >
                      @{author}
                    </Link>{" "}
                    · Approved by{" "}
                    <Link
                      href={`/u/${approver}`}
                      className="text-neutral-200 hover:underline"
                    >
                      @{approver}
                    </Link>
                  </span>

                  {entry.proposalId && (
                    <Link
                      href={`/roadmaps/${roadmap.slug}/proposals/${entry.proposalId.toString()}`}
                      className="text-neutral-300 hover:text-white underline underline-offset-4"
                    >
                      View proposal
                    </Link>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
