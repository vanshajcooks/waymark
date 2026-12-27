import { redirect } from "next/navigation";
import Link from "next/link";
import dbConnect from "../../../lib/db";
import Roadmap from "../../../models/Roadmap";
import User from "../../../models/User";
import Report from "../../../models/Report";
import { createRoadmap, deleteRoadmap } from "../../../actions/admin-roadmaps";
import { resolveReport } from "../../../actions/reports";
import { getAuthenticatedDbUser } from "../../../lib/auth-guards";
import AdminPasswordResetForm from "../../../components/admin/AdminPasswordResetForm.client";

export default async function AdminPage() {
  const admin = await getAuthenticatedDbUser();
  if (!admin || admin.role !== "admin") {
    redirect("/roadmaps");
  }

  await dbConnect();

  const [roadmaps, users, openReports] = await Promise.all([
    Roadmap.find().lean(),
    User.find()
      .select("username role sessionVersion")
      .sort({ username: 1 })
      .lean(),
    Report.find({ status: "open" }).sort({ createdAt: -1 }).limit(50).lean(),
  ]);

  const userNameMap = new Map(
    (
      users as Array<{
        _id: { toString(): string };
        username: string;
        role: string;
      }>
    ).map((u) => [u._id.toString(), u.username])
  );

  const roadmapItems = roadmaps.map(
    (r: {
      _id: { toString(): string };
      title: string;
      domain: string;
      slug: string;
      status?: string;
      steps: unknown[];
    }) => ({
      id: r._id.toString(),
      title: r.title,
      domain: r.domain,
      slug: r.slug,
      status: r.status ?? "published",
      stepCount: Array.isArray(r.steps) ? r.steps.length : 0,
    })
  );

  const userOptions = (
    users as Array<{
      _id: { toString(): string };
      username: string;
      role: string;
    }>
  ).map((u) => ({
    id: u._id.toString(),
    username: u.username,
    role: u.role,
  }));

  return (
    <div className="space-y-8">
      <header className="wm-halftone border border-[var(--wm-border-soft)] p-4">
        <div className="bg-[var(--wm-surface)] border border-[var(--wm-border-soft)] p-3 space-y-1">
          <h1 className="h2">Waymark Admin Console</h1>
          <p className="text-xs text-[var(--wm-ink-muted)]">
            Manage roadmaps, reset user passwords, and triage spam/abuse
            reports.
          </p>
        </div>
      </header>

      {/* Create Roadmap */}
      <section className="wm-window-white">
        <div className="wm-window-bar font-mono-tech px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider">
          ↙ Create New Roadmap
        </div>

        <form action={createRoadmap} className="p-4 sm:p-5 grid gap-3 max-w-md">
          <div className="space-y-1">
            <label
              htmlFor="admin-rm-title"
              className="font-mono-tech text-[10px] font-bold uppercase text-[var(--wm-ink-muted)]"
            >
              Title
            </label>
            <input
              id="admin-rm-title"
              type="text"
              name="title"
              placeholder="Roadmap title"
              className="wm-input w-full px-3 py-1.5 text-sm"
              required
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="admin-rm-slug"
              className="font-mono-tech text-[10px] font-bold uppercase text-[var(--wm-ink-muted)]"
            >
              Slug
            </label>
            <input
              id="admin-rm-slug"
              type="text"
              name="slug"
              placeholder="Slug (e.g. web-development)"
              className="wm-input w-full px-3 py-1.5 text-sm"
              required
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="admin-rm-domain"
              className="font-mono-tech text-[10px] font-bold uppercase text-[var(--wm-ink-muted)]"
            >
              Domain
            </label>
            <input
              id="admin-rm-domain"
              type="text"
              name="domain"
              placeholder="Domain (e.g. Web Development)"
              className="wm-input w-full px-3 py-1.5 text-sm"
              required
            />
          </div>

          <button
            type="submit"
            className="wm-btn-primary font-mono-tech mt-1 w-fit px-4 py-1.5 text-[11px] font-bold uppercase"
          >
            + Create roadmap
          </button>
        </form>
      </section>

      {/* Existing Roadmaps - Mobile Cards (< md) */}
      <section className="wm-dashed-box p-4 space-y-3 md:hidden">
        <h2 className="font-mono-tech text-[11px] font-bold uppercase tracking-widest text-[var(--wm-ink)]">
          :: All Roadmaps ({roadmapItems.length})
        </h2>

        {roadmapItems.length === 0 ? (
          <div className="border border-dashed border-[var(--wm-border-soft)] bg-[var(--wm-surface)] p-4 text-sm text-[var(--wm-ink-muted)]">
            No roadmaps found.
          </div>
        ) : (
          <ul className="space-y-2.5">
            {roadmapItems.map((roadmap) => (
              <li
                key={roadmap.id}
                className="wm-window-white p-3.5 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-bold text-sm text-[var(--wm-ink)] break-words">
                      {roadmap.title}
                    </p>
                    <p className="font-mono-tech text-[10px] text-[var(--wm-ink-muted)]">
                      {roadmap.domain} · /{roadmap.slug}
                    </p>
                  </div>
                  <span className="wm-badge-cobalt font-mono-tech shrink-0 px-2 py-0.5 text-[9px] font-bold uppercase">
                    {roadmap.status}
                  </span>
                </div>

                <div className="flex items-center justify-between border-t border-dashed border-[var(--wm-border-soft)] pt-2 text-xs">
                  <span className="font-mono-tech text-[11px] text-[var(--wm-ink-muted)]">
                    {roadmap.stepCount} steps
                  </span>
                  <div className="flex items-center gap-3">
                    <Link
                      href={`/roadmaps/${roadmap.slug}/manage`}
                      className="font-mono-tech text-[11px] font-bold text-[var(--wm-cobalt-soft-ink)] hover:underline"
                    >
                      Manage
                    </Link>
                    <form action={deleteRoadmap}>
                      <input
                        type="hidden"
                        name="roadmapId"
                        value={roadmap.id}
                      />
                      <button
                        type="submit"
                        className="font-mono-tech text-[11px] font-semibold text-[var(--wm-amber-ink)] hover:underline"
                      >
                        Archive
                      </button>
                    </form>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Existing Roadmaps - Desktop Table (>= md) */}
      <section className="hidden md:block wm-window-white overflow-hidden">
        <div className="wm-window-bar font-mono-tech px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider">
          ↙ All Roadmaps ({roadmapItems.length})
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[var(--wm-surface-alt)] font-mono-tech text-[10px] uppercase tracking-wider text-[var(--wm-ink-muted)] border-b border-[var(--wm-border-soft)]">
              <tr>
                <th className="px-4 py-2.5 text-left font-bold">Title</th>
                <th className="px-4 py-2.5 text-left font-bold">Domain</th>
                <th className="px-4 py-2.5 text-left font-bold">Slug</th>
                <th className="px-4 py-2.5 text-left font-bold">Status</th>
                <th className="px-4 py-2.5 text-left font-bold">Steps</th>
                <th className="px-4 py-2.5 text-left font-bold">Manage</th>
                <th className="px-4 py-2.5 text-left font-bold">Archive</th>
              </tr>
            </thead>

            <tbody>
              {roadmapItems.map((roadmap) => (
                <tr
                  key={roadmap.id}
                  className="border-t border-[var(--wm-border-soft)] hover:bg-[var(--wm-surface-alt)] transition"
                >
                  <td className="px-4 py-2.5 font-semibold text-[var(--wm-ink)]">
                    {roadmap.title}
                  </td>
                  <td className="px-4 py-2.5 text-xs text-[var(--wm-ink-muted)]">
                    {roadmap.domain}
                  </td>
                  <td className="px-4 py-2.5 font-mono-tech text-xs text-[var(--wm-ink-muted)]">
                    {roadmap.slug}
                  </td>
                  <td className="px-4 py-2.5 font-mono-tech text-[10px] uppercase font-bold text-[var(--wm-cobalt-soft-ink)]">
                    {roadmap.status}
                  </td>
                  <td className="px-4 py-2.5 font-mono-tech text-xs text-[var(--wm-ink-muted)]">
                    {roadmap.stepCount}
                  </td>
                  <td className="px-4 py-2.5">
                    <Link
                      href={`/roadmaps/${roadmap.slug}/manage`}
                      className="font-mono-tech text-xs font-bold text-[var(--wm-cobalt-soft-ink)] hover:underline"
                    >
                      Manage
                    </Link>
                  </td>
                  <td className="px-4 py-2.5">
                    <form action={deleteRoadmap}>
                      <input
                        type="hidden"
                        name="roadmapId"
                        value={roadmap.id}
                      />
                      <button
                        type="submit"
                        className="font-mono-tech text-xs font-semibold text-[var(--wm-amber-ink)] hover:underline"
                      >
                        Archive
                      </button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {roadmapItems.length === 0 && (
          <div className="p-4 text-sm text-[var(--wm-ink-muted)]">No roadmaps found.</div>
        )}
      </section>

      {/* Admin Password Reset */}
      <section className="wm-teal-card p-4 sm:p-5 space-y-4">
        <div className="space-y-1 border-b border-dashed border-[var(--wm-border-soft)] pb-2">
          <h2 className="font-mono-tech text-[11px] font-bold uppercase tracking-widest text-[var(--wm-ink)]">
            :: Reset User Password
          </h2>
          <p className="text-xs text-[var(--wm-ink-muted)]">
            Sets a new password and immediately invalidates all active sessions
            for the selected user.
          </p>
        </div>

        <AdminPasswordResetForm users={userOptions} />
      </section>

      {/* Global Spam & Abuse Reports Queue */}
      <section className="wm-dashed-box p-4 sm:p-5 space-y-3">
        <div className="space-y-0.5 border-b border-dashed border-[var(--wm-border-soft)] pb-2">
          <h2 className="font-mono-tech text-[11px] font-bold uppercase tracking-widest text-[var(--wm-ink)]">
            :: Spam &amp; Abuse Reports ({openReports.length})
          </h2>
          <p className="text-xs text-[var(--wm-ink-muted)]">
            Open user reports across roadmaps, proposals, comments, and
            profiles.
          </p>
        </div>

        {openReports.length === 0 ? (
          <p className="text-xs text-[var(--wm-ink-muted)]">No open reports.</p>
        ) : (
          <ul className="space-y-2.5">
            {openReports.map((report) => {
              const reporter =
                userNameMap.get(report.reporterId.toString()) ?? "user";
              return (
                <li
                  key={report._id.toString()}
                  className="wm-badge-danger flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 text-xs"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="wm-badge-danger font-mono-tech px-1.5 py-0.5 text-[9px] font-bold uppercase">
                        {report.reason}
                      </span>
                      <span className="wm-badge-cobalt font-mono-tech px-1.5 py-0.5 text-[9px] font-bold uppercase">
                        {report.targetType}
                      </span>
                      <span className="font-mono-tech text-[10px] text-[var(--wm-ink-muted)] break-all">
                        ID: {report.targetId}
                      </span>
                    </div>
                    {report.note && (
                      <p className="text-[var(--wm-ink)] break-words">
                        {report.note}
                      </p>
                    )}
                    <p className="font-mono-tech text-[10px] text-[var(--wm-ink-muted)]">
                      Reported by @{reporter} ·{" "}
                      {new Date(report.createdAt).toLocaleDateString("en-US")}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <form action={resolveReport}>
                      <input
                        type="hidden"
                        name="reportId"
                        value={report._id.toString()}
                      />
                      <input type="hidden" name="resolution" value="resolved" />
                      <button
                        type="submit"
                        className="wm-btn-primary font-mono-tech px-2.5 py-1 text-[10px] font-bold uppercase"
                      >
                        Resolve
                      </button>
                    </form>
                    <form action={resolveReport}>
                      <input
                        type="hidden"
                        name="reportId"
                        value={report._id.toString()}
                      />
                      <input
                        type="hidden"
                        name="resolution"
                        value="dismissed"
                      />
                      <button
                        type="submit"
                        className="wm-btn-chrome font-mono-tech px-2.5 py-1 text-[10px] font-bold uppercase"
                      >
                        Dismiss
                      </button>
                    </form>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
