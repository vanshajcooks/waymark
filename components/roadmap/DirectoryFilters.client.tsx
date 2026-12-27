"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { DirectorySort } from "../../lib/roadmap-directory";

interface DirectoryFiltersProps {
  initialQuery: string;
  initialDomain: string;
  initialTag: string;
  initialSort: DirectorySort;
  domains: string[];
  tags: string[];
}

export default function DirectoryFilters({
  initialQuery,
  initialDomain,
  initialTag,
  initialSort,
  domains,
  tags,
}: DirectoryFiltersProps) {
  const router = useRouter();
  const [query, setQuery] = useState(initialQuery);

  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  function pushParams(next: {
    q?: string;
    domain?: string;
    tag?: string;
    sort?: DirectorySort;
  }) {
    const params = new URLSearchParams();
    const qVal = (next.q ?? query).trim();
    const dVal = next.domain ?? initialDomain;
    const tVal = next.tag ?? initialTag;
    const sVal = next.sort ?? initialSort;

    if (qVal) params.set("q", qVal);
    if (dVal) params.set("domain", dVal);
    if (tVal) params.set("tag", tVal);
    if (sVal && sVal !== "recent") params.set("sort", sVal);

    const qs = params.toString();
    router.push(qs ? `/roadmaps?${qs}` : "/roadmaps");
  }

  function handleSearchSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    pushParams({ q: query });
  }

  const hasActiveFilters = Boolean(
    initialQuery || initialDomain || initialTag || initialSort !== "recent"
  );

  return (
    <div className="space-y-4">
      <div className="wm-card p-4 space-y-3">
        <h2 className="font-mono-tech text-[11px] font-bold uppercase tracking-wider text-[var(--wm-ink)] border-b border-dashed border-[var(--wm-border-soft)] pb-2">
          Search &amp; Filter
        </h2>

        <form onSubmit={handleSearchSubmit} className="flex gap-1.5">
          <input
            id="directory-search"
            name="q"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search roadmaps..."
            aria-label="Search roadmaps"
            className="wm-input min-w-0 flex-1 px-2.5 py-1.5 text-xs"
          />
          <button
            type="submit"
            className="wm-btn-primary font-mono-tech px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider shrink-0"
          >
            Go
          </button>
        </form>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5">
          <div className="space-y-1">
            <label
              htmlFor="directory-domain"
              className="font-mono-tech text-[10px] font-bold uppercase tracking-wider text-[var(--wm-ink-muted)]"
            >
              Category
            </label>
            <select
              id="directory-domain"
              name="domain"
              aria-label="Filter by category"
              value={initialDomain}
              onChange={(e) => pushParams({ domain: e.target.value })}
              className="wm-input w-full px-2.5 py-1.5 text-xs"
            >
              <option value="">All categories</option>
              {domains.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="directory-sort"
              className="font-mono-tech text-[10px] font-bold uppercase tracking-wider text-[var(--wm-ink-muted)]"
            >
              Sort by
            </label>
            <select
              id="directory-sort"
              name="sort"
              aria-label="Sort roadmaps"
              value={initialSort}
              onChange={(e) =>
                pushParams({ sort: e.target.value as DirectorySort })
              }
              className="wm-input w-full px-2.5 py-1.5 text-xs"
            >
              <option value="recent">Recently Updated</option>
              <option value="popular">Most Popular</option>
            </select>
          </div>
        </div>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              router.push("/roadmaps");
            }}
            className="wm-btn font-mono-tech w-full py-1.5 text-[10px] font-bold uppercase tracking-wider"
          >
            Reset filters
          </button>
        )}
      </div>

      {tags.length > 0 && (
        <div className="wm-card p-4 space-y-2.5">
          <h2 className="font-mono-tech text-[11px] font-bold uppercase tracking-wider text-[var(--wm-ink)] border-b border-dashed border-[var(--wm-border-soft)] pb-2">
            Tags
          </h2>
          <div className="flex flex-wrap gap-1.5">
            {tags.slice(0, 18).map((t) => {
              const active = initialTag === t;
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => pushParams({ tag: active ? "" : t })}
                  className={`font-mono-tech px-2 py-0.5 text-[10px] transition ${
                    active
                      ? "wm-btn-primary font-bold"
                      : "wm-badge-accent hover:brightness-95"
                  }`}
                >
                  #{t}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
