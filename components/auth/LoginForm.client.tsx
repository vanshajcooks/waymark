"use client";

import Link from "next/link";
import { signIn } from "next-auth/react";
import { useState } from "react";

interface LoginFormProps {
  githubEnabled: boolean;
  googleEnabled: boolean;
}

export default function LoginForm({
  githubEnabled,
  googleEnabled,
}: LoginFormProps) {
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const form = e.currentTarget;
    const username = (form.elements.namedItem("username") as HTMLInputElement)
      .value;
    const password = (form.elements.namedItem("password") as HTMLInputElement)
      .value;

    const res = await signIn("credentials", {
      username,
      password,
      redirect: false,
    });

    setLoading(false);

    if (res?.error) {
      setError("Invalid username or password");
    } else {
      window.location.href = "/roadmaps";
    }
  }

  return (
    <div className="wm-window w-full max-w-sm">
      <div className="wm-window-bar font-mono-tech flex items-center justify-between px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider">
        <span>↙ Sign In · Waymark</span>
        <span aria-hidden className="flex items-center gap-1">
          <span className="wm-win-dot">_</span>
          <span className="wm-win-dot">□</span>
          <span className="wm-win-dot">×</span>
        </span>
      </div>

      <div className="bg-[var(--wm-surface)] p-5 space-y-5">
        <div className="space-y-1">
          <h1 className="text-xl font-bold text-[var(--wm-ink)]">Sign in</h1>
          <p className="text-xs text-[var(--wm-ink-muted)]">
            Track progress, contribute proposals, and join discussions.
          </p>
        </div>

        {(githubEnabled || googleEnabled) && (
          <div className="space-y-2">
            {githubEnabled && (
              <button
                type="button"
                onClick={() => signIn("github", { callbackUrl: "/roadmaps" })}
                className="wm-btn-chrome w-full py-2 text-xs font-semibold"
              >
                Continue with GitHub
              </button>
            )}
            {googleEnabled && (
              <button
                type="button"
                onClick={() => signIn("google", { callbackUrl: "/roadmaps" })}
                className="wm-btn-chrome w-full py-2 text-xs font-semibold"
              >
                Continue with Google
              </button>
            )}
            <div className="relative py-1">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-dashed border-[var(--wm-border-soft)]" />
              </div>
              <div className="relative flex justify-center">
                <span className="font-mono-tech bg-[var(--wm-surface)] px-2 text-[10px] uppercase text-[var(--wm-ink-muted)]">
                  or
                </span>
              </div>
            </div>
          </div>
        )}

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
              autoComplete="username"
              autoFocus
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
              autoComplete="current-password"
              className="wm-input w-full px-3 py-2 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="wm-btn-primary font-mono-tech w-full py-2 text-xs font-bold uppercase tracking-wider disabled:opacity-60"
          >
            {loading ? "Signing in..." : "Sign in"}
          </button>
        </form>
      </div>

      <div className="wm-hatch font-mono-tech flex items-center justify-between border-t-[1.5px] border-[var(--wm-border)] px-3 py-2 text-[10px] font-bold uppercase tracking-wider">
        <Link href="/roadmaps" className="hover:underline">
          ← Roadmaps
        </Link>
        <Link href="/register" className="hover:underline">
          Create Account →
        </Link>
      </div>
    </div>
  );
}
