import { notFound } from "next/navigation";
import Link from "next/link";
import dbConnect from "../../../../lib/db";
import User from "../../../../models/User";
import Roadmap from "../../../../models/Roadmap";
import ChangeProposal from "../../../../models/ChangeProposal";
import { getAuthenticatedDbUser } from "../../../../lib/auth-guards";
import EditProfileForm from "../../../../components/profile/EditProfileForm.client";
import ReportButton from "../../../../components/reports/ReportButton.client";

interface ProfilePageProps {
  params: Promise<{
    username: string;
  }>;
}

export default async function PublicProfilePage({ params }: ProfilePageProps) {
  const { username } = await params;
  const normalized = decodeURIComponent(username).trim().toLowerCase();

  await dbConnect();

  const profileUser = await User.findOne({ username: normalized })
    .select("username displayName bio role createdAt")
    .lean();

  if (!profileUser) {
    notFound();
  }

  const viewer = await getAuthenticatedDbUser();
  const isOwner = viewer?.id === profileUser._id.toString();

  const roadmapFilter = isOwner
    ? {
        $or: [
          { createdBy: profileUser._id },
          { moderators: profileUser._id },
        ],
      }
    : {
        $and: [
          {
            $or: [
              { createdBy: profileUser._id },
              { moderators: profileUser._id },
            ],
          },
          { $or: [{ status: "published" }, { status: { $exists: false } }] },
        ],
      };

  const [roadmaps, approvedProposals] = await Promise.all([
    Roadmap.find(roadmapFilter)
      .select("slug title domain status")
      .sort({ updatedAt: -1 })
      .lean(),
    ChangeProposal.find({
      authorId: profileUser._id,
      status: "approved",
    })
      .select("title roadmapId createdAt")
      .sort({ createdAt: -1 })
      .limit(10)
      .lean(),
  ]);

  const proposalRoadmapIds = Array.from(
    new Set(approvedProposals.map((p) => p.roadmapId.toString()))
  );
  const proposalRoadmaps =
    proposalRoadmapIds.length > 0
      ? await Roadmap.find({ _id: { $in: proposalRoadmapIds } })
          .select("slug title")
          .lean()
      : [];
  const proposalRoadmapMap = new Map(
    proposalRoadmaps.map((r) => [
      r._id.toString(),
      { slug: r.slug, title: r.title },
    ])
  );

  const joinedDate = profileUser.createdAt
    ? new Date(profileUser.createdAt).toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
      })
    : null;

  return (
    <div className="space-y-10">
      <header className="space-y-2">
        <div className="flex items-center gap-3 flex-wrap">
          <h1 className="text-2xl font-semibold text-neutral-100">
            {profileUser.displayName || profileUser.username}
          </h1>
          <span className="text-sm text-neutral-500">
            @{profileUser.username}
          </span>
          {profileUser.role === "admin" && (
            <span className="rounded-full border border-neutral-700 bg-neutral-900 px-2.5 py-0.5 text-[11px] text-neutral-300">
              Admin
            </span>
          )}
        </div>

        {profileUser.bio && (
          <p className="text-sm text-neutral-300 max-w-2xl">
            {profileUser.bio}
          </p>
        )}

        {joinedDate && (
          <div className="flex items-center gap-4 flex-wrap">
            <p className="text-xs text-neutral-500">Joined {joinedDate}</p>
            {viewer && !isOwner && (
              <ReportButton
                targetType="user"
                targetId={profileUser._id.toString()}
                canReport={true}
                label="Report user"
              />
            )}
          </div>
        )}
      </header>

      <section className="space-y-4">
        <h2 className="text-sm font-medium text-neutral-300">
          Created & Moderated Roadmaps
        </h2>

        {roadmaps.length === 0 ? (
          <p className="text-sm text-neutral-500">
            No roadmaps created or moderated yet.
          </p>
        ) : (
          <ul className="grid gap-3 max-w-2xl">
            {roadmaps.map(
              (r: {
                _id: { toString(): string };
                slug: string;
                title: string;
                domain: string;
                status?: string;
              }) => (
                <li
                  key={r._id.toString()}
                  className="rounded-lg border border-neutral-800 bg-neutral-900/50 p-4 hover:border-neutral-700 transition"
                >
                  <Link
                    href={`/roadmaps/${r.slug}`}
                    className="flex items-center justify-between gap-4"
                  >
                    <div>
                      <p className="text-sm font-medium text-neutral-100">
                        {r.title}
                      </p>
                      <p className="text-xs text-neutral-400">{r.domain}</p>
                    </div>
                    {r.status === "draft" && (
                      <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-[11px] text-amber-400">
                        Draft
                      </span>
                    )}
                  </Link>
                </li>
              )
            )}
          </ul>
        )}
      </section>

      <section className="space-y-4">
        <h2 className="text-sm font-medium text-neutral-300">
          Approved Proposals ({approvedProposals.length})
        </h2>

        {approvedProposals.length === 0 ? (
          <p className="text-sm text-neutral-500">
            No approved change proposals yet.
          </p>
        ) : (
          <ul className="grid gap-3 max-w-2xl">
            {approvedProposals.map((p) => {
              const rm = proposalRoadmapMap.get(p.roadmapId.toString());
              const pid = p._id.toString();
              return (
                <li
                  key={pid}
                  className="rounded-lg border border-neutral-800 bg-neutral-900/50 p-4 hover:border-neutral-700 transition"
                >
                  {rm ? (
                    <Link
                      href={`/roadmaps/${rm.slug}/proposals/${pid}`}
                      className="flex items-center justify-between gap-4"
                    >
                      <div>
                        <p className="text-sm font-medium text-neutral-100">
                          {p.title}
                        </p>
                        <p className="text-xs text-neutral-400">{rm.title}</p>
                      </div>
                      <span className="text-xs text-emerald-400">Approved</span>
                    </Link>
                  ) : (
                    <p className="text-sm text-neutral-200">{p.title}</p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {isOwner && (
        <section className="pt-2">
          <EditProfileForm
            username={profileUser.username}
            displayName={profileUser.displayName ?? ""}
            bio={profileUser.bio ?? ""}
          />
        </section>
      )}
    </div>
  );
}
