import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import dbConnect from "../../../../../../lib/db";
import Roadmap from "../../../../../../models/Roadmap";
import { getAuthenticatedDbUser } from "../../../../../../lib/auth-guards";
import { canViewRoadmap } from "../../../../../../lib/permissions";
import type { ResourceType } from "../../../../../../lib/constants";
import ProposalForm from "../../../../../../components/proposals/ProposalForm.client";

interface NewProposalPageProps {
  params: Promise<{ slug: string }>;
}

export default async function NewProposalPage({
  params,
}: NewProposalPageProps) {
  const user = await getAuthenticatedDbUser();
  if (!user) {
    redirect("/login");
  }

  const { slug } = await params;
  await dbConnect();

  const roadmap = await Roadmap.findOne({ slug }).lean();
  if (!roadmap || !canViewRoadmap(user, roadmap)) {
    notFound();
  }

  const activeSteps = (roadmap.steps ?? [])
    .filter((s) => !s.archivedAt)
    .map((s) => ({
      id: s.id ?? s._id?.toString() ?? "",
      title: s.title,
      description: s.description ?? "",
      resources: (s.resources ?? [])
        .filter((r) => !r.archivedAt)
        .map((r) => ({
          id: r.id ?? r._id?.toString() ?? "",
          title: r.title,
          url: r.url,
          type: r.type as ResourceType,
          isFree: r.isFree,
        })),
    }));

  return (
    <div className="space-y-5 max-w-2xl">
      <div>
        <Link
          href={`/roadmaps/${roadmap.slug}/proposals`}
          className="font-mono-tech text-xs font-bold text-[var(--wm-cobalt-soft-ink)] hover:underline"
        >
          ← Back to Proposals
        </Link>
      </div>

      <header className="wm-window-white overflow-hidden">
        <div className="wm-window-bar font-mono-tech flex items-center justify-between px-3 py-1 text-[10px] font-bold uppercase tracking-widest">
          <span>W:/roadmaps/{roadmap.slug}/proposals/new</span>
          <span aria-hidden className="flex items-center gap-1">
            <span className="wm-win-dot">_</span>
            <span className="wm-win-dot">□</span>
          </span>
        </div>
        <div className="wm-halftone p-4">
          <div className="wm-surface p-3 space-y-1">
            <h1 className="h2">Propose a change to {roadmap.title}</h1>
            <p className="text-xs text-[var(--wm-ink-muted)]">
              Your proposal will be reviewed by roadmap moderators and recorded
              in the changelog once approved.
            </p>
          </div>
        </div>
      </header>

      <ProposalForm
        roadmapId={roadmap._id.toString()}
        roadmapSlug={roadmap.slug}
        steps={activeSteps}
      />
    </div>
  );
}
