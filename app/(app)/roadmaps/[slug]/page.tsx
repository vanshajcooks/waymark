import { notFound } from "next/navigation";
import Link from "next/link";

import dbConnect from "../../../../lib/db";
import Roadmap, { type ResourceType } from "../../../../models/Roadmap";
import Progress from "../../../../models/Progress";
import { getAuthenticatedDbUser } from "../../../../lib/auth-guards";

import ProgressTimeline from "../../../../components/roadmap/ProgressTimeline.client";

interface RoadmapPageProps {
  params: Promise<{
    slug: string;
  }>;
}

export default async function RoadmapPage({ params }: RoadmapPageProps) {
  const user = await getAuthenticatedDbUser();
  const { slug } = await params;

  await dbConnect();

  const roadmapDoc = await Roadmap.findOne({ slug });
  if (!roadmapDoc) {
    notFound();
  }

  // Draft/archived roadmaps are hidden from public visitors
  const isDraftOrArchived =
    roadmapDoc.status === "draft" || roadmapDoc.status === "archived";

  if (isDraftOrArchived) {
    const canViewUnpublished =
      user &&
      (user.role === "admin" ||
        roadmapDoc.createdBy?.toString() === user.id ||
        roadmapDoc.moderators?.some((m) => m.toString() === user.id));

    if (!canViewUnpublished) {
      notFound();
    }
  }

  const roadmap = JSON.parse(JSON.stringify(roadmapDoc));

  let completedResources: string[] = [];
  if (user) {
    const progress = await Progress.findOne({
      userId: user.id,
      roadmapId: roadmap._id,
    }).lean();

    completedResources =
      progress?.completedResources?.map((id: string) => id.toString()) || [];
  }

  const safeSteps: Array<{
    id: string;
    title: string;
    description?: string;
    resources: Array<{
      id: string;
      title: string;
      url: string;
      type: ResourceType;
      isFree?: boolean;
    }>;
  }> = (roadmap.steps ?? [])
    .filter((step: { archivedAt?: string | null }) => !step.archivedAt)
    .map(
      (step: {
        _id: string;
        id?: string;
        title: string;
        description?: string;
        resources?: Array<{
          _id?: string;
          id?: string;
          title: string;
          url: string;
          type: ResourceType;
          isFree?: boolean;
          archivedAt?: string | null;
        }>;
      }) => ({
        id: step.id ?? step._id.toString(),
        title: step.title,
        description: step.description,
        resources: Array.isArray(step.resources)
          ? step.resources
              .filter((res) => !res.archivedAt)
              .map((res) => ({
                id: res.id ?? res._id?.toString() ?? "",
                title: res.title,
                url: res.url,
                type: res.type,
                isFree: typeof res.isFree === "boolean" ? res.isFree : undefined,
              }))
          : [],
      })
    );

  const activeResourceIds = new Set(
    safeSteps.flatMap((s) => s.resources.map((r) => r.id))
  );
  const totalResources = activeResourceIds.size;
  const completedResourcesCount = completedResources.filter((id) =>
    activeResourceIds.has(id)
  ).length;

  const roadmapProgressPercent =
    totalResources === 0
      ? 0
      : Math.round((completedResourcesCount / totalResources) * 100);

  return (
    <div className="space-y-12">
      {/* Back */}
      <div>
        <Link
          href="/roadmaps"
          className="inline-flex items-center gap-2 text-sm text-neutral-400 hover:text-neutral-200 transition"
        >
          ← Back to Roadmaps
        </Link>
      </div>

      {/* Header */}
      <header className="space-y-3">
        <div className="flex items-center gap-3 flex-wrap">
          <h1 className="h1 text-neutral-100">{roadmap.title}</h1>

          {roadmap.status === "draft" && (
            <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-400">
              Draft
            </span>
          )}

          {user && roadmapProgressPercent === 100 && totalResources > 0 && (
            <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-400">
              Completed
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-sm text-neutral-400">
          <span className="rounded-full border border-neutral-800 bg-neutral-900 px-3 py-1">
            {roadmap.domain}
          </span>
          <span className="text-neutral-500">{totalResources} resources</span>
        </div>
      </header>

      {/* Overall Progress */}
      {user ? (
        <section className="space-y-2 max-w-xl">
          <div className="flex justify-between text-sm text-neutral-400">
            <span>Overall Progress</span>
            <span>{roadmapProgressPercent}%</span>
          </div>

          <div className="h-2 w-full rounded-full bg-neutral-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-neutral-200 transition-all duration-300"
              style={{ width: `${roadmapProgressPercent}%` }}
            />
          </div>
        </section>
      ) : (
        <div className="rounded-lg border border-neutral-800 bg-neutral-900/50 px-4 py-3 text-sm text-neutral-400 max-w-xl">
          <Link
            href="/login"
            className="font-medium text-neutral-200 underline underline-offset-4 hover:text-white"
          >
            Sign in
          </Link>{" "}
          or{" "}
          <Link
            href="/register"
            className="font-medium text-neutral-200 underline underline-offset-4 hover:text-white"
          >
            create an account
          </Link>{" "}
          to track your progress on this roadmap.
        </div>
      )}

      {/* Divider */}
      <div className="h-px bg-neutral-800" />

      {/* Timeline */}
      <section className="space-y-6">
        <h2 className="h3 text-neutral-200">Learning Path</h2>

        <div className="rounded-xl border border-neutral-800 bg-neutral-900/50 p-6">
          <ProgressTimeline
            roadmapId={roadmap._id.toString()}
            steps={safeSteps}
            completedResources={completedResources}
            canTrackProgress={Boolean(user)}
          />
        </div>
      </section>
    </div>
  );
}
