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
    <form
      onSubmit={handleSubmit}
      className="space-y-5 rounded-xl border border-neutral-800 bg-neutral-900/60 p-6 max-w-xl"
    >
      {error && <p className="text-sm text-red-400">{error}</p>}

      <div className="space-y-1.5">
        <label className="text-sm text-neutral-300" htmlFor="title">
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
          className="w-full rounded-md border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm text-neutral-100 focus:outline-none focus:border-neutral-600"
        />
      </div>

      <div className="space-y-1.5">
        <label className="text-sm text-neutral-300" htmlFor="slug">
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
          className="w-full rounded-md border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm text-neutral-100 focus:outline-none focus:border-neutral-600"
        />
        <p className="text-xs text-neutral-500">
          Lowercase letters, numbers, and hyphens only.
        </p>
      </div>

      <div className="space-y-1.5">
        <label className="text-sm text-neutral-300" htmlFor="domain">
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
          className="w-full rounded-md border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm text-neutral-100 focus:outline-none focus:border-neutral-600"
        />
      </div>

      <div className="space-y-1.5">
        <label className="text-sm text-neutral-300" htmlFor="description">
          Description (optional)
        </label>
        <textarea
          id="description"
          name="description"
          rows={3}
          maxLength={500}
          placeholder="Who is this roadmap for and what will they learn?"
          className="w-full rounded-md border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm text-neutral-100 focus:outline-none focus:border-neutral-600"
        />
      </div>

      <div className="space-y-1.5">
        <label className="text-sm text-neutral-300" htmlFor="tags">
          Tags (optional, comma-separated)
        </label>
        <input
          id="tags"
          name="tags"
          type="text"
          placeholder="rust, systems, backend"
          className="w-full rounded-md border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm text-neutral-100 focus:outline-none focus:border-neutral-600"
        />
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="rounded-md bg-neutral-200 px-4 py-2 text-sm font-medium text-neutral-900 transition hover:bg-white disabled:opacity-60"
      >
        {submitting ? "Creating draft..." : "Create draft roadmap"}
      </button>
    </form>
  );
}
