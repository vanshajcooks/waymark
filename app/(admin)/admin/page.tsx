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
    <div className="space-y-10 sm:space-y-12">
      {/* Header */}
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">Roadmaps</h1>
        <p className="text-sm text-neutral-400">
          Create, edit, and manage learning roadmaps.
        </p>
      </header>

      {/* Create Roadmap */}
      <section className="rounded-lg border border-neutral-800 bg-neutral-900 p-4 sm:p-6 space-y-4">
        <h2 className="text-sm font-medium text-neutral-200">
          Create new roadmap
        </h2>

        <form action={createRoadmap} className="grid gap-3 max-w-md">
          <div className="space-y-1">
            <label htmlFor="admin-rm-title" className="text-xs text-neutral-400">
              Title
            </label>
            <input
              id="admin-rm-title"
              type="text"
              name="title"
              placeholder="Roadmap title"
              className="w-full rounded border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm text-neutral-100 placeholder:text-neutral-500 focus:outline-none focus:border-neutral-600"
              required
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="admin-rm-slug" className="text-xs text-neutral-400">
              Slug
            </label>
            <input
              id="admin-rm-slug"
              type="text"
              name="slug"
              placeholder="Slug (e.g. web-development)"
              className="w-full rounded border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm text-neutral-100 placeholder:text-neutral-500 focus:outline-none focus:border-neutral-600"
              required
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="admin-rm-domain" className="text-xs text-neutral-400">
              Domain
            </label>
            <input
              id="admin-rm-domain"
              type="text"
              name="domain"
              placeholder="Domain (e.g. Web Development)"
              className="w-full rounded border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm text-neutral-100 placeholder:text-neutral-500 focus:outline-none focus:border-neutral-600"
              required
            />
          </div>

          <button
            type="submit"
            className="mt-2 w-fit rounded bg-neutral-100 px-4 py-2 text-sm font-medium text-neutral-900 hover:bg-white transition"
          >
            Create roadmap
          </button>
        </form>
      </section>

      {/* Existing Roadmaps — Mobile Cards (< md) */}
      <section className="space-y-3 md:hidden">
        <h2 className="text-sm font-medium text-neutral-300">
          All roadmaps ({roadmapItems.length})
        </h2>

        {roadmapItems.length === 0 ? (
          <div className="rounded-lg border border-neutral-800 p-4 text-sm text-neutral-500">
            No roadmaps found.
          </div>
        ) : (
          <ul className="space-y-3">
            {roadmapItems.map((roadmap) => (
              <li
                key={roadmap.id}
                className="rounded-lg border border-neutral-800 bg-neutral-900/60 p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-medium text-neutral-100 break-words">
                      {roadmap.title}
                    </p>
                    <p className="text-xs text-neutral-400">
                      {roadmap.domain} · /{roadmap.slug}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full border border-neutral-700 bg-neutral-950 px-2.5 py-0.5 text-[11px] capitalize text-neutral-300">
                    {roadmap.status}
                  </span>
                </div>

                <div className="flex items-center justify-between border-t border-neutral-800 pt-2.5 text-xs">
                  <span className="text-neutral-400">
                    {roadmap.stepCount} steps
                  </span>
                  <div className="flex items-center gap-4">
                    <Link
                      href={`/roadmaps/${roadmap.slug}/manage`}
                      className="font-medium text-neutral-200 hover:text-white transition"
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
                        className="text-neutral-400 hover:text-amber-400 transition"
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

      {/* Existing Roadmaps — Desktop Table (>= md) */}
      <section className="hidden md:block rounded-lg border border-neutral-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-neutral-900 text-neutral-400">
              <tr>
                <th className="px-4 py-3 text-left font-medium">Title</th>
                <th className="px-4 py-3 text-left font-medium">Domain</th>
                <th className="px-4 py-3 text-left font-medium">Slug</th>
                <th className="px-4 py-3 text-left font-medium">Status</th>
                <th className="px-4 py-3 text-left font-medium">Steps</th>
                <th className="px-4 py-3 text-left font-medium">Manage</th>
                <th className="px-4 py-3 text-left font-medium">Archive</th>
              </tr>
            </thead>

            <tbody>
              {roadmapItems.map((roadmap) => (
                <tr
                  key={roadmap.id}
                  className="border-t border-neutral-800 hover:bg-neutral-900/50 transition"
                >
                  <td className="px-4 py-3 font-medium">{roadmap.title}</td>
                  <td className="px-4 py-3 text-neutral-300">
                    {roadmap.domain}
                  </td>
                  <td className="px-4 py-3 text-neutral-500">{roadmap.slug}</td>
                  <td className="px-4 py-3 text-xs capitalize text-neutral-400">
                    {roadmap.status}
                  </td>
                  <td className="px-4 py-3 text-neutral-400">
                    {roadmap.stepCount}
                  </td>
                  <td className="px-4 py-3">
                    <Link
                      href={`/roadmaps/${roadmap.slug}/manage`}
                      className="text-neutral-300 hover:text-white transition"
                    >
                      Manage
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    <form action={deleteRoadmap}>
                      <input
                        type="hidden"
                        name="roadmapId"
                        value={roadmap.id}
                      />
                      <button
                        type="submit"
                        className="text-neutral-500 hover:text-amber-400 transition"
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
          <div className="p-4 text-sm text-neutral-500">No roadmaps found.</div>
        )}
      </section>

      {/* Admin Password Reset */}
      <section className="rounded-lg border border-neutral-800 bg-neutral-900 p-4 sm:p-6 space-y-4">
        <div className="space-y-1">
          <h2 className="text-sm font-medium text-neutral-200">
            Reset user password
          </h2>
          <p className="text-xs text-neutral-400">
            Sets a new password and immediately invalidates all active sessions
            for the selected user.
          </p>
        </div>

        <AdminPasswordResetForm users={userOptions} />
      </section>

      {/* Global Spam & Abuse Reports Queue */}
      <section className="rounded-lg border border-neutral-800 bg-neutral-900 p-4 sm:p-6 space-y-4">
        <div className="space-y-1">
          <h2 className="text-sm font-medium text-neutral-200">
            Spam &amp; abuse reports ({openReports.length})
          </h2>
          <p className="text-xs text-neutral-400">
            Open user reports across roadmaps, proposals, comments, and
            profiles.
          </p>
        </div>

        {openReports.length === 0 ? (
          <p className="text-xs text-neutral-500">No open reports.</p>
        ) : (
          <ul className="space-y-3">
            {openReports.map((report) => {
              const reporter =
                userNameMap.get(report.reporterId.toString()) ?? "user";
              return (
                <li
                  key={report._id.toString()}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded border border-neutral-800 bg-neutral-950 p-3 text-xs"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="rounded border border-red-500/30 bg-red-500/10 px-2 py-0.5 text-[10px] uppercase text-red-300">
                        {report.reason}
                      </span>
                      <span className="rounded border border-neutral-700 bg-neutral-900 px-2 py-0.5 text-[10px] uppercase text-neutral-300">
                        {report.targetType}
                      </span>
                      <span className="text-neutral-400 break-all">
                        ID: {report.targetId}
                      </span>
                    </div>
                    {report.note && (
                      <p className="text-neutral-200 break-words">
                        {report.note}
                      </p>
                    )}
                    <p className="text-neutral-500">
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
                        className="rounded border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-xs text-emerald-300 hover:bg-emerald-500/25 transition"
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
                        className="rounded border border-neutral-700 bg-neutral-900 px-2.5 py-1 text-xs text-neutral-300 hover:text-white transition"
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
