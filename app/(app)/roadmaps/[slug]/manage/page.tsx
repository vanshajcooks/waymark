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
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <Link
          href={`/roadmaps/${roadmapDoc.slug}`}
          className="font-mono-tech text-xs font-semibold text-[var(--wm-cobalt-soft-ink)] hover:underline"
        >
          ← View roadmap
        </Link>

        <div className="flex items-center gap-2 flex-wrap">
          <span className="wm-badge-cobalt font-mono-tech px-2.5 py-1 text-[10px] font-bold uppercase">
            Status: {currentStatus}
          </span>

          {currentStatus !== "published" && (
            <form action={setRoadmapStatus}>
              <input type="hidden" name="roadmapId" value={roadmapId} />
              <input type="hidden" name="status" value="published" />
              <button
                type="submit"
                className="wm-btn-primary font-mono-tech px-3 py-1 text-[10px] font-bold uppercase"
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
                className="wm-btn-chrome font-mono-tech px-3 py-1 text-[10px] font-bold uppercase"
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
                className="wm-btn-chrome font-mono-tech px-3 py-1 text-[10px] font-bold uppercase text-[var(--wm-danger-ink)]"
              >
                Archive
              </button>
            </form>
          )}
        </div>
      </div>

      <header className="wm-halftone border border-[var(--wm-border-soft)] p-4">
        <div className="bg-[var(--wm-surface)] border border-[var(--wm-border-soft)] p-3 space-y-1">
          <h1 className="h2">Manage: {roadmapDoc.title}</h1>
          <p className="text-xs text-[var(--wm-ink-muted)]">
            Edit details, steps, and resources. Steps and resources are archived
            rather than deleted so learner progress is kept.
          </p>
        </div>
      </header>

      {/* Metadata */}
      <section className="wm-window-white">
        <div className="wm-window-bar font-mono-tech px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider">
          ↙ Roadmap Details
        </div>

        <form action={updateRoadmapMeta} className="p-4 sm:p-5 grid gap-3 max-w-lg">
          <input type="hidden" name="roadmapId" value={roadmapId} />

          <div className="space-y-1">
            <label
              htmlFor="meta-title"
              className="font-mono-tech text-[10px] font-bold uppercase text-[var(--wm-ink-muted)]"
            >
              Title
            </label>
            <input
              id="meta-title"
              type="text"
              name="title"
              defaultValue={roadmapDoc.title}
              required
              className="wm-input w-full px-3 py-1.5 text-sm"
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="meta-slug"
              className="font-mono-tech text-[10px] font-bold uppercase text-[var(--wm-ink-muted)]"
            >
              Slug
            </label>
            <input
              id="meta-slug"
              type="text"
              name="slug"
              defaultValue={roadmapDoc.slug}
              required
              className="wm-input w-full px-3 py-1.5 text-sm"
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="meta-domain"
              className="font-mono-tech text-[10px] font-bold uppercase text-[var(--wm-ink-muted)]"
            >
              Category / Domain
            </label>
            <input
              id="meta-domain"
              type="text"
              name="domain"
              defaultValue={roadmapDoc.domain}
              required
              className="wm-input w-full px-3 py-1.5 text-sm"
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="meta-description"
              className="font-mono-tech text-[10px] font-bold uppercase text-[var(--wm-ink-muted)]"
            >
              Description
            </label>
            <textarea
              id="meta-description"
              name="description"
              defaultValue={roadmapDoc.description ?? ""}
              rows={2}
              placeholder="Description"
              className="wm-input w-full px-3 py-1.5 text-sm"
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="meta-tags"
              className="font-mono-tech text-[10px] font-bold uppercase text-[var(--wm-ink-muted)]"
            >
              Tags (comma-separated)
            </label>
            <input
              id="meta-tags"
              type="text"
              name="tags"
              defaultValue={(roadmapDoc.tags ?? []).join(", ")}
              placeholder="Tags (comma-separated)"
              className="wm-input w-full px-3 py-1.5 text-sm"
            />
          </div>

          <button
            type="submit"
            className="wm-btn-primary font-mono-tech mt-1 w-fit px-4 py-1.5 text-[11px] font-bold uppercase"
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
      <section className="wm-dashed-box p-4 sm:p-5 space-y-3">
        <div className="space-y-0.5 border-b border-dashed border-[var(--wm-border-soft)] pb-2">
          <h2 className="font-mono-tech text-[11px] font-bold uppercase tracking-widest text-[var(--wm-ink)]">
            :: Flagged Resources Queue ({openFlags.length})
          </h2>
          <p className="text-xs text-[var(--wm-ink-muted)]">
            Broken or outdated resource flags reported by learners.
          </p>
        </div>

        {openFlags.length === 0 ? (
          <p className="text-xs text-[var(--wm-ink-muted)]">No open flags.</p>
        ) : (
          <ul className="space-y-2.5">
            {openFlags.map((flag) => {
              const step = allSteps.find((s) => s.id === flag.stepId);
              const res = step?.resources.find((r) => r.id === flag.resourceId);
              const reporter =
                flagReporterMap.get(flag.reporterId.toString()) ?? "user";
              return (
                <li
                  key={flag._id.toString()}
                  className="wm-badge-amber flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 text-xs"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="wm-badge-amber font-mono-tech px-1.5 py-0.5 text-[9px] font-bold uppercase">
                        {flag.reason.replace("_", " ")}
                      </span>
                      <span className="font-bold text-[var(--wm-ink)]">
                        {res?.title ?? flag.resourceId}
                      </span>
                    </div>
                    {flag.note && (
                      <p className="text-[var(--wm-ink)] break-words">{flag.note}</p>
                    )}
                    <p className="font-mono-tech text-[10px] text-[var(--wm-ink-muted)]">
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
                        className="wm-btn-primary font-mono-tech px-2.5 py-1 text-[10px] font-bold uppercase"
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

      {/* Steps */}
      <section className="wm-dashed-box p-4 sm:p-5 space-y-5">
        <h2 className="font-mono-tech border-b border-dashed border-[var(--wm-border-soft)] pb-2 text-[11px] font-bold uppercase tracking-widest text-[var(--wm-ink)]">
          :: Steps ({activeSteps.length})
        </h2>

        <form
          action={addRoadmapStep}
          className="border border-[var(--wm-border-soft)] bg-[var(--wm-surface-alt)] p-4 grid gap-3 max-w-lg"
        >
          <input type="hidden" name="roadmapId" value={roadmapId} />
          <input
            type="text"
            name="title"
            aria-label="New step title"
            placeholder="New step title"
            required
            className="wm-input px-3 py-1.5 text-sm"
          />
          <textarea
            name="description"
            aria-label="New step description"
            placeholder="Short description (optional)"
            rows={2}
            className="wm-input px-3 py-1.5 text-sm"
          />
          <button
            type="submit"
            className="wm-btn-primary font-mono-tech w-fit px-4 py-1.5 text-[11px] font-bold uppercase"
          >
            + Add step
          </button>
        </form>

        <div className="space-y-4">
          {activeSteps.map((step, idx) => {
            const activeResources = step.resources.filter((r) => !r.archivedAt);
            const archivedResources = step.resources.filter((r) =>
              Boolean(r.archivedAt)
            );

            return (
              <div key={step.id} className="wm-window-white">
                <div className="wm-window-bar font-mono-tech flex items-center justify-between px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider">
                  <span>
                    {String(idx + 1).padStart(2, "0")}. {step.title}
                  </span>
                  <span>{activeResources.length} RES</span>
                </div>

                <div className="p-4 space-y-4">
                  <div className="flex items-start justify-between gap-4">
                    <form action={updateRoadmapStep} className="space-y-2 flex-1">
                      <input type="hidden" name="roadmapId" value={roadmapId} />
                      <input type="hidden" name="stepId" value={step.id} />

                      <input
                        type="text"
                        name="title"
                        aria-label="Step title"
                        defaultValue={step.title}
                        required
                        className="wm-input w-full px-3 py-1.5 text-sm font-medium"
                      />
                      <textarea
                        name="description"
                        aria-label="Step description"
                        defaultValue={step.description}
                        rows={2}
                        className="wm-input w-full px-3 py-1.5 text-sm"
                      />
                      <button
                        type="submit"
                        className="wm-btn-chrome font-mono-tech px-3 py-1 text-[10px] font-bold uppercase"
                      >
                        Save step
                      </button>
                    </form>

                    <div className="flex flex-col items-end gap-1.5 text-xs">
                      <form
                        action={async () => {
                          "use server";
                          await moveRoadmapStep(roadmapId, step.id, "up");
                        }}
                      >
                        <button
                          type="submit"
                          aria-label="Move step up"
                          className="wm-btn-chrome px-2 py-0.5 text-xs"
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
                          className="wm-btn-chrome px-2 py-0.5 text-xs"
                        >
                          ↓
                        </button>
                      </form>
                      <form action={archiveRoadmapStep}>
                        <input
                          type="hidden"
                          name="roadmapId"
                          value={roadmapId}
                        />
                        <input type="hidden" name="stepId" value={step.id} />
                        <button className="font-mono-tech text-[10px] font-semibold text-[var(--wm-amber-ink)] hover:underline">
                          Archive
                        </button>
                      </form>
                    </div>
                  </div>

                  {/* Active Resources */}
                  <div className="space-y-2.5 border-t border-dashed border-[var(--wm-border-soft)] pt-3">
                    <h3 className="font-mono-tech text-[10px] font-bold uppercase tracking-wider text-[var(--wm-ink-muted)]">
                      Resources ({activeResources.length})
                    </h3>

                    {activeResources.map((res) => (
                      <div
                        key={res.id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border border-[var(--wm-border-soft)] bg-[var(--wm-surface-alt)] p-2.5"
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
                          <input
                            type="hidden"
                            name="resourceId"
                            value={res.id}
                          />

                          <input
                            type="text"
                            name="title"
                            aria-label="Resource title"
                            defaultValue={res.title}
                            required
                            className="wm-input w-full sm:w-auto px-2.5 py-1 text-xs"
                          />
                          <input
                            type="url"
                            name="url"
                            aria-label="Resource URL"
                            defaultValue={res.url}
                            required
                            className="wm-input w-full sm:w-auto sm:min-w-[200px] sm:flex-1 px-2.5 py-1 text-xs"
                          />
                          <select
                            name="type"
                            aria-label="Resource type"
                            defaultValue={res.type}
                            className="wm-input px-2 py-1 text-xs"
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
                            className="wm-input px-2 py-1 text-xs"
                          >
                            <option value="">Cost: Unknown</option>
                            <option value="true">Free</option>
                            <option value="false">Paid</option>
                          </select>

                          <button
                            type="submit"
                            className="wm-btn-chrome font-mono-tech px-2.5 py-1 text-[10px] font-bold uppercase"
                          >
                            Save
                          </button>
                        </form>

                        <div className="flex items-center gap-1.5 text-xs">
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
                              className="wm-btn-chrome px-1.5 py-0.5 text-xs"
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
                              className="wm-btn-chrome px-1.5 py-0.5 text-xs"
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
                            <button className="font-mono-tech text-[10px] font-semibold text-[var(--wm-amber-ink)] hover:underline">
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
                        aria-label="New resource title"
                        placeholder="Resource title"
                        required
                        className="wm-input w-full sm:w-auto px-2.5 py-1.5 text-xs"
                      />
                      <input
                        type="url"
                        name="url"
                        aria-label="New resource URL"
                        placeholder="https://..."
                        required
                        className="wm-input w-full sm:w-auto sm:min-w-[200px] sm:flex-1 px-2.5 py-1.5 text-xs"
                      />
                      <select
                        name="type"
                        aria-label="New resource type"
                        defaultValue="article"
                        className="wm-input px-2.5 py-1.5 text-xs"
                      >
                        {RESOURCE_TYPES.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                      <select
                        name="isFree"
                        aria-label="New resource cost"
                        defaultValue=""
                        className="wm-input px-2.5 py-1.5 text-xs"
                      >
                        <option value="">Cost: Unknown</option>
                        <option value="true">Free</option>
                        <option value="false">Paid</option>
                      </select>
                      <button
                        type="submit"
                        className="wm-btn-primary font-mono-tech px-3 py-1.5 text-[10px] font-bold uppercase"
                      >
                        + Add resource
                      </button>
                    </form>

                    {/* Archived Resources */}
                    {archivedResources.length > 0 && (
                      <details className="pt-2 text-xs text-[var(--wm-ink-muted)]">
                        <summary className="font-mono-tech cursor-pointer hover:text-[var(--wm-ink)]">
                          Archived resources ({archivedResources.length})
                        </summary>
                        <ul className="mt-2 space-y-1.5">
                          {archivedResources.map((res) => (
                            <li
                              key={res.id}
                              className="flex items-center justify-between border border-dashed border-[var(--wm-border-soft)] bg-[var(--wm-surface-alt)] px-3 py-1.5"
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
                                <button className="font-mono-tech text-[10px] font-bold text-[var(--wm-cobalt-soft-ink)] hover:underline">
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
              </div>
            );
          })}
        </div>

        {/* Archived Steps */}
        {archivedSteps.length > 0 && (
          <details className="border border-dashed border-[var(--wm-border-soft)] bg-[var(--wm-surface)] p-3.5 text-xs text-[var(--wm-ink-muted)]">
            <summary className="font-mono-tech cursor-pointer font-bold uppercase hover:text-[var(--wm-ink)]">
              Archived steps ({archivedSteps.length})
            </summary>
            <ul className="mt-3 space-y-2">
              {archivedSteps.map((step) => (
                <li
                  key={step.id}
                  className="flex items-center justify-between border border-[var(--wm-border-soft)] bg-[var(--wm-surface-alt)] px-3 py-2"
                >
                  <span className="line-through">{step.title}</span>
                  <form action={restoreRoadmapStep}>
                    <input type="hidden" name="roadmapId" value={roadmapId} />
                    <input type="hidden" name="stepId" value={step.id} />
                    <button className="font-mono-tech text-[10px] font-bold text-[var(--wm-cobalt-soft-ink)] hover:underline">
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
