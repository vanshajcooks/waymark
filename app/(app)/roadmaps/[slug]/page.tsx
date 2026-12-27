import { notFound } from "next/navigation";
import Link from "next/link";

import dbConnect from "../../../../lib/db";
import Roadmap, { type ResourceType } from "../../../../models/Roadmap";
import Progress from "../../../../models/Progress";
import ChangeProposal from "../../../../models/ChangeProposal";
import ChangelogEntry from "../../../../models/ChangelogEntry";
import Vote from "../../../../models/Vote";
import { getAuthenticatedDbUser } from "../../../../lib/auth-guards";
import {
  canModerateRoadmap,
  canViewRoadmap,
} from "../../../../lib/permissions";
import { PROPOSAL_OPERATION_LABELS } from "../../../../lib/constants";

import ProgressTimeline from "../../../../components/roadmap/ProgressTimeline.client";
import UpvoteButton from "../../../../components/votes/UpvoteButton.client";
import CommentThread, {
  type SerializedComment,
} from "../../../../components/comments/CommentThread.client";
import ReportButton from "../../../../components/reports/ReportButton.client";
import { loadSerializedComments } from "../../../../lib/comments-query";
import VectorheartShader from "../../../../components/motion/VectorheartShader.client";
import ScrollProgressRail from "../../../../components/motion/ScrollProgressRail.client";
import AnimatedProgressBar from "../../../../components/motion/AnimatedProgressBar.client";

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
  const roadmapIdStr = roadmap._id.toString();

  let completedResources: string[] = [];
  const [
    progress,
    openProposals,
    openProposalCount,
    recentChangelog,
    userRoadmapVote,
    userResourceVotes,
    allComments,
  ] = await Promise.all([
    user
      ? Progress.findOne({
          userId: user.id,
          roadmapId: roadmap._id,
        }).lean()
      : null,
    ChangeProposal.find({ roadmapId: roadmap._id, status: "open" })
      .sort({ upvoteCount: -1, createdAt: -1 })
      .limit(3)
      .select("title operation.type upvoteCount")
      .lean(),
    ChangeProposal.countDocuments({
      roadmapId: roadmap._id,
      status: "open",
    }),
    ChangelogEntry.find({ roadmapId: roadmap._id })
      .sort({ roadmapVersion: -1, createdAt: -1 })
      .limit(3)
      .select("roadmapVersion summary createdAt")
      .lean(),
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
    <div className="relative space-y-5">
      <ScrollProgressRail />
      {/* Top Breadcrumb & Quick Actions */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <Link
          href="/roadmaps"
          className="font-mono-tech text-xs font-bold text-[var(--wm-cobalt-soft-ink)] hover:underline"
        >
          ← Back to Roadmaps
        </Link>

        <div className="flex items-center gap-2 flex-wrap">
          <Link
            href={`/roadmaps/${roadmap.slug}/proposals`}
            className="wm-btn-chrome font-mono-tech px-3 py-1 text-[11px] font-bold uppercase tracking-wider"
          >
            Proposals{openProposalCount > 0 ? ` (${openProposalCount})` : ""}
          </Link>

          <Link
            href={`/roadmaps/${roadmap.slug}/changelog`}
            className="wm-btn-chrome font-mono-tech px-3 py-1 text-[11px] font-bold uppercase tracking-wider"
          >
            Changelog
          </Link>

          <Link
            href={user ? `/roadmaps/${roadmap.slug}/proposals/new` : "/login"}
            className="wm-btn-primary font-mono-tech px-3 py-1 text-[11px] font-bold uppercase tracking-wider"
          >
            + Propose change
          </Link>

          {canModerate && (
            <Link
              href={`/roadmaps/${roadmap.slug}/manage`}
              className="wm-btn-cobalt font-mono-tech px-3 py-1 text-[11px] font-bold uppercase tracking-wider"
            >
              Manage
            </Link>
          )}
        </div>
      </div>

      {/* Dual-Mode WebGL Shader OS Window Roadmap Banner */}
      <header className="wm-window-white overflow-hidden">
        <div className="wm-window-bar font-mono-tech flex items-center justify-between px-3 py-1 text-[10px] font-bold uppercase tracking-widest">
          <span className="truncate">
            W:/roadmaps/{roadmap.slug} · v{roadmap.version ?? 1}
          </span>
          <span aria-hidden className="flex items-center gap-1 shrink-0">
            <span className="wm-win-dot">_</span>
            <span className="wm-win-dot">□</span>
            <span className="wm-win-dot">×</span>
          </span>
        </div>

        <div className="wm-halftone relative overflow-hidden p-4 sm:p-5">
          <VectorheartShader />
          <div className="relative z-10 flex items-start justify-between gap-4 flex-wrap">
            <div className="border-[1.5px] border-[var(--wm-border)] bg-[var(--wm-surface)] p-3 sm:p-3.5 shadow-[3px_3px_0_var(--wm-shadow-soft)] space-y-2 max-w-2xl">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="h1">{roadmap.title}</h1>
                <span className="wm-badge-cobalt font-mono-tech px-2 py-0.5 text-[10px] font-bold">
                  v{roadmap.version ?? 1}
                </span>
                {roadmap.status === "draft" && (
                  <span className="wm-badge-amber font-mono-tech px-2 py-0.5 text-[10px] font-bold uppercase">
                    Draft
                  </span>
                )}
                {roadmap.status === "archived" && (
                  <span className="wm-badge-neutral font-mono-tech px-2 py-0.5 text-[10px] font-bold uppercase">
                    Archived
                  </span>
                )}
                {user && roadmapProgressPercent === 100 && totalResources > 0 && (
                  <span className="wm-badge-accent font-mono-tech px-2 py-0.5 text-[10px] font-bold uppercase">
                    Completed ✓
                  </span>
                )}
              </div>

              {roadmap.description && (
                <p className="text-xs sm:text-sm text-[var(--wm-ink-muted)]">
                  {roadmap.description}
                </p>
              )}

              <div className="font-mono-tech flex flex-wrap items-center gap-1.5 text-[10px] uppercase tracking-wider text-[var(--wm-ink-muted)]">
                <span className="wm-badge-cobalt px-2 py-0.5 font-bold">
                  {roadmap.domain}
                </span>
                {Array.isArray(roadmap.tags) &&
                  roadmap.tags.map((tag: string) => (
                    <span key={tag} className="wm-badge-accent px-2 py-0.5">
                      #{tag}
                    </span>
                  ))}
                <span className="px-1">{totalResources} resources</span>
              </div>
            </div>

            <div className="flex items-center gap-3 border-[1.5px] border-[var(--wm-border)] bg-[var(--wm-surface)] px-3 py-2 shadow-[3px_3px_0_var(--wm-shadow-soft)]">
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
        </div>
      </header>

      {/* Overall Progress Strip */}
      {user ? (
        <section className="wm-surface flex items-center gap-3 px-3.5 py-2.5">
          <span className="font-mono-tech text-[11px] font-bold uppercase tracking-wider text-[var(--wm-ink)] shrink-0">
            Progress
          </span>
          <div className="flex-1">
            <AnimatedProgressBar
              percent={roadmapProgressPercent}
              heightClass="h-3"
            />
          </div>
          <span className="wm-odometer px-2 py-0.5 text-[10px] font-bold shrink-0">
            {roadmapProgressPercent}% ({completedResourcesCount}/{totalResources})
          </span>
        </section>
      ) : (
        <div className="wm-badge-cobalt border-dashed px-4 py-2.5 text-xs">
          <Link
            href="/login"
            className="font-bold underline underline-offset-4 hover:opacity-80"
          >
            Sign in
          </Link>{" "}
          or{" "}
          <Link
            href="/register"
            className="font-bold underline underline-offset-4 hover:opacity-80"
          >
            create an account
          </Link>{" "}
          to track your progress, upvote resources, and propose updates.
        </div>
      )}

      {/* Main 2-Column Portal Layout */}
      <div className="grid grid-cols-1 xl:grid-cols-[1fr_300px] gap-5 items-start">
        <div className="min-w-0 space-y-5">
          {/* Learning Path Dashed Container */}
          <section className="wm-dashed-box p-3 sm:p-4 space-y-4">
            <div className="font-mono-tech flex items-center justify-between border-b border-dashed border-[var(--wm-border-soft)] pb-2 text-[11px] font-bold uppercase tracking-widest text-[var(--wm-ink)]">
              <span>:: Learning Path ({safeSteps.length} Steps)</span>
              <span className="text-[10px] text-[var(--wm-ink-muted)]">
                Progress saved
              </span>
            </div>

            <ProgressTimeline
              roadmapId={roadmapIdStr}
              roadmapSlug={roadmap.slug}
              steps={safeSteps}
              completedResources={completedResources}
              canTrackProgress={Boolean(user)}
              currentUserId={user?.id ?? null}
              canModerate={canModerate}
            />
          </section>

          {/* Roadmap Discussion */}
          <section className="wm-dashed-box p-3.5 sm:p-4 space-y-3">
            <div className="font-mono-tech border-b border-dashed border-[var(--wm-border-soft)] pb-2 text-[11px] font-bold uppercase tracking-widest text-[var(--wm-ink)]">
              :: Roadmap Discussion
            </div>
            <CommentThread
              roadmapId={roadmapIdStr}
              roadmapSlug={roadmap.slug}
              targetType="roadmap"
              targetId={roadmapIdStr}
              comments={roadmapComments}
              currentUserId={user?.id ?? null}
              canModerate={canModerate}
            />
          </section>
        </div>

        {/* Right Community Governance Sidebar */}
        <aside className="space-y-4">
          {/* Open Proposals OS Window */}
          <div className="wm-window">
            <div className="wm-window-bar font-mono-tech flex items-center justify-between px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider">
              <span>↙ Open Proposals</span>
              <span>{openProposalCount} Open</span>
            </div>
            <div className="bg-[var(--wm-surface)] p-3 space-y-2.5">
              {openProposals.length === 0 ? (
                <p className="text-xs text-[var(--wm-ink-muted)]">
                  No open change proposals right now.
                </p>
              ) : (
                <ul className="space-y-2.5">
                  {openProposals.map((p) => (
                    <li
                      key={p._id.toString()}
                      className="border-b border-dashed border-[var(--wm-border-soft)] pb-2 last:border-b-0 last:pb-0"
                    >
                      <span className="wm-badge-amber font-mono-tech px-1.5 py-0.5 text-[9px] font-bold uppercase">
                        {PROPOSAL_OPERATION_LABELS[p.operation.type] ??
                          p.operation.type}
                      </span>
                      <Link
                        href={`/roadmaps/${roadmap.slug}/proposals/${p._id.toString()}`}
                        className="mt-1 block text-xs font-semibold text-[var(--wm-ink)] hover:text-[var(--wm-cobalt-mid)] hover:underline"
                      >
                        {p.title}
                      </Link>
                      <span className="font-mono-tech text-[10px] text-[var(--wm-ink-muted)]">
                        ▲ {p.upvoteCount ?? 0}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <Link
              href={`/roadmaps/${roadmap.slug}/proposals`}
              className="wm-hatch font-mono-tech flex items-center justify-between border-t-[1.5px] border-[var(--wm-border)] px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider hover:underline"
            >
              <span>Review Queue</span>
              <span>View All →</span>
            </Link>
          </div>

          {/* Recent Changelog Hardware Card */}
          <div className="wm-teal-card p-3.5 space-y-2.5">
            <div className="font-mono-tech flex items-center justify-between border-b border-dashed border-[var(--wm-border-soft)] pb-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--wm-ink)]">
              <span>:: Recent Changelog</span>
              <span className="wm-odometer px-1.5 py-0.5 text-[9px]">
                v{roadmap.version ?? 1}
              </span>
            </div>
            {recentChangelog.length === 0 ? (
              <p className="text-xs text-[var(--wm-ink-muted)]">
                No merged changes logged yet.
              </p>
            ) : (
              <ul className="space-y-2">
                {recentChangelog.map((entry) => (
                  <li
                    key={entry._id.toString()}
                    className="wm-surface-flat px-2.5 py-2 text-xs"
                  >
                    <span className="font-mono-tech mr-1.5 font-bold text-[var(--wm-accent-soft-ink)]">
                      v{entry.roadmapVersion}
                    </span>
                    <span>{entry.summary}</span>
                  </li>
                ))}
              </ul>
            )}
            <Link
              href={`/roadmaps/${roadmap.slug}/changelog`}
              className="font-mono-tech inline-block text-[10px] font-bold uppercase tracking-wider text-[var(--wm-cobalt-soft-ink)] underline underline-offset-4"
            >
              Full changelog →
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
