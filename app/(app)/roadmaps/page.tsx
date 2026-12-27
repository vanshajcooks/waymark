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
import ModularTileGrid from "../../../components/motion/ModularTileGrid.client";
import ScrollReveal from "../../../components/motion/ScrollReveal.client";
import AnimatedProgressBar from "../../../components/motion/AnimatedProgressBar.client";
import LcdTelemetryDeck from "../../../components/neocities/LcdTelemetryDeck.client";

interface RoadmapsPageProps {
  searchParams: Promise<{
    q?: string;
    domain?: string;
    tag?: string;
    sort?: string;
  }>;
}

const COMMUNITY_STAMPS = [
  { label: "WAYMARK", tone: "wm-badge-accent" },
  { label: "OPEN SOURCE", tone: "wm-badge-cobalt" },
  { label: "COMMUNITY", tone: "wm-badge-amber" },
  { label: "LIGHT / DARK", tone: "wm-badge-neutral" },
  { label: "MIT LICENSE", tone: "wm-badge-accent" },
];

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
    <div className="grid grid-cols-1 lg:grid-cols-[256px_1fr] gap-5 items-start">
      {/* Left Portal Sidebar */}
      <aside className="space-y-3.5">
        <div className="wm-window-white hidden lg:block overflow-hidden">
          <div className="wm-window-bar font-mono-tech flex items-center justify-between px-2.5 py-1 text-[10px] font-bold uppercase tracking-widest">
            <span>index.sys</span>
            <span aria-hidden className="flex items-center gap-1">
              <span className="wm-win-dot">_</span>
              <span className="wm-win-dot">□</span>
              <span className="wm-win-dot">×</span>
            </span>
          </div>
          <div className="wm-halftone flex items-center justify-between px-3 py-2.5">
            <span className="border border-[var(--wm-border)] bg-[var(--wm-surface)] px-2 py-0.5 font-mono-tech text-base font-bold tracking-[0.18em] text-[var(--wm-cobalt-mid)] lowercase">
              index
            </span>
            <span
              aria-hidden
              className="wm-btn-cobalt grid h-7 w-7 place-items-center text-xs font-bold"
            >
              ↙
            </span>
          </div>
        </div>

        <DirectoryFilters
          initialQuery={q}
          initialDomain={domain}
          initialTag={tag}
          initialSort={sort}
          domains={domains}
          tags={tags}
        />

        {/* Softsignal LCD Oscilloscope + Digital Odometer Telemetry */}
        <LcdTelemetryDeck
          roadmapsCount={facetDocs.length}
          openProposalsCount={openProposalsTotal}
          resourcesCount={totalVerifiedResources}
        />
      </aside>

      {/* Main Content Column */}
      <div className="min-w-0 space-y-4">
        {/* Dual-Mode WebGL Shader + Barcode + 3x3 Interactive Hardware Pad Hero */}
        <section className="grid grid-cols-1 md:grid-cols-[1fr_118px] gap-3 items-stretch">
          <div className="wm-window-white relative overflow-hidden flex flex-col">
            <div className="wm-window-bar relative z-10 font-mono-tech flex items-center justify-between px-3 py-1 text-[10px] font-bold uppercase tracking-widest">
              <span>W:/waymark/roadmaps</span>
              <span aria-hidden className="flex items-center gap-1">
                <span className="wm-win-dot">_</span>
                <span className="wm-win-dot">□</span>
                <span className="wm-win-dot">×</span>
              </span>
            </div>

            <div className="wm-halftone relative flex-1 overflow-hidden p-3.5 sm:p-4 flex flex-col justify-between gap-2.5">
              <VectorheartShader />

              <div className="relative z-10 flex items-start justify-between gap-3 flex-wrap">
                <h1 className="border-[1.5px] border-[var(--wm-border)] bg-[var(--wm-surface)] px-2.5 py-0.5 font-mono-tech text-xl sm:text-2xl font-bold tracking-[0.16em] text-[var(--wm-ink)] lowercase shadow-[2px_2px_0_var(--wm-shadow-soft)]">
                  waymark *
                </h1>
                {user && (
                  <Link
                    href="/roadmaps/new"
                    className="wm-btn-primary font-mono-tech px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider"
                  >
                    + Create roadmap
                  </Link>
                )}
              </div>

              <div className="relative z-10 flex items-end gap-3 flex-wrap">
                <div
                  aria-hidden
                  className="wm-barcode h-5 w-32 sm:w-40 border border-[var(--wm-border)] bg-[var(--wm-surface)]"
                />
                <span className="font-mono-tech border border-[var(--wm-border-soft)] bg-[var(--wm-surface)] px-1.5 py-0.5 text-[10px] tracking-wider text-[var(--wm-ink-muted)]">
                  001 // DIRECTORY
                </span>
              </div>

              <p className="relative z-10 font-mono-tech border border-[var(--wm-border-soft)] bg-[var(--wm-surface)] px-2 py-1 text-[10px] uppercase tracking-wider text-[var(--wm-ink-muted)]">
                Browse roadmaps, track progress, and propose updates.
              </p>
            </div>
          </div>

          <ModularTileGrid />
        </section>

        {/* Status Ticker Ribbon */}
        <div className="wm-ticker font-mono-tech flex items-center justify-between gap-2 px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest">
          <span className="truncate">
            Waymark Directory // Public Roadmaps
          </span>
          <span className="shrink-0">
            {sort === "popular" ? "Sort: Popular" : "Sort: Recent"}
          </span>
        </div>

        {/* User Drafts */}
        {userDrafts.length > 0 && !q && !domain && !tag && (
          <section className="wm-dashed-box p-3.5 space-y-2.5">
            <h2 className="font-mono-tech text-[11px] font-bold uppercase tracking-widest text-[var(--wm-ink)]">
              :: Your Drafts ({userDrafts.length})
            </h2>
            <ul className="grid gap-2.5 sm:grid-cols-2">
              {userDrafts.map(
                (draft: {
                  _id: { toString(): string };
                  slug: string;
                  title: string;
                  domain: string;
                }) => (
                  <li
                    key={draft._id.toString()}
                    className="wm-badge-amber flex items-center justify-between px-3 py-2"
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
                      className="wm-btn-chrome font-mono-tech ml-2 px-2 py-1 text-[10px] font-bold uppercase shrink-0"
                    >
                      Manage →
                    </Link>
                  </li>
                )
              )}
            </ul>
          </section>
        )}

        {/* Published Roadmaps Dashed Frame */}
        <section className="wm-dashed-box p-3 sm:p-4 space-y-3.5">
          <div className="flex items-center justify-between gap-2 flex-wrap border-b border-dashed border-[var(--wm-border-soft)] pb-2">
            <h2 className="font-mono-tech text-[11px] font-bold uppercase tracking-widest text-[var(--wm-ink)]">
              :: Published Roadmaps ({roadmaps.length})
              {q ? ` · "${q}"` : ""}
              {domain ? ` · ${domain}` : ""}
              {tag ? ` · #${tag}` : ""}
            </h2>
            <span className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--wm-ink-muted)]">
              {sort === "popular" ? "Popular ▲" : "Recently Updated"}
            </span>
          </div>

          {roadmaps.length === 0 ? (
            <div className="wm-surface-flat border-dashed p-8 text-center space-y-3">
              <p className="text-sm text-[var(--wm-ink-muted)]">
                No roadmaps match your current filters.
              </p>
              <Link
                href="/roadmaps"
                className="wm-btn-chrome font-mono-tech inline-block px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider"
              >
                Clear all filters
              </Link>
            </div>
          ) : (
            <ScrollReveal>
              <ul className="grid gap-4 md:grid-cols-2">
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
                        className="wm-window ui-transition hover:-translate-y-0.5 hover:shadow-[5px_5px_0_var(--wm-shadow)]"
                      >
                        <Link
                          href={`/roadmaps/${roadmap.slug}`}
                          className="flex h-full flex-col justify-between ui-focus"
                        >
                          <div className="flex flex-col flex-1">
                            {/* Retro OS Window Title Bar with Micro-Controls */}
                            <div className="wm-window-bar font-mono-tech flex items-center justify-between gap-2 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider">
                              <span className="truncate">
                                ↙ {roadmap.domain}
                              </span>
                              <span className="flex items-center gap-1.5 shrink-0">
                                <span className="opacity-90">
                                  {activeSteps.length}S · {totalResources}R
                                </span>
                                <span
                                  aria-hidden
                                  className="hidden sm:inline-flex items-center gap-0.5"
                                >
                                  <span className="wm-win-dot">_</span>
                                  <span className="wm-win-dot">×</span>
                                </span>
                              </span>
                            </div>

                            {/* Neubrutalist Split Body: Left Upvote Rail + Crisp Content */}
                            <div className="flex flex-1 bg-[var(--wm-surface)]">
                              <div className="flex w-12 shrink-0 flex-col items-center justify-center gap-0.5 border-r-[1.5px] border-[var(--wm-border)] bg-[var(--wm-surface-alt)] px-1 py-2.5 font-mono-tech">
                                <span
                                  aria-hidden
                                  className="text-xs font-bold text-[var(--wm-accent-mid)]"
                                >
                                  ▲
                                </span>
                                <span className="text-[11px] font-bold text-[var(--wm-ink)]">
                                  {roadmap.upvoteCount ?? 0}
                                </span>
                              </div>

                              <div className="min-w-0 flex-1 p-3 space-y-2.5">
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

                          {/* Diagonal Hatch-Stripe Footer */}
                          <div className="wm-hatch font-mono-tech flex items-center justify-between border-t-[1.5px] border-[var(--wm-border)] px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider">
                            <span>
                              {user
                                ? progressPercent === 100 && totalResources > 0
                                  ? "Completed ✓"
                                  : `Progress: ${progressPercent}%`
                                : "Public Roadmap"}
                            </span>
                            <span>Open →</span>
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

        {/* Classic 88x31 Neocities Web Stamp Strip */}
        <footer className="wm-dashed-box flex flex-wrap items-center justify-between gap-2 px-3 py-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {COMMUNITY_STAMPS.map((stamp) => (
              <span
                key={stamp.label}
                className={`wm-stamp ${stamp.tone}`}
              >
                {stamp.label}
              </span>
            ))}
          </div>
          <span className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--wm-ink-muted)]">
            waymark.os // open source
          </span>
        </footer>
      </div>
    </div>
  );
}
