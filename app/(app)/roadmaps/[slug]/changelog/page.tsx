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
    <div className="space-y-5 max-w-3xl">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <Link
          href={`/roadmaps/${roadmap.slug}`}
          className="font-mono-tech text-xs font-bold text-[var(--wm-cobalt-soft-ink)] hover:underline"
        >
          ← Back to {roadmap.title}
        </Link>
        <Link
          href={`/roadmaps/${roadmap.slug}/proposals`}
          className="wm-btn-chrome font-mono-tech px-3 py-1 text-[11px] font-bold uppercase"
        >
          View Proposals
        </Link>
      </div>

      <header className="wm-window-white overflow-hidden">
        <div className="wm-window-bar font-mono-tech flex items-center justify-between px-3 py-1 text-[10px] font-bold uppercase tracking-widest">
          <span>W:/roadmaps/{roadmap.slug}/changelog</span>
          <span aria-hidden className="flex items-center gap-1">
            <span className="wm-win-dot">_</span>
            <span className="wm-win-dot">□</span>
          </span>
        </div>
        <div className="wm-halftone p-4">
          <div className="wm-surface p-3 space-y-1">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="h2">Changelog: {roadmap.title}</h1>
              <span className="wm-odometer px-2 py-0.5 text-[10px] font-bold">
                v{roadmap.version ?? 1}
              </span>
            </div>
            <p className="text-xs text-[var(--wm-ink-muted)]">
              History of community-proposed changes approved and merged into
              this roadmap.
            </p>
          </div>
        </div>
      </header>

      <section className="wm-dashed-box p-4">
        {entries.length === 0 ? (
          <div className="wm-surface-flat border-dashed p-6 text-sm text-[var(--wm-ink-muted)]">
            No merged proposals recorded in the changelog yet.
          </div>
        ) : (
          <ol className="space-y-3">
            {entries.map((entry) => {
              const author =
                usernameMap.get(entry.authorId.toString()) ?? "user";
              const approver =
                usernameMap.get(entry.approvedBy.toString()) ?? "mod";
              return (
                <li
                  key={entry._id.toString()}
                  className="wm-window-white p-3.5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      <span className="wm-badge-accent font-mono-tech px-2 py-0.5 text-[10px] font-bold">
                        v{entry.roadmapVersion}
                      </span>
                      <span className="wm-badge-cobalt font-mono-tech px-2 py-0.5 text-[9px] font-bold uppercase">
                        {PROPOSAL_OPERATION_LABELS[entry.operationType] ??
                          entry.operationType}
                      </span>
                    </div>
                    <span className="font-mono-tech text-[10px] text-[var(--wm-ink-muted)]">
                      {new Date(entry.createdAt).toLocaleDateString("en-US")}
                    </span>
                  </div>

                  <p className="text-sm font-semibold text-[var(--wm-ink)]">
                    {entry.summary}
                  </p>

                  <div className="flex items-center justify-between gap-3 flex-wrap font-mono-tech text-[11px] text-[var(--wm-ink-muted)]">
                    <span>
                      Proposed by{" "}
                      <Link
                        href={`/u/${author}`}
                        className="font-bold text-[var(--wm-cobalt-soft-ink)] hover:underline"
                      >
                        @{author}
                      </Link>{" "}
                      · Approved by{" "}
                      <Link
                        href={`/u/${approver}`}
                        className="font-bold text-[var(--wm-cobalt-soft-ink)] hover:underline"
                      >
                        @{approver}
                      </Link>
                    </span>

                    {entry.proposalId && (
                      <Link
                        href={`/roadmaps/${roadmap.slug}/proposals/${entry.proposalId.toString()}`}
                        className="font-bold text-[var(--wm-cobalt-soft-ink)] underline underline-offset-4 hover:opacity-80"
                      >
                        View proposal →
                      </Link>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </section>
    </div>
  );
}
