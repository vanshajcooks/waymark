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

export default async function NewProposalPage({ params }: NewProposalPageProps) {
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
    <div className="space-y-8">
      <div>
        <Link
          href={`/roadmaps/${roadmap.slug}/proposals`}
          className="text-sm text-neutral-400 hover:text-neutral-200 transition"
        >
          ← Back to Proposals
        </Link>
      </div>

      <header className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight text-neutral-100">
          Propose a change to {roadmap.title}
        </h1>
        <p className="text-sm text-neutral-400">
          Your proposal will be reviewed by roadmap moderators and recorded in
          the changelog once approved.
        </p>
      </header>

      <ProposalForm
        roadmapId={roadmap._id.toString()}
        roadmapSlug={roadmap.slug}
        steps={activeSteps}
      />
    </div>
  );
}
