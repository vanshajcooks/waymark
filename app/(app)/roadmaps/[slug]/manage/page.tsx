import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import dbConnect from "../../../../../lib/db";
import Roadmap from "../../../../../models/Roadmap";
import User from "../../../../../models/User";
import ResourceFlag from "../../../../../models/ResourceFlag";
import { resolveResourceFlag } from "../../../../../actions/flags";
import { getAuthenticatedDbUser } from "../../../../../lib/auth-guards";
import {
  canManageModerators,
  canModerateRoadmap,
} from "../../../../../lib/permissions";
import { RESOURCE_TYPES, type ResourceType } from "../../../../../lib/constants";
import {
  addRoadmapResource,
  addRoadmapStep,
  archiveRoadmapResource,
  archiveRoadmapStep,
  moveRoadmapResource,
  moveRoadmapStep,
  restoreRoadmapResource,
  restoreRoadmapStep,
  setRoadmapStatus,
  updateRoadmapMeta,
  updateRoadmapResource,
  updateRoadmapStep,
} from "../../../../../actions/roadmaps";
import ModeratorManager from "../../../../../components/roadmap/ModeratorManager.client";

interface ManagePageProps {
  params: Promise<{ slug: string }>;
}

export default async function ManageRoadmapPage({ params }: ManagePageProps) {
  const user = await getAuthenticatedDbUser();
  if (!user) {
    redirect("/login");
  }

  const { slug } = await params;

  await dbConnect();

  const roadmapDoc = await Roadmap.findOne({ slug }).lean();
  if (!roadmapDoc) {
    notFound();
  }

  if (!canModerateRoadmap(user, roadmapDoc)) {
    redirect(`/roadmaps/${slug}`);
  }

  const canManageMods = canManageModerators(user, roadmapDoc);
  const roadmapId = roadmapDoc._id.toString();

  const [ownerDoc, modDocs, openFlags] = await Promise.all([
    roadmapDoc.createdBy
      ? User.findById(roadmapDoc.createdBy).select("username").lean()
      : null,
    Array.isArray(roadmapDoc.moderators) && roadmapDoc.moderators.length > 0
      ? User.find({ _id: { $in: roadmapDoc.moderators } })
          .select("username")
          .lean()
      : [],
    ResourceFlag.find({ roadmapId: roadmapDoc._id, status: "open" })
      .sort({ createdAt: -1 })
      .lean(),
  ]);

  const flagReporterIds = Array.from(
    new Set(openFlags.map((f) => f.reporterId.toString()))
  );
  const flagReporters =
    flagReporterIds.length > 0
      ? await User.find({ _id: { $in: flagReporterIds } })
          .select("username")
          .lean()
      : [];
  const flagReporterMap = new Map(
    (
      flagReporters as Array<{ _id: { toString(): string }; username: string }>
    ).map((u) => [u._id.toString(), u.username])
  );

  const moderators = (
    modDocs as Array<{ _id: { toString(): string }; username: string }>
  ).map((m) => ({
    id: m._id.toString(),
    username: m.username,
  }));

  const allSteps = (roadmapDoc.steps ?? []).map((step) => ({
    id: step.id ?? step._id?.toString() ?? "",
    title: step.title,
    description: step.description ?? "",
    archivedAt: step.archivedAt ?? null,
    resources: (step.resources ?? []).map((res) => ({
      id: res.id ?? res._id?.toString() ?? "",
      title: res.title,
      url: res.url,
      type: res.type as ResourceType,
      isFree: res.isFree,
      archivedAt: res.archivedAt ?? null,
    })),
  }));

  const activeSteps = allSteps.filter((s) => !s.archivedAt);
  const archivedSteps = allSteps.filter((s) => Boolean(s.archivedAt));
  const currentStatus = roadmapDoc.status ?? "published";

  return (
    <div className="space-y-10">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <Link
          href={`/roadmaps/${roadmapDoc.slug}`}
          className="text-sm text-neutral-400 hover:text-neutral-200 transition"
        >
          ← View roadmap
        </Link>

        <div className="flex items-center gap-2">
          <span className="rounded-full border border-neutral-700 bg-neutral-900 px-3 py-1 text-xs capitalize text-neutral-300">
            Status: {currentStatus}
          </span>

          {currentStatus !== "published" && (
            <form action={setRoadmapStatus}>
              <input type="hidden" name="roadmapId" value={roadmapId} />
              <input type="hidden" name="status" value="published" />
              <button
                type="submit"
                className="rounded bg-emerald-500/20 border border-emerald-500/40 px-3 py-1 text-xs font-medium text-emerald-300 hover:bg-emerald-500/30 transition"
              >
                Publish
              </button>
            </form>
          )}

          {currentStatus !== "draft" && (
            <form action={setRoadmapStatus}>
              <input type="hidden" name="roadmapId" value={roadmapId} />
              <input type="hidden" name="status" value="draft" />
              <button
                type="submit"
                className="rounded border border-neutral-700 bg-neutral-900 px-3 py-1 text-xs text-neutral-300 hover:bg-neutral-800 transition"
              >
                Move to Draft
              </button>
            </form>
          )}

          {currentStatus !== "archived" && (
            <form action={setRoadmapStatus}>
              <input type="hidden" name="roadmapId" value={roadmapId} />
              <input type="hidden" name="status" value="archived" />
              <button
                type="submit"
                className="rounded border border-neutral-800 bg-neutral-950 px-3 py-1 text-xs text-neutral-400 hover:text-red-400 transition"
              >
                Archive
              </button>
            </form>
          )}
        </div>
      </div>

      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight text-neutral-100">
          Manage: {roadmapDoc.title}
        </h1>
        <p className="text-sm text-neutral-400">
          Edit details, steps, and resources. Steps and resources are archived
          rather than deleted so learner progress is kept.
        </p>
      </header>

      {/* Metadata */}
      <section className="rounded-lg border border-neutral-800 bg-neutral-900 p-4 sm:p-6 space-y-4">
        <h2 className="text-sm font-medium text-neutral-200">
          Roadmap details
        </h2>

        <form action={updateRoadmapMeta} className="grid gap-3 max-w-lg">
          <input type="hidden" name="roadmapId" value={roadmapId} />

          <div className="space-y-1">
            <label htmlFor="meta-title" className="text-xs text-neutral-400">
              Title
            </label>
            <input
              id="meta-title"
              type="text"
              name="title"
              defaultValue={roadmapDoc.title}
              required
              className="w-full rounded border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm text-neutral-100 focus:outline-none focus:border-neutral-600"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="meta-slug" className="text-xs text-neutral-400">
              Slug
            </label>
            <input
              id="meta-slug"
              type="text"
              name="slug"
              defaultValue={roadmapDoc.slug}
              required
              className="w-full rounded border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm text-neutral-100 focus:outline-none focus:border-neutral-600"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="meta-domain" className="text-xs text-neutral-400">
              Category / Domain
            </label>
            <input
              id="meta-domain"
              type="text"
              name="domain"
              defaultValue={roadmapDoc.domain}
              required
              className="w-full rounded border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm text-neutral-100 focus:outline-none focus:border-neutral-600"
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="meta-description"
              className="text-xs text-neutral-400"
            >
              Description
            </label>
            <textarea
              id="meta-description"
              name="description"
              defaultValue={roadmapDoc.description ?? ""}
              rows={2}
              placeholder="Description"
              className="w-full rounded border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm text-neutral-100 focus:outline-none focus:border-neutral-600"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="meta-tags" className="text-xs text-neutral-400">
              Tags (comma-separated)
            </label>
            <input
              id="meta-tags"
              type="text"
              name="tags"
              defaultValue={(roadmapDoc.tags ?? []).join(", ")}
              placeholder="Tags (comma-separated)"
              className="w-full rounded border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm text-neutral-100 focus:outline-none focus:border-neutral-600"
            />
          </div>

          <button
            type="submit"
            className="mt-1 w-fit rounded bg-neutral-100 px-4 py-2 text-xs font-medium text-neutral-900 hover:bg-white transition"
          >
            Save details
          </button>
        </form>
      </section>

      {/* Moderators */}
      <ModeratorManager
        roadmapId={roadmapId}
        ownerUsername={ownerDoc?.username ?? null}
        moderators={moderators}
        canManage={canManageMods}
      />

      {/* Moderator Flag Queue */}
      <section className="rounded-lg border border-neutral-800 bg-neutral-900 p-4 sm:p-6 space-y-4">
        <div className="space-y-1">
          <h2 className="text-sm font-medium text-neutral-200">
            Flagged resources queue ({openFlags.length})
          </h2>
          <p className="text-xs text-neutral-400">
            Broken or outdated resource flags reported by learners.
          </p>
        </div>

        {openFlags.length === 0 ? (
          <p className="text-xs text-neutral-500">No open flags.</p>
        ) : (
          <ul className="space-y-3">
            {openFlags.map((flag) => {
              const step = allSteps.find((s) => s.id === flag.stepId);
              const res = step?.resources.find((r) => r.id === flag.resourceId);
              const reporter =
                flagReporterMap.get(flag.reporterId.toString()) ?? "user";
              return (
                <li
                  key={flag._id.toString()}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded border border-neutral-800 bg-neutral-950 p-3 text-xs"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="rounded border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[10px] uppercase text-amber-300">
                        {flag.reason.replace("_", " ")}
                      </span>
                      <span className="font-medium text-neutral-100">
                        {res?.title ?? flag.resourceId}
                      </span>
                    </div>
                    {flag.note && (
                      <p className="text-neutral-300 break-words">
                        {flag.note}
                      </p>
                    )}
                    <p className="text-neutral-500">
                      Flagged by @{reporter} in step &quot;
                      {step?.title ?? flag.stepId}&quot;
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <form action={resolveResourceFlag}>
                      <input
                        type="hidden"
                        name="flagId"
                        value={flag._id.toString()}
                      />
                      <input type="hidden" name="resolution" value="resolved" />
                      <button
                        type="submit"
                        className="rounded border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-xs text-emerald-300 hover:bg-emerald-500/25 transition"
                      >
                        Resolve
                      </button>
                    </form>
                    <form action={resolveResourceFlag}>
                      <input
                        type="hidden"
                        name="flagId"
                        value={flag._id.toString()}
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

      {/* Steps */}
      <section className="space-y-6">
        <h2 className="text-sm font-medium text-neutral-200">
          Steps ({activeSteps.length})
        </h2>

        <form
          action={addRoadmapStep}
          className="rounded-lg border border-neutral-800 bg-neutral-900 p-6 grid gap-3 max-w-lg"
        >
          <input type="hidden" name="roadmapId" value={roadmapId} />
          <input
            type="text"
            name="title"
            placeholder="New step title"
            required
            className="rounded border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm placeholder:text-neutral-500 focus:outline-none focus:border-neutral-600"
          />
          <textarea
            name="description"
            placeholder="Short description (optional)"
            rows={2}
            className="rounded border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm placeholder:text-neutral-500 focus:outline-none focus:border-neutral-600"
          />
          <button
            type="submit"
            className="w-fit rounded bg-neutral-100 px-4 py-2 text-xs font-medium text-neutral-900 hover:bg-white transition"
          >
            Add step
          </button>
        </form>

        <div className="space-y-5">
          {activeSteps.map((step) => {
            const activeResources = step.resources.filter((r) => !r.archivedAt);
            const archivedResources = step.resources.filter((r) =>
              Boolean(r.archivedAt)
            );

            return (
              <div
                key={step.id}
                className="rounded-lg border border-neutral-800 bg-neutral-900 p-4 sm:p-6 space-y-5"
              >
                <div className="flex items-start justify-between gap-4">
                  <form action={updateRoadmapStep} className="space-y-2 flex-1">
                    <input type="hidden" name="roadmapId" value={roadmapId} />
                    <input type="hidden" name="stepId" value={step.id} />

                    <input
                      type="text"
                      name="title"
                      defaultValue={step.title}
                      required
                      className="w-full rounded border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm focus:outline-none focus:border-neutral-600"
                    />
                    <textarea
                      name="description"
                      defaultValue={step.description}
                      rows={2}
                      className="w-full rounded border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm focus:outline-none focus:border-neutral-600"
                    />
                    <button
                      type="submit"
                      className="rounded border border-neutral-700 bg-neutral-900 px-2.5 py-1 text-xs text-neutral-200 hover:bg-neutral-800 hover:text-white transition"
                    >
                      Save step
                    </button>
                  </form>

                  <div className="flex flex-col items-end gap-2 text-xs">
                    <form
                      action={async () => {
                        "use server";
                        await moveRoadmapStep(roadmapId, step.id, "up");
                      }}
                    >
                      <button
                        type="submit"
                        aria-label="Move step up"
                        className="rounded border border-neutral-800 px-2 py-0.5 text-neutral-400 hover:border-neutral-700 hover:text-white transition"
                      >
                        ↑
                      </button>
                    </form>
                    <form
                      action={async () => {
                        "use server";
                        await moveRoadmapStep(roadmapId, step.id, "down");
                      }}
                    >
                      <button
                        type="submit"
                        aria-label="Move step down"
                        className="rounded border border-neutral-800 px-2 py-0.5 text-neutral-400 hover:border-neutral-700 hover:text-white transition"
                      >
                        ↓
                      </button>
                    </form>
                    <form action={archiveRoadmapStep}>
                      <input type="hidden" name="roadmapId" value={roadmapId} />
                      <input type="hidden" name="stepId" value={step.id} />
                      <button className="text-neutral-500 hover:text-amber-400 transition">
                        Archive
                      </button>
                    </form>
                  </div>
                </div>

                {/* Active Resources */}
                <div className="space-y-3 border-t border-neutral-800 pt-4">
                  <h3 className="text-xs font-medium text-neutral-400">
                    Resources ({activeResources.length})
                  </h3>

                  {activeResources.map((res) => (
                    <div
                      key={res.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded border border-neutral-800/80 bg-neutral-950/60 p-3"
                    >
                      <form
                        action={updateRoadmapResource}
                        className="flex flex-wrap items-center gap-2 flex-1 min-w-0"
                      >
                        <input
                          type="hidden"
                          name="roadmapId"
                          value={roadmapId}
                        />
                        <input type="hidden" name="stepId" value={step.id} />
                        <input type="hidden" name="resourceId" value={res.id} />

                        <input
                          type="text"
                          name="title"
                          aria-label="Resource title"
                          defaultValue={res.title}
                          required
                          className="w-full sm:w-auto rounded border border-neutral-800 bg-neutral-950 px-2.5 py-1.5 text-xs text-neutral-100"
                        />
                        <input
                          type="url"
                          name="url"
                          aria-label="Resource URL"
                          defaultValue={res.url}
                          required
                          className="w-full sm:w-auto sm:min-w-[200px] sm:flex-1 rounded border border-neutral-800 bg-neutral-950 px-2.5 py-1.5 text-xs text-neutral-100"
                        />
                        <select
                          name="type"
                          aria-label="Resource type"
                          defaultValue={res.type}
                          className="rounded border border-neutral-800 bg-neutral-950 px-2 py-1.5 text-xs text-neutral-100"
                        >
                          {RESOURCE_TYPES.map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                        </select>
                        <select
                          name="isFree"
                          aria-label="Resource cost"
                          defaultValue={
                            res.isFree === true
                              ? "true"
                              : res.isFree === false
                                ? "false"
                                : ""
                          }
                          className="rounded border border-neutral-800 bg-neutral-950 px-2 py-1.5 text-xs text-neutral-100"
                        >
                          <option value="">Cost: Unknown</option>
                          <option value="true">Free</option>
                          <option value="false">Paid</option>
                        </select>

                        <button
                          type="submit"
                          className="rounded border border-neutral-700 bg-neutral-900 px-2.5 py-1 text-xs text-neutral-200 hover:bg-neutral-800 hover:text-white transition"
                        >
                          Save
                        </button>
                      </form>

                      <div className="flex items-center gap-2 text-xs">
                        <form
                          action={async () => {
                            "use server";
                            await moveRoadmapResource(
                              roadmapId,
                              step.id,
                              res.id,
                              "up"
                            );
                          }}
                        >
                          <button
                            type="submit"
                            aria-label="Move resource up"
                            className="rounded border border-neutral-800 px-1.5 py-0.5 text-neutral-400 hover:border-neutral-700 hover:text-white transition"
                          >
                            ↑
                          </button>
                        </form>
                        <form
                          action={async () => {
                            "use server";
                            await moveRoadmapResource(
                              roadmapId,
                              step.id,
                              res.id,
                              "down"
                            );
                          }}
                        >
                          <button
                            type="submit"
                            aria-label="Move resource down"
                            className="rounded border border-neutral-800 px-1.5 py-0.5 text-neutral-400 hover:border-neutral-700 hover:text-white transition"
                          >
                            ↓
                          </button>
                        </form>
                        <form action={archiveRoadmapResource}>
                          <input
                            type="hidden"
                            name="roadmapId"
                            value={roadmapId}
                          />
                          <input type="hidden" name="stepId" value={step.id} />
                          <input
                            type="hidden"
                            name="resourceId"
                            value={res.id}
                          />
                          <button className="text-neutral-500 hover:text-amber-400">
                            Archive
                          </button>
                        </form>
                      </div>
                    </div>
                  ))}

                  {/* Add Resource */}
                  <form
                    action={addRoadmapResource}
                    className="flex flex-wrap items-center gap-2 pt-2"
                  >
                    <input type="hidden" name="roadmapId" value={roadmapId} />
                    <input type="hidden" name="stepId" value={step.id} />
                    <input
                      type="text"
                      name="title"
                      placeholder="Resource title"
                      required
                      className="w-full sm:w-auto rounded border border-neutral-800 bg-neutral-950 px-2.5 py-1.5 text-xs text-neutral-100"
                    />
                    <input
                      type="url"
                      name="url"
                      placeholder="https://..."
                      required
                      className="w-full sm:w-auto sm:min-w-[200px] sm:flex-1 rounded border border-neutral-800 bg-neutral-950 px-2.5 py-1.5 text-xs text-neutral-100"
                    />
                    <select
                      name="type"
                      defaultValue="article"
                      className="rounded border border-neutral-800 bg-neutral-950 px-2.5 py-1.5 text-xs text-neutral-100"
                    >
                      {RESOURCE_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                    <select
                      name="isFree"
                      defaultValue=""
                      className="rounded border border-neutral-800 bg-neutral-950 px-2.5 py-1.5 text-xs text-neutral-100"
                    >
                      <option value="">Cost: Unknown</option>
                      <option value="true">Free</option>
                      <option value="false">Paid</option>
                    </select>
                    <button
                      type="submit"
                      className="rounded bg-neutral-200 px-3 py-1.5 text-xs font-medium text-neutral-900 hover:bg-white transition"
                    >
                      Add resource
                    </button>
                  </form>

                  {/* Archived Resources */}
                  {archivedResources.length > 0 && (
                    <details className="pt-2 text-xs text-neutral-500">
                      <summary className="cursor-pointer hover:text-neutral-300">
                        Archived resources ({archivedResources.length})
                      </summary>
                      <ul className="mt-2 space-y-1.5">
                        {archivedResources.map((res) => (
                          <li
                            key={res.id}
                            className="flex items-center justify-between rounded border border-neutral-800/60 bg-neutral-950/40 px-3 py-1.5"
                          >
                            <span className="line-through">{res.title}</span>
                            <form action={restoreRoadmapResource}>
                              <input
                                type="hidden"
                                name="roadmapId"
                                value={roadmapId}
                              />
                              <input
                                type="hidden"
                                name="stepId"
                                value={step.id}
                              />
                              <input
                                type="hidden"
                                name="resourceId"
                                value={res.id}
                              />
                              <button className="text-neutral-300 hover:text-white">
                                Restore
                              </button>
                            </form>
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Archived Steps */}
        {archivedSteps.length > 0 && (
          <details className="rounded-lg border border-neutral-800 bg-neutral-900/50 p-4 text-sm text-neutral-400">
            <summary className="cursor-pointer hover:text-neutral-200">
              Archived steps ({archivedSteps.length})
            </summary>
            <ul className="mt-3 space-y-2">
              {archivedSteps.map((step) => (
                <li
                  key={step.id}
                  className="flex items-center justify-between rounded border border-neutral-800 bg-neutral-950 px-3 py-2 text-xs"
                >
                  <span className="line-through">{step.title}</span>
                  <form action={restoreRoadmapStep}>
                    <input type="hidden" name="roadmapId" value={roadmapId} />
                    <input type="hidden" name="stepId" value={step.id} />
                    <button className="text-neutral-300 hover:text-white">
                      Restore
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>
    </div>
  );
}
