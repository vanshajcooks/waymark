import dbConnect from "../../../lib/db";
import Roadmap from "../../../models/Roadmap";
import Progress from "../../../models/Progress";
import ChangeProposal from "../../../models/ChangeProposal";
import Link from "next/link";
import { getAuthenticatedDbUser } from "../../../lib/auth-guards";
import {
  buildRoadmapDirectoryQuery,
  buildRoadmapDirectorySort,
  normalizeDirectorySort,
} from "../../../lib/roadmap-directory";
import DirectoryFilters from "../../../components/roadmap/DirectoryFilters.client";
import VectorheartShader from "../../../components/motion/VectorheartShader.client";
import ScrollReveal from "../../../components/motion/ScrollReveal.client";
import AnimatedProgressBar from "../../../components/motion/AnimatedProgressBar.client";

interface RoadmapsPageProps {
  searchParams: Promise<{
    q?: string;
    domain?: string;
    tag?: string;
    sort?: string;
  }>;
}

export default async function RoadmapsPage({
  searchParams,
}: RoadmapsPageProps) {
  const [user, sp] = await Promise.all([
    getAuthenticatedDbUser(),
    searchParams,
  ]);

  const q = sp.q?.trim() ?? "";
  const domain = sp.domain?.trim() ?? "";
  const tag = sp.tag?.trim().toLowerCase() ?? "";
  const sort = normalizeDirectorySort(sp.sort);

  await dbConnect();

  const query = buildRoadmapDirectoryQuery({ q, domain, tag });
  const sortSpec = buildRoadmapDirectorySort(sort);
  const publishedFilter = {
    $or: [{ status: "published" }, { status: { $exists: false } }],
  };

  const [roadmaps, userDrafts, facetDocs, openProposalsTotal] =
    await Promise.all([
      Roadmap.find(query)
        .sort(sortSpec)
        .select(
          "title description domain slug tags upvoteCount contentUpdatedAt steps"
        )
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
      Roadmap.find(publishedFilter).select("domain tags steps").lean(),
      ChangeProposal.countDocuments({ status: "open" }),
    ]);

  const domains = Array.from(
    new Set(
      facetDocs
        .map((d) => d.domain?.trim())
        .filter((d): d is string => Boolean(d))
    )
  ).sort((a, b) => a.localeCompare(b));

  const tags = Array.from(
    new Set(facetDocs.flatMap((d) => (Array.isArray(d.tags) ? d.tags : [])))
  ).sort((a, b) => a.localeCompare(b));

  const totalVerifiedResources = facetDocs.reduce((acc, doc) => {
    const steps = Array.isArray(doc.steps) ? doc.steps : [];
    return (
      acc +
      steps
        .filter((s) => !s.archivedAt)
        .reduce(
          (sAcc, s) =>
            sAcc +
            (Array.isArray(s.resources)
              ? s.resources.filter((r) => !r.archivedAt).length
              : 0),
          0
        )
    );
  }, 0);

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
    <div className="grid grid-cols-1 lg:grid-cols-[270px_1fr] gap-6 items-start">
      {/* Left Sticky Filter & Stats Sidebar */}
      <aside className="space-y-4 lg:sticky lg:top-20">
        <DirectoryFilters
          initialQuery={q}
          initialDomain={domain}
          initialTag={tag}
          initialSort={sort}
          domains={domains}
          tags={tags}
        />

        {/* Compact Live Library Stats */}
        <div className="wm-card hidden lg:block p-4 space-y-2.5">
          <h2 className="font-mono-tech text-[11px] font-bold uppercase tracking-wider text-[var(--wm-ink)] border-b border-dashed border-[var(--wm-border-soft)] pb-2">
            Library Overview
          </h2>
          <dl className="space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <dt className="text-[var(--wm-ink-muted)]">Published roadmaps</dt>
              <dd className="font-mono-tech font-bold text-[var(--wm-ink)]">
                {facetDocs.length}
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-[var(--wm-ink-muted)]">Curated resources</dt>
              <dd className="font-mono-tech font-bold text-[var(--wm-ink)]">
                {totalVerifiedResources}
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-[var(--wm-ink-muted)]">Open proposals</dt>
              <dd className="font-mono-tech font-bold text-[var(--wm-accent-soft-ink)]">
                {openProposalsTotal}
              </dd>
            </div>
          </dl>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="min-w-0 space-y-5">
        {/* Clean, Purposeful Hero with Ambient Dual-Mode Shader */}
        <section className="wm-card relative overflow-hidden">
          <VectorheartShader />

          <div className="relative z-10 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1.5 max-w-2xl bg-[var(--wm-surface)]/92 border-[1.5px] border-[var(--wm-border)] p-4 shadow-[2px_2px_0_var(--wm-shadow-soft)]">
              <h1 className="h1">Community Learning Roadmaps</h1>
              <p className="text-sm text-[var(--wm-ink-muted)]">
                Browse structured paths, track your progress, and propose
                updates reviewed by roadmap moderators.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              {user ? (
                <Link
                  href="/roadmaps/new"
                  className="wm-btn-primary font-mono-tech px-4 py-2 text-xs font-bold uppercase tracking-wider ui-focus"
                >
                  + Create roadmap
                </Link>
              ) : (
                <Link
                  href="/register"
                  className="wm-btn-primary font-mono-tech px-4 py-2 text-xs font-bold uppercase tracking-wider ui-focus"
                >
                  Join to contribute
                </Link>
              )}

              <Link
                href={
                  sort === "popular" ? "/roadmaps" : "/roadmaps?sort=popular"
                }
                className="wm-btn font-mono-tech px-3.5 py-2 text-xs font-bold uppercase tracking-wider ui-focus"
              >
                {sort === "popular" ? "Sort: Recent" : "Sort: Popular"}
              </Link>
            </div>
          </div>
        </section>

        {/* User Drafts */}
        {userDrafts.length > 0 && !q && !domain && !tag && (
          <section className="wm-dashed-box p-4 space-y-3">
            <h2 className="font-mono-tech text-xs font-bold uppercase tracking-wider text-[var(--wm-ink)]">
              Your Drafts ({userDrafts.length})
            </h2>
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {userDrafts.map(
                (draft: {
                  _id: { toString(): string };
                  slug: string;
                  title: string;
                  domain: string;
                }) => (
                  <li
                    key={draft._id.toString()}
                    className="wm-badge-amber flex items-center justify-between gap-3 px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold truncate">
                        {draft.title}
                      </p>
                      <p className="font-mono-tech text-[10px] opacity-85">
                        {draft.domain}
                      </p>
                    </div>
                    <Link
                      href={`/roadmaps/${draft.slug}/manage`}
                      className="wm-btn font-mono-tech px-2.5 py-1 text-[10px] font-bold uppercase shrink-0"
                    >
                      Manage →
                    </Link>
                  </li>
                )
              )}
            </ul>
          </section>
        )}

        {/* Directory Header & Active Filters Summary */}
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-3 flex-wrap border-b-[1.5px] border-[var(--wm-border)] pb-2.5">
            <h2 className="font-mono-tech text-xs font-bold uppercase tracking-wider text-[var(--wm-ink)]">
              Published Roadmaps ({roadmaps.length})
              {q ? ` · "${q}"` : ""}
              {domain ? ` · ${domain}` : ""}
              {tag ? ` · #${tag}` : ""}
            </h2>

            <div className="flex items-center gap-2">
              <span className="font-mono-tech text-[11px] uppercase tracking-wider text-[var(--wm-ink-muted)]">
                {sort === "popular" ? "Popular first" : "Recently updated"}
              </span>
              {(q || domain || tag || sort !== "recent") && (
                <Link
                  href="/roadmaps"
                  className="wm-btn font-mono-tech px-2 py-0.5 text-[10px] font-bold uppercase"
                >
                  Clear
                </Link>
              )}
            </div>
          </div>

          {roadmaps.length === 0 ? (
            <div className="wm-card p-10 text-center space-y-3">
              <p className="text-sm text-[var(--wm-ink-muted)]">
                No roadmaps match your current filters.
              </p>
              <Link
                href="/roadmaps"
                className="wm-btn font-mono-tech inline-block px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider"
              >
                Clear all filters
              </Link>
            </div>
          ) : (
            <ScrollReveal>
              <ul className="grid gap-4 grid-cols-1 md:grid-cols-2 xl:grid-cols-3">
                {roadmaps.map(
                  (roadmap: {
                    _id: { toString(): string };
                    slug: string;
                    title: string;
                    description?: string;
                    domain: string;
                    tags?: string[];
                    upvoteCount?: number;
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
                            Math.round(
                              (completedResources / totalResources) * 100
                            )
                          );

                    return (
                      <li
                        key={roadmap._id.toString()}
                        data-wm-reveal
                        className="wm-card ui-transition hover:-translate-y-0.5 hover:shadow-[5px_5px_0_var(--wm-shadow)]"
                      >
                        <Link
                          href={`/roadmaps/${roadmap.slug}`}
                          className="flex h-full flex-col justify-between ui-focus"
                        >
                          <div className="flex flex-col flex-1">
                            {/* Clean Domain & Count Header */}
                            <div className="wm-card-header font-mono-tech flex items-center justify-between gap-2 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider">
                              <span className="truncate text-[var(--wm-primary-soft-ink)]">
                                {roadmap.domain}
                              </span>
                              <span className="shrink-0 text-[var(--wm-ink-muted)]">
                                {activeSteps.length} steps · {totalResources}{" "}
                                res
                              </span>
                            </div>

                            {/* Split Body: Upvote Rail + Card Info */}
                            <div className="flex flex-1 bg-[var(--wm-surface)]">
                              <div className="flex w-12 shrink-0 flex-col items-center justify-center gap-0.5 border-r border-[var(--wm-border-soft)] bg-[var(--wm-surface-alt)] px-1 py-3 font-mono-tech">
                                <span
                                  aria-hidden
                                  className="text-xs font-bold text-[var(--wm-primary)]"
                                >
                                  ▲
                                </span>
                                <span className="text-[11px] font-bold text-[var(--wm-ink)]">
                                  {roadmap.upvoteCount ?? 0}
                                </span>
                              </div>

                              <div className="min-w-0 flex-1 p-3.5 space-y-2.5">
                                <h3 className="text-[15px] font-bold leading-snug text-[var(--wm-ink)] break-words">
                                  {roadmap.title}
                                </h3>

                                {roadmap.description && (
                                  <p className="text-xs text-[var(--wm-ink-muted)] line-clamp-2">
                                    {roadmap.description}
                                  </p>
                                )}

                                {Array.isArray(roadmap.tags) &&
                                  roadmap.tags.length > 0 && (
                                    <div className="flex flex-wrap gap-1">
                                      {roadmap.tags.slice(0, 4).map((t) => (
                                        <span
                                          key={t}
                                          className="wm-badge-accent font-mono-tech px-1.5 py-0.5 text-[10px]"
                                        >
                                          #{t}
                                        </span>
                                      ))}
                                    </div>
                                  )}

                                {user && (
                                  <div className="pt-0.5">
                                    <AnimatedProgressBar
                                      percent={progressPercent}
                                      heightClass="h-2.5"
                                    />
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Card Action Footer */}
                          <div className="wm-hatch font-mono-tech flex items-center justify-between border-t border-[var(--wm-border-soft)] px-3 py-2 text-[10px] font-bold uppercase tracking-wider">
                            <span className="text-[var(--wm-ink-muted)]">
                              {user
                                ? progressPercent === 100 && totalResources > 0
                                  ? "Completed"
                                  : `Progress: ${progressPercent}%`
                                : "Public roadmap"}
                            </span>
                            <span className="text-[var(--wm-primary-soft-ink)]">
                              Open →
                            </span>
                          </div>
                        </Link>
                      </li>
                    );
                  }
                )}
              </ul>
            </ScrollReveal>
          )}
        </section>
      </div>
    </div>
  );
}
