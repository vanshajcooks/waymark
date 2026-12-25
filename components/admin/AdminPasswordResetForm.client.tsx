"use client";

import { useState } from "react";
import { resetUserPassword } from "../../actions/admin-roadmaps";

interface UserOption {
  id: string;
  username: string;
  role: string;
}

export default function AdminPasswordResetForm({
  users,
}: {
  users: UserOption[];
}) {
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSubmitting(true);

    const form = e.currentTarget;
    const formData = new FormData(form);
    const selectedId = String(formData.get("userId") ?? "");
    const selectedUser = users.find((u) => u.id === selectedId);

    try {
      await resetUserPassword(formData);
      form.reset();
      setSuccess(
        `Password updated for ${selectedUser ? `@${selectedUser.username}` : "user"} and all active sessions invalidated.`
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to reset password"
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-3 max-w-md">
      {error && <p className="text-xs text-red-400">{error}</p>}
      {success && <p className="text-xs text-emerald-400">{success}</p>}

      <div className="space-y-1">
        <label htmlFor="reset-user" className="text-xs text-neutral-400">
          User
        </label>
        <select
          id="reset-user"
          name="userId"
          required
          className="w-full rounded border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm text-neutral-100 focus:outline-none focus:border-neutral-600"
        >
          <option value="">Select user...</option>
          {users.map((u) => (
            <option key={u.id} value={u.id}>
              {u.username} ({u.role})
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-1">
        <label htmlFor="reset-password" className="text-xs text-neutral-400">
          New password
        </label>
        <input
          id="reset-password"
          type="password"
          name="newPassword"
          placeholder="New password (min 8 characters)"
          minLength={8}
          maxLength={128}
          autoComplete="new-password"
          required
          className="w-full rounded border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm text-neutral-100 placeholder:text-neutral-500 focus:outline-none focus:border-neutral-600"
        />
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="mt-1 w-fit rounded bg-neutral-100 px-4 py-2 text-sm font-medium text-neutral-900 hover:bg-white transition disabled:opacity-60"
      >
        {submitting ? "Resetting..." : "Reset password"}
      </button>
    </form>
  );
}
