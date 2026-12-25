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
    <div className="min-h-screen flex items-center justify-center bg-neutral-950 px-4">
      <div className="w-full max-w-sm space-y-6 rounded-xl border border-neutral-800 bg-neutral-900 p-6">
        <div className="space-y-1 text-center">
          <h1 className="text-2xl font-semibold text-neutral-100">
            Create account
          </h1>
          <p className="text-xs text-neutral-400">
            Join the community to track progress and propose roadmap updates.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && <p className="text-sm text-red-400 text-center">{error}</p>}

          <div className="space-y-1.5">
            <label className="text-sm text-neutral-400" htmlFor="username">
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
              className="w-full rounded-md border border-neutral-800 bg-neutral-950 px-3 py-2 text-neutral-100 focus:outline-none focus:ring-2 focus:ring-neutral-700"
            />
            <p className="text-[11px] text-neutral-500">
              3–24 characters: letters, numbers, hyphens, underscores.
            </p>
          </div>

          <div className="space-y-1.5">
            <label className="text-sm text-neutral-400" htmlFor="displayName">
              Display name (optional)
            </label>
            <input
              id="displayName"
              name="displayName"
              type="text"
              maxLength={80}
              placeholder="Jane Doe"
              className="w-full rounded-md border border-neutral-800 bg-neutral-950 px-3 py-2 text-neutral-100 focus:outline-none focus:ring-2 focus:ring-neutral-700"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-sm text-neutral-400" htmlFor="password">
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
              className="w-full rounded-md border border-neutral-800 bg-neutral-950 px-3 py-2 text-neutral-100 focus:outline-none focus:ring-2 focus:ring-neutral-700"
            />
            <p className="text-[11px] text-neutral-500">
              At least 8 characters.
            </p>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-md bg-neutral-200 py-2 text-sm font-medium text-neutral-900 transition hover:bg-white disabled:opacity-60"
          >
            {loading ? "Creating account..." : "Sign up"}
          </button>
        </form>

        <div className="flex items-center justify-between text-xs text-neutral-400">
          <Link href="/roadmaps" className="hover:text-neutral-200 transition">
            ← Browse roadmaps
          </Link>
          <Link href="/login" className="hover:text-neutral-200 transition">
            Already have an account?
          </Link>
        </div>
      </div>
    </div>
  );
}
