"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createDraftRoadmap } from "../../actions/roadmaps";

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 100);
}

export default function CreateRoadmapForm() {
  const router = useRouter();
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    const formData = new FormData(e.currentTarget);
    const res = await createDraftRoadmap(formData);
    setSubmitting(false);

    if (!res.ok) {
      setError(res.error ?? "Failed to create roadmap");
      return;
    }

    router.push(`/roadmaps/${res.slug}/manage`);
  }

  return (
    <div className="wm-window-white">
      <div className="wm-window-bar font-mono-tech flex items-center justify-between px-4 py-2 text-[11px] font-bold uppercase tracking-wider">
        <span>New Draft Roadmap</span>
        <span className="wm-badge-amber px-1.5 py-0.5 text-[9px]">Draft</span>
      </div>

      <form onSubmit={handleSubmit} className="p-4 sm:p-5 space-y-4">
        {error && (
          <p className="wm-badge-danger px-3 py-2 text-xs">
            {error}
          </p>
        )}

        <div className="space-y-1">
          <label
            className="font-mono-tech text-[11px] font-bold uppercase tracking-wider text-[var(--wm-ink-muted)]"
            htmlFor="title"
          >
            Title
          </label>
          <input
            id="title"
            name="title"
            type="text"
            required
            minLength={2}
            maxLength={150}
            placeholder="e.g. Rust Systems Programming"
            onChange={(e) => {
              if (!slugTouched) {
                setSlug(slugify(e.target.value));
              }
            }}
            className="wm-input w-full px-3 py-2 text-sm"
          />
        </div>

        <div className="space-y-1">
          <label
            className="font-mono-tech text-[11px] font-bold uppercase tracking-wider text-[var(--wm-ink-muted)]"
            htmlFor="slug"
          >
            URL Slug
          </label>
          <input
            id="slug"
            name="slug"
            type="text"
            required
            value={slug}
            onChange={(e) => {
              setSlugTouched(true);
              setSlug(e.target.value);
            }}
            placeholder="rust-systems-programming"
            className="wm-input w-full px-3 py-2 text-sm"
          />
          <p className="text-[11px] text-[var(--wm-ink-muted)]">
            Lowercase letters, numbers, and hyphens only.
          </p>
        </div>

        <div className="space-y-1">
          <label
            className="font-mono-tech text-[11px] font-bold uppercase tracking-wider text-[var(--wm-ink-muted)]"
            htmlFor="domain"
          >
            Category / Domain
          </label>
          <input
            id="domain"
            name="domain"
            type="text"
            required
            minLength={2}
            maxLength={100}
            placeholder="e.g. Systems Programming, Web Development, AI/ML"
            className="wm-input w-full px-3 py-2 text-sm"
          />
        </div>

        <div className="space-y-1">
          <label
            className="font-mono-tech text-[11px] font-bold uppercase tracking-wider text-[var(--wm-ink-muted)]"
            htmlFor="description"
          >
            Description (optional)
          </label>
          <textarea
            id="description"
            name="description"
            rows={3}
            maxLength={500}
            placeholder="Who is this roadmap for and what will they learn?"
            className="wm-input w-full px-3 py-2 text-sm"
          />
        </div>

        <div className="space-y-1">
          <label
            className="font-mono-tech text-[11px] font-bold uppercase tracking-wider text-[var(--wm-ink-muted)]"
            htmlFor="tags"
          >
            Tags (optional, comma-separated)
          </label>
          <input
            id="tags"
            name="tags"
            type="text"
            placeholder="rust, systems, backend"
            className="wm-input w-full px-3 py-2 text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="wm-btn-primary font-mono-tech px-4 py-2 text-xs font-bold uppercase tracking-wider disabled:opacity-60"
        >
          {submitting ? "Creating draft..." : "Create draft roadmap"}
        </button>
      </form>
    </div>
  );
}
