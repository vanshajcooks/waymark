import { notFound } from "next/navigation";
import Link from "next/link";

import dbConnect from "../../../../lib/db";
import Roadmap, { type ResourceType } from "../../../../models/Roadmap";
import Progress from "../../../../models/Progress";
import ChangeProposal from "../../../../models/ChangeProposal";
import Vote from "../../../../models/Vote";
import { getAuthenticatedDbUser } from "../../../../lib/auth-guards";
import {
  canModerateRoadmap,
  canViewRoadmap,
} from "../../../../lib/permissions";

import ProgressTimeline from "../../../../components/roadmap/ProgressTimeline.client";
import UpvoteButton from "../../../../components/votes/UpvoteButton.client";
import CommentThread, {
  type SerializedComment,
} from "../../../../components/comments/CommentThread.client";
import ReportButton from "../../../../components/reports/ReportButton.client";
import { loadSerializedComments } from "../../../../lib/comments-query";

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

  if (!canViewRoadmap(user, roadmapDoc)) {
    notFound();
  }

  const canModerate = canModerateRoadmap(user, roadmapDoc);

  const roadmap = JSON.parse(JSON.stringify(roadmapDoc));

  let completedResources: string[] = [];
  const roadmapIdStr = roadmap._id.toString();
  const [progress, openProposalCount, userRoadmapVote, userResourceVotes, allComments] =
    await Promise.all([
      user
        ? Progress.findOne({
            userId: user.id,
            roadmapId: roadmap._id,
          }).lean()
        : null,
      ChangeProposal.countDocuments({
        roadmapId: roadmap._id,
        status: "open",
      }),
      user
        ? Vote.exists({
            userId: user.id,
            targetType: "roadmap",
            targetId: roadmapIdStr,
          })
        : null,
      user
        ? Vote.find({
            userId: user.id,
            targetType: "resource",
            targetId: { $regex: `^${roadmapIdStr}:` },
          })
            .select("targetId")
            .lean()
        : [],
      loadSerializedComments({
        roadmapId: roadmapIdStr,
        targetTypes: ["roadmap", "step"],
        currentUserId: user?.id ?? null,
      }),
    ]);

  if (progress) {
    completedResources =
      progress.completedResources?.map((id: string) => id.toString()) || [];
  }

  const votedResourceSet = new Set(userResourceVotes.map((v) => v.targetId));
  const roadmapComments: SerializedComment[] = [];
  const stepCommentsMap = new Map<string, SerializedComment[]>();
  for (const c of allComments) {
    if (c.targetType === "roadmap") {
      roadmapComments.push(c);
    } else if (c.targetType === "step") {
      const list = stepCommentsMap.get(c.targetId) ?? [];
      list.push(c);
      stepCommentsMap.set(c.targetId, list);
    }
  }

  const safeSteps: Array<{
    id: string;
    title: string;
    description?: string;
    comments: SerializedComment[];
    resources: Array<{
      id: string;
      title: string;
      url: string;
      type: ResourceType;
      isFree?: boolean;
      upvoteCount: number;
      openFlagCount: number;
      userVoted: boolean;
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
          upvoteCount?: number;
          openFlagCount?: number;
          archivedAt?: string | null;
        }>;
      }) => {
        const sid = step.id ?? step._id.toString();
        return {
          id: sid,
          title: step.title,
          description: step.description,
          comments: stepCommentsMap.get(sid) ?? [],
          resources: Array.isArray(step.resources)
            ? step.resources
                .filter((res) => !res.archivedAt)
                .map((res) => {
                  const rid = res.id ?? res._id?.toString() ?? "";
                  return {
                    id: rid,
                    title: res.title,
                    url: res.url,
                    type: res.type,
                    isFree:
                      typeof res.isFree === "boolean" ? res.isFree : undefined,
                    upvoteCount: res.upvoteCount ?? 0,
                    openFlagCount: res.openFlagCount ?? 0,
                    userVoted: votedResourceSet.has(`${roadmapIdStr}:${rid}`),
                  };
                })
            : [],
        };
      }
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
      {/* Back & Actions */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <Link
          href="/roadmaps"
          className="inline-flex items-center gap-2 text-sm text-neutral-400 hover:text-neutral-200 transition"
        >
          ← Back to Roadmaps
        </Link>

        <div className="flex items-center gap-2 flex-wrap">
          <Link
            href={`/roadmaps/${roadmap.slug}/proposals`}
            className="rounded-md border border-neutral-800 bg-neutral-900 px-3 py-1.5 text-xs font-medium text-neutral-200 hover:border-neutral-700 hover:text-white transition"
          >
            Proposals{openProposalCount > 0 ? ` (${openProposalCount})` : ""}
          </Link>

          <Link
            href={`/roadmaps/${roadmap.slug}/changelog`}
            className="rounded-md border border-neutral-800 bg-neutral-900 px-3 py-1.5 text-xs font-medium text-neutral-300 hover:border-neutral-700 hover:text-white transition"
          >
            Changelog
          </Link>

          <Link
            href={
              user ? `/roadmaps/${roadmap.slug}/proposals/new` : "/login"
            }
            className="rounded-md bg-neutral-200 px-3 py-1.5 text-xs font-medium text-neutral-900 hover:bg-white transition"
          >
            + Propose change
          </Link>

          {canModerate && (
            <Link
              href={`/roadmaps/${roadmap.slug}/manage`}
              className="rounded-md border border-neutral-700 bg-neutral-900 px-3 py-1.5 text-xs font-medium text-neutral-200 hover:bg-neutral-800 transition"
            >
              Manage
            </Link>
          )}
        </div>
      </div>

      {/* Header */}
      <header className="space-y-3">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="h1 text-neutral-100">{roadmap.title}</h1>

            {roadmap.status === "draft" && (
              <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-400">
                Draft
              </span>
            )}

            {roadmap.status === "archived" && (
              <span className="rounded-full border border-neutral-700 bg-neutral-900 px-3 py-1 text-xs font-medium text-neutral-400">
                Archived
              </span>
            )}

            {user && roadmapProgressPercent === 100 && totalResources > 0 && (
              <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-400">
                Completed
              </span>
            )}
          </div>

          <div className="flex items-center gap-3">
            <UpvoteButton
              targetType="roadmap"
              targetId={roadmapIdStr}
              initialCount={roadmap.upvoteCount ?? 0}
              initialVoted={Boolean(userRoadmapVote)}
              canVote={Boolean(user)}
              revalidateSlug={roadmap.slug}
              label={`Upvote ${roadmap.title}`}
            />
            <ReportButton
              targetType="roadmap"
              targetId={roadmapIdStr}
              canReport={Boolean(user)}
            />
          </div>
        </div>

        {roadmap.description && (
          <p className="text-sm text-neutral-400 max-w-2xl">
            {roadmap.description}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-2 text-sm text-neutral-400">
          <span className="rounded-full border border-neutral-800 bg-neutral-900 px-3 py-1">
            {roadmap.domain}
          </span>
          {Array.isArray(roadmap.tags) &&
            roadmap.tags.map((tag: string) => (
              <span
                key={tag}
                className="rounded-full border border-neutral-800/80 bg-neutral-950 px-2.5 py-0.5 text-xs text-neutral-400"
              >
                #{tag}
              </span>
            ))}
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

        <div className="rounded-xl border border-neutral-800 bg-neutral-900/50 p-3 sm:p-6">
          <ProgressTimeline
            roadmapId={roadmapIdStr}
            roadmapSlug={roadmap.slug}
            steps={safeSteps}
            completedResources={completedResources}
            canTrackProgress={Boolean(user)}
            currentUserId={user?.id ?? null}
            canModerate={canModerate}
          />
        </div>
      </section>

      {/* Roadmap Discussion */}
      <section className="space-y-4">
        <h2 className="h3 text-neutral-200">Discussion</h2>
        <div className="rounded-xl border border-neutral-800 bg-neutral-900/50 p-4 sm:p-6">
          <CommentThread
            roadmapId={roadmapIdStr}
            roadmapSlug={roadmap.slug}
            targetType="roadmap"
            targetId={roadmapIdStr}
            comments={roadmapComments}
            currentUserId={user?.id ?? null}
            canModerate={canModerate}
          />
        </div>
      </section>
    </div>
  );
}
