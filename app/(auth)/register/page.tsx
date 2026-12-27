"use client";

import Link from "next/link";
import { signIn } from "next-auth/react";
import { useState } from "react";
import { registerUser } from "../../../actions/auth";

export default function RegisterPage() {
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const formData = new FormData(e.currentTarget);
    const username = String(formData.get("username") ?? "");
    const password = String(formData.get("password") ?? "");

    const result = await registerUser(formData);

    if (!result.ok) {
      setError(result.error ?? "Registration failed");
      setLoading(false);
      return;
    }

    const signInRes = await signIn("credentials", {
      username,
      password,
      redirect: false,
    });

    setLoading(false);

    if (signInRes?.error) {
      window.location.href = "/login";
    } else {
      window.location.href = "/roadmaps";
    }
  }

  return (
    <div className="wm-window w-full max-w-sm">
      <div className="wm-window-bar font-mono-tech flex items-center justify-between px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider">
        <span>↙ Join · Waymark</span>
        <span aria-hidden className="flex items-center gap-1">
          <span className="wm-win-dot">_</span>
          <span className="wm-win-dot">□</span>
          <span className="wm-win-dot">×</span>
        </span>
      </div>

      <div className="bg-[var(--wm-surface)] p-5 space-y-5">
        <div className="space-y-1">
          <h1 className="text-xl font-bold text-[var(--wm-ink)]">
            Create account
          </h1>
          <p className="text-xs text-[var(--wm-ink-muted)]">
            Join the community to track progress and propose roadmap updates.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <p className="wm-badge-danger px-3 py-2 text-xs">{error}</p>
          )}

          <div className="space-y-1">
            <label
              className="font-mono-tech text-[11px] font-bold uppercase tracking-wider text-[var(--wm-ink-muted)]"
              htmlFor="username"
            >
              Username
            </label>
            <input
              id="username"
              name="username"
              type="text"
              required
              minLength={3}
              maxLength={24}
              pattern="[a-zA-Z0-9_\-]{3,24}"
              autoComplete="username"
              placeholder="e.g. jane_doe"
              autoFocus
              className="wm-input w-full px-3 py-2 text-sm"
            />
            <p className="text-[11px] text-[var(--wm-ink-muted)]">
              3–24 chars: letters, numbers, hyphens, underscores.
            </p>
          </div>

          <div className="space-y-1">
            <label
              className="font-mono-tech text-[11px] font-bold uppercase tracking-wider text-[var(--wm-ink-muted)]"
              htmlFor="displayName"
            >
              Display name (optional)
            </label>
            <input
              id="displayName"
              name="displayName"
              type="text"
              maxLength={80}
              placeholder="Jane Doe"
              className="wm-input w-full px-3 py-2 text-sm"
            />
          </div>

          <div className="space-y-1">
            <label
              className="font-mono-tech text-[11px] font-bold uppercase tracking-wider text-[var(--wm-ink-muted)]"
              htmlFor="password"
            >
              Password
            </label>
            <input
              id="password"
              name="password"
              type="password"
              required
              minLength={8}
              maxLength={128}
              autoComplete="new-password"
              className="wm-input w-full px-3 py-2 text-sm"
            />
            <p className="text-[11px] text-[var(--wm-ink-muted)]">
              At least 8 characters.
            </p>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="wm-btn-primary font-mono-tech w-full py-2 text-xs font-bold uppercase tracking-wider disabled:opacity-60"
          >
            {loading ? "Creating account..." : "Sign up"}
          </button>
        </form>
      </div>

      <div className="wm-hatch font-mono-tech flex items-center justify-between border-t-[1.5px] border-[var(--wm-border)] px-3 py-2 text-[10px] font-bold uppercase tracking-wider">
        <Link href="/roadmaps" className="hover:underline">
          ← Roadmaps
        </Link>
        <Link href="/login" className="hover:underline">
          Sign In →
        </Link>
      </div>
    </div>
  );
}
