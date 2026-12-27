"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  addRoadmapModerator,
  removeRoadmapModerator,
} from "../../actions/roadmaps";

interface ModEntry {
  id: string;
  username: string;
}

interface ModeratorManagerProps {
  roadmapId: string;
  ownerUsername: string | null;
  moderators: ModEntry[];
  canManage: boolean;
}

export default function ModeratorManager({
  roadmapId,
  ownerUsername,
  moderators,
  canManage,
}: ModeratorManagerProps) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleAdd(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setLoading(true);

    const form = e.currentTarget;
    const formData = new FormData(form);
    const res = await addRoadmapModerator(formData);
    setLoading(false);

    if (!res.ok) {
      setError(res.error ?? "Failed to add moderator");
      return;
    }

    form.reset();
    setSuccess("Moderator added.");
    router.refresh();
  }

  return (
    <section className="wm-teal-card p-4 sm:p-5 space-y-4">
      <div className="space-y-1 border-b border-dashed border-[var(--wm-border-soft)] pb-2">
        <h2 className="font-mono-tech text-[11px] font-bold uppercase tracking-widest text-[var(--wm-ink)]">
          :: Moderators
        </h2>
        <p className="text-xs text-[var(--wm-ink-muted)]">
          Owner:{" "}
          <strong className="font-mono-tech">
            {ownerUsername ? `@${ownerUsername}` : "Unassigned"}
          </strong>{" "}
          · Only the owner and global admins can add or remove moderators.
        </p>
      </div>

      {moderators.length === 0 ? (
        <p className="text-xs text-[var(--wm-ink-muted)]">No co-moderators yet.</p>
      ) : (
        <ul className="space-y-2 max-w-md">
          {moderators.map((mod) => (
            <li
              key={mod.id}
              className="wm-surface-flat flex items-center justify-between px-3 py-2 text-xs"
            >
              <span className="font-mono-tech font-bold text-[var(--wm-ink)]">
                @{mod.username}
              </span>
              {canManage && (
                <form action={removeRoadmapModerator}>
                  <input type="hidden" name="roadmapId" value={roadmapId} />
                  <input type="hidden" name="userId" value={mod.id} />
                  <button
                    type="submit"
                    className="font-mono-tech text-[11px] font-semibold text-[var(--wm-danger-ink)] hover:underline"
                  >
                    Remove
                  </button>
                </form>
              )}
            </li>
          ))}
        </ul>
      )}

      {canManage && (
        <form onSubmit={handleAdd} className="flex flex-wrap gap-2 max-w-md">
          <input type="hidden" name="roadmapId" value={roadmapId} />
          <input
            type="text"
            name="username"
            required
            aria-label="Username to add as moderator"
            placeholder="Username to add as moderator"
            className="wm-input flex-1 px-3 py-1.5 text-xs"
          />
          <button
            type="submit"
            disabled={loading}
            className="wm-btn-chrome font-mono-tech px-3 py-1.5 text-[11px] font-bold uppercase disabled:opacity-60"
          >
            {loading ? "Adding..." : "Add mod"}
          </button>
        </form>
      )}

      {error && (
        <p className="wm-badge-danger px-2.5 py-1.5 text-xs">
          {error}
        </p>
      )}
      {success && (
        <p className="wm-badge-accent px-2.5 py-1.5 text-xs font-medium">
          {success}
        </p>
      )}
    </section>
  );
}
