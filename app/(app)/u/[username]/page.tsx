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
    <div className="space-y-6 max-w-3xl">
      <header className="wm-window-white overflow-hidden">
        <div className="wm-window-bar font-mono-tech flex items-center justify-between px-3 py-1 text-[10px] font-bold uppercase tracking-widest">
          <span>W:/u/{profileUser.username}</span>
          <span aria-hidden className="flex items-center gap-1">
            <span className="wm-win-dot">_</span>
            <span className="wm-win-dot">□</span>
          </span>
        </div>
        <div className="wm-halftone p-4">
          <div className="wm-surface p-4 space-y-2">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="h1">
                {profileUser.displayName || profileUser.username}
              </h1>
              <span className="font-mono-tech text-xs text-[var(--wm-ink-muted)]">
                @{profileUser.username}
              </span>
              {profileUser.role === "admin" && (
                <span className="wm-badge-accent font-mono-tech px-2 py-0.5 text-[10px] font-bold uppercase">
                  Admin
                </span>
              )}
            </div>

            {profileUser.bio && (
              <p className="text-sm text-[var(--wm-ink)] max-w-2xl">
                {profileUser.bio}
              </p>
            )}

            {joinedDate && (
              <div className="flex items-center gap-4 flex-wrap">
                <p className="font-mono-tech text-[11px] text-[var(--wm-ink-muted)]">
                  Joined {joinedDate}
                </p>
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
          </div>
        </div>
      </header>

      <section className="wm-dashed-box p-4 space-y-3">
        <h2 className="font-mono-tech text-[11px] font-bold uppercase tracking-widest text-[var(--wm-ink)]">
          :: Created &amp; Moderated Roadmaps ({roadmaps.length})
        </h2>

        {roadmaps.length === 0 ? (
          <p className="text-xs text-[var(--wm-ink-muted)]">
            No roadmaps created or moderated yet.
          </p>
        ) : (
          <ul className="grid gap-2.5">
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
                  className="wm-window-white p-3 hover:-translate-y-0.5 transition"
                >
                  <Link
                    href={`/roadmaps/${r.slug}`}
                    className="flex items-center justify-between gap-4"
                  >
                    <div>
                      <p className="text-sm font-bold text-[var(--wm-ink)]">
                        {r.title}
                      </p>
                      <p className="font-mono-tech text-[11px] text-[var(--wm-ink-muted)]">
                        {r.domain}
                      </p>
                    </div>
                    {r.status === "draft" && (
                      <span className="wm-badge-amber font-mono-tech px-2 py-0.5 text-[10px] font-bold uppercase">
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

      <section className="wm-dashed-box p-4 space-y-3">
        <h2 className="font-mono-tech text-[11px] font-bold uppercase tracking-widest text-[var(--wm-ink)]">
          :: Approved Proposals ({approvedProposals.length})
        </h2>

        {approvedProposals.length === 0 ? (
          <p className="text-xs text-[var(--wm-ink-muted)]">
            No approved change proposals yet.
          </p>
        ) : (
          <ul className="grid gap-2.5">
            {approvedProposals.map((p) => {
              const rm = proposalRoadmapMap.get(p.roadmapId.toString());
              const pid = p._id.toString();
              return (
                <li key={pid} className="wm-window-white p-3">
                  {rm ? (
                    <Link
                      href={`/roadmaps/${rm.slug}/proposals/${pid}`}
                      className="flex items-center justify-between gap-4"
                    >
                      <div>
                        <p className="text-sm font-bold text-[var(--wm-ink)]">
                          {p.title}
                        </p>
                        <p className="font-mono-tech text-[11px] text-[var(--wm-ink-muted)]">
                          {rm.title}
                        </p>
                      </div>
                      <span className="wm-badge-accent font-mono-tech px-2 py-0.5 text-[10px] font-bold uppercase">
                        Approved
                      </span>
                    </Link>
                  ) : (
                    <p className="text-sm text-[var(--wm-ink)]">{p.title}</p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {isOwner && (
        <section>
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
