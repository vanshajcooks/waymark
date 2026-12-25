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
    <div className="min-h-screen flex items-center justify-center bg-neutral-950 px-4">
      <div className="w-full max-w-sm space-y-6 rounded-xl border border-neutral-800 bg-neutral-900 p-6">
        <div className="space-y-1 text-center">
          <h1 className="text-2xl font-semibold text-neutral-100">Sign in</h1>
          <p className="text-xs text-neutral-400">
            Track progress, contribute proposals, and join discussions.
          </p>
        </div>

        {(githubEnabled || googleEnabled) && (
          <div className="space-y-2">
            {githubEnabled && (
              <button
                type="button"
                onClick={() => signIn("github", { callbackUrl: "/roadmaps" })}
                className="w-full rounded-md border border-neutral-700 bg-neutral-950 py-2 text-sm font-medium text-neutral-100 transition hover:bg-neutral-800"
              >
                Continue with GitHub
              </button>
            )}
            {googleEnabled && (
              <button
                type="button"
                onClick={() => signIn("google", { callbackUrl: "/roadmaps" })}
                className="w-full rounded-md border border-neutral-700 bg-neutral-950 py-2 text-sm font-medium text-neutral-100 transition hover:bg-neutral-800"
              >
                Continue with Google
              </button>
            )}
            <div className="relative py-2">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-neutral-800" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-neutral-900 px-2 text-neutral-500">or</span>
              </div>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && <p className="text-sm text-red-400 text-center">{error}</p>}

          <div className="space-y-2">
            <label className="text-sm text-neutral-400" htmlFor="username">
              Username
            </label>
            <input
              id="username"
              name="username"
              type="text"
              required
              autoComplete="username"
              autoFocus
              className="w-full rounded-md border border-neutral-800 bg-neutral-950 px-3 py-2 text-neutral-100 focus:outline-none focus:ring-2 focus:ring-neutral-700"
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm text-neutral-400" htmlFor="password">
              Password
            </label>
            <input
              id="password"
              name="password"
              type="password"
              required
              autoComplete="current-password"
              className="w-full rounded-md border border-neutral-800 bg-neutral-950 px-3 py-2 text-neutral-100 focus:outline-none focus:ring-2 focus:ring-neutral-700"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-md bg-neutral-200 py-2 text-sm font-medium text-neutral-900 transition hover:bg-white disabled:opacity-60"
          >
            {loading ? "Signing in..." : "Sign in"}
          </button>
        </form>

        <div className="flex items-center justify-between text-xs text-neutral-400">
          <Link href="/roadmaps" className="hover:text-neutral-200 transition">
            ← Browse roadmaps
          </Link>
          <Link href="/register" className="hover:text-neutral-200 transition">
            Create an account
          </Link>
        </div>
      </div>
    </div>
  );
}
