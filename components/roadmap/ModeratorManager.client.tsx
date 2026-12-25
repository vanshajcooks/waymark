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
    <section className="rounded-lg border border-neutral-800 bg-neutral-900 p-6 space-y-5">
      <div className="space-y-1">
        <h2 className="text-sm font-medium text-neutral-200">Moderators</h2>
        <p className="text-xs text-neutral-400">
          Owner: {ownerUsername ? `@${ownerUsername}` : "Unassigned"} · Only the
          owner and global admins can add or remove moderators.
        </p>
      </div>

      {moderators.length === 0 ? (
        <p className="text-xs text-neutral-500">No co-moderators yet.</p>
      ) : (
        <ul className="space-y-2 max-w-md">
          {moderators.map((mod) => (
            <li
              key={mod.id}
              className="flex items-center justify-between rounded border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm"
            >
              <span className="text-neutral-200">@{mod.username}</span>
              {canManage && (
                <form action={removeRoadmapModerator}>
                  <input type="hidden" name="roadmapId" value={roadmapId} />
                  <input type="hidden" name="userId" value={mod.id} />
                  <button
                    type="submit"
                    className="text-xs text-neutral-400 hover:text-red-400 transition"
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
            placeholder="Username to add as moderator"
            className="flex-1 rounded border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm text-neutral-100 placeholder:text-neutral-500 focus:outline-none focus:border-neutral-600"
          />
          <button
            type="submit"
            disabled={loading}
            className="rounded bg-neutral-200 px-3 py-2 text-xs font-medium text-neutral-900 hover:bg-white transition disabled:opacity-60"
          >
            {loading ? "Adding..." : "Add mod"}
          </button>
        </form>
      )}

      {error && <p className="text-xs text-red-400">{error}</p>}
      {success && <p className="text-xs text-emerald-400">{success}</p>}
    </section>
  );
}
