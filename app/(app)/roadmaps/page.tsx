import dbConnect from "../../../lib/db";
import Roadmap from "../../../models/Roadmap";
import Progress from "../../../models/Progress";
import Link from "next/link";
import { getAuthenticatedDbUser } from "../../../lib/auth-guards";

export default async function RoadmapsPage() {
  const user = await getAuthenticatedDbUser();

  await dbConnect();

  const [roadmaps, userDrafts] = await Promise.all([
    Roadmap.find({
      $or: [{ status: "published" }, { status: { $exists: false } }],
    })
      .select("title domain slug steps")
      .lean(),
    user
      ? Roadmap.find({
          status: "draft",
          $or: [{ createdBy: user.id }, { moderators: user.id }],
        })
          .select("title domain slug")
          .sort({ updatedAt: -1 })
          .lean()
      : [],
  ]);

  const progressMap = new Map<string, number>();
  if (user) {
    const progressDocs = await Progress.find({ userId: user.id }).lean();
    for (const p of progressDocs as Array<{
      roadmapId: { toString(): string };
      completedResources?: unknown[];
    }>) {
      progressMap.set(
        p.roadmapId.toString(),
        Array.isArray(p.completedResources) ? p.completedResources.length : 0
      );
    }
  }

  return (
    <div className="space-y-10">
      {/* Header */}
      <header className="flex items-start justify-between gap-4 flex-wrap">
        <div className="space-y-2">
          <h1 className="text-3xl font-semibold tracking-tight text-neutral-100">
            Roadmaps
          </h1>
          <p className="text-neutral-400">
            {user
              ? "Track your learning progress across domains."
              : "Browse community learning roadmaps. Sign in to track your progress."}
          </p>
        </div>

        {user && (
          <Link
            href="/roadmaps/new"
            className="rounded-md bg-neutral-200 px-4 py-2 text-xs font-medium text-neutral-900 transition hover:bg-white"
          >
            + Create roadmap
          </Link>
        )}
      </header>

      {/* User's Draft Roadmaps */}
      {userDrafts.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xs font-medium uppercase tracking-wider text-neutral-400">
            Your Drafts
          </h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {userDrafts.map(
              (draft: {
                _id: { toString(): string };
                slug: string;
                title: string;
                domain: string;
              }) => (
                <li
                  key={draft._id.toString()}
                  className="flex items-center justify-between rounded-lg border border-amber-500/20 bg-neutral-900/50 px-4 py-3"
                >
                  <div>
                    <p className="text-sm font-medium text-neutral-100">
                      {draft.title}
                    </p>
                    <p className="text-xs text-neutral-400">{draft.domain}</p>
                  </div>
                  <Link
                    href={`/roadmaps/${draft.slug}/manage`}
                    className="text-xs text-amber-300 hover:text-amber-200 transition"
                  >
                    Manage →
                  </Link>
                </li>
              )
            )}
          </ul>
        </section>
      )}

      {/* Roadmap Cards */}
      <ul className="grid gap-4">
        {roadmaps.map(
          (roadmap: {
            _id: { toString(): string };
            slug: string;
            title: string;
            domain: string;
            steps: Array<{
              archivedAt?: Date | null;
              resources?: Array<{ archivedAt?: Date | null }>;
            }>;
          }) => {
            const activeSteps = Array.isArray(roadmap.steps)
              ? roadmap.steps.filter((s) => !s.archivedAt)
              : [];

            const totalResources = activeSteps.reduce(
              (acc: number, step) =>
                acc +
                (Array.isArray(step.resources)
                  ? step.resources.filter((r) => !r.archivedAt).length
                  : 0),
              0
            );

            const completedResources =
              progressMap.get(roadmap._id.toString()) ?? 0;

            const progressPercent =
              totalResources === 0
                ? 0
                : Math.min(
                    100,
                    Math.round((completedResources / totalResources) * 100)
                  );

            return (
              <li
                key={roadmap._id.toString()}
                className="
                group relative overflow-hidden rounded-xl
                border border-neutral-800 bg-neutral-900/60
                transition hover:-translate-y-[1px]
                hover:shadow-[0_10px_30px_-15px_rgba(0,0,0,0.6)]
              "
              >
                <Link
                  href={`/roadmaps/${roadmap.slug}`}
                  className="relative z-10 block space-y-5 p-5
                           focus:outline-none focus-visible:ring-2
                           focus-visible:ring-neutral-700"
                >
                  {/* Header */}
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-1">
                      <h2 className="text-lg font-medium text-neutral-100">
                        {roadmap.title}
                      </h2>
                      <p className="text-sm text-neutral-400">
                        {roadmap.domain} · {totalResources} resources
                      </p>
                    </div>

                    {user && progressPercent === 100 && (
                      <span className="shrink-0 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs text-emerald-400">
                        Completed
                      </span>
                    )}
                  </div>

                  {/* Progress (logged-in users only) */}
                  {user && (
                    <div className="space-y-2">
                      <div className="flex justify-between text-xs text-neutral-500">
                        <span>Progress</span>
                        <span>{progressPercent}%</span>
                      </div>

                      <div className="h-2 w-full overflow-hidden rounded-full bg-neutral-800">
                        <div
                          className="h-full rounded-full bg-neutral-200 transition-all duration-300"
                          style={{ width: `${progressPercent}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {/* CTA */}
                  <div className="pt-1 text-sm font-medium text-neutral-300">
                    {user
                      ? progressPercent > 0
                        ? "Continue →"
                        : "Start →"
                      : "Explore →"}
                  </div>
                </Link>

                {/* Subtle hover glow */}
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-0
                           opacity-0 transition group-hover:opacity-100
                           bg-[radial-gradient(400px_at_top_right,rgba(255,255,255,0.05),transparent)]"
                />
              </li>
            );
          }
        )}
      </ul>
    </div>
  );
}
