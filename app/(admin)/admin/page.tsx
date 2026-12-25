import { redirect } from "next/navigation";
import dbConnect from "../../../lib/db";
import Roadmap from "../../../models/Roadmap";
import User from "../../../models/User";
import {
  createRoadmap,
  deleteRoadmap,
  resetUserPassword,
} from "../../../actions/admin-roadmaps";
import { getAuthenticatedDbUser } from "../../../lib/auth-guards";
import Link from "next/link";

export default async function AdminPage() {
  const admin = await getAuthenticatedDbUser();
  if (!admin || admin.role !== "admin") {
    redirect("/roadmaps");
  }

  await dbConnect();

  const [roadmaps, users] = await Promise.all([
    Roadmap.find().lean(),
    User.find().select("username role sessionVersion").sort({ username: 1 }).lean(),
  ]);

  return (
    <div className="space-y-12">
      {/* Header */}
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">Roadmaps</h1>
        <p className="text-sm text-neutral-400">
          Create, edit, and manage learning roadmaps.
        </p>
      </header>

      {/* Create Roadmap */}
      <section className="rounded-lg border border-neutral-800 bg-neutral-900 p-6 space-y-4">
        <h2 className="text-sm font-medium text-neutral-200">
          Create new roadmap
        </h2>

        <form action={createRoadmap} className="grid gap-3 max-w-md">
          <input
            type="text"
            name="title"
            placeholder="Roadmap title"
            className="rounded border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm placeholder:text-neutral-500 focus:outline-none focus:border-neutral-600"
            required
          />

          <input
            type="text"
            name="slug"
            placeholder="Slug (e.g. web-development)"
            className="rounded border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm placeholder:text-neutral-500 focus:outline-none focus:border-neutral-600"
            required
          />

          <input
            type="text"
            name="domain"
            placeholder="Domain (e.g. Web Development)"
            className="rounded border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm placeholder:text-neutral-500 focus:outline-none focus:border-neutral-600"
            required
          />

          <button
            type="submit"
            className="mt-2 w-fit rounded bg-neutral-100 px-4 py-2 text-sm font-medium text-neutral-900 hover:bg-white transition"
          >
            Create roadmap
          </button>
        </form>
      </section>

      {/* Existing Roadmaps */}
      <section className="rounded-lg border border-neutral-800 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-neutral-900 text-neutral-400">
            <tr>
              <th className="px-4 py-3 text-left font-medium">Title</th>
              <th className="px-4 py-3 text-left font-medium">Domain</th>
              <th className="px-4 py-3 text-left font-medium">Slug</th>
              <th className="px-4 py-3 text-left font-medium">Status</th>
              <th className="px-4 py-3 text-left font-medium">Steps</th>
              <th className="px-4 py-3 text-left font-medium">Edit</th>
              <th className="px-4 py-3 text-left font-medium">Archive</th>
            </tr>
          </thead>

          <tbody>
            {roadmaps.map(
              (roadmap: {
                _id: { toString(): string };
                title: string;
                domain: string;
                slug: string;
                status?: string;
                steps: unknown[];
              }) => (
              <tr
                key={roadmap._id.toString()}
                className="border-t border-neutral-800 hover:bg-neutral-900/50 transition"
              >
                <td className="px-4 py-3 font-medium">{roadmap.title}</td>

                <td className="px-4 py-3 text-neutral-300">{roadmap.domain}</td>

                <td className="px-4 py-3 text-neutral-500">{roadmap.slug}</td>

                <td className="px-4 py-3 text-xs capitalize text-neutral-400">
                  {roadmap.status ?? "published"}
                </td>

                <td className="px-4 py-3 text-neutral-400">
                  {roadmap.steps.length}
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
                      value={roadmap._id.toString()}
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

        {roadmaps.length === 0 && (
          <div className="p-4 text-sm text-neutral-500">No roadmaps found.</div>
        )}
      </section>

      {/* Admin Password Reset */}
      <section className="rounded-lg border border-neutral-800 bg-neutral-900 p-6 space-y-4">
        <div className="space-y-1">
          <h2 className="text-sm font-medium text-neutral-200">
            Reset user password
          </h2>
          <p className="text-xs text-neutral-400">
            Sets a new password and immediately invalidates all active sessions
            for the selected user.
          </p>
        </div>

        <form action={resetUserPassword} className="grid gap-3 max-w-md">
          <select
            name="userId"
            required
            className="rounded border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm text-neutral-100 focus:outline-none focus:border-neutral-600"
          >
            <option value="">Select user...</option>
            {users.map(
              (u: {
                _id: { toString(): string };
                username: string;
                role: string;
              }) => (
                <option key={u._id.toString()} value={u._id.toString()}>
                  {u.username} ({u.role})
                </option>
              )
            )}
          </select>

          <input
            type="password"
            name="newPassword"
            placeholder="New password (min 8 characters)"
            minLength={8}
            maxLength={128}
            required
            className="rounded border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm placeholder:text-neutral-500 focus:outline-none focus:border-neutral-600"
          />

          <button
            type="submit"
            className="mt-1 w-fit rounded bg-neutral-100 px-4 py-2 text-sm font-medium text-neutral-900 hover:bg-white transition"
          >
            Reset password
          </button>
        </form>
      </section>
    </div>
  );
}
