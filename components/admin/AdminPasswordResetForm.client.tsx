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
      {error && (
        <p className="wm-badge-danger px-3 py-1.5 text-xs">
          {error}
        </p>
      )}
      {success && (
        <p className="wm-badge-accent px-3 py-1.5 text-xs font-medium">
          {success}
        </p>
      )}

      <div className="space-y-1">
        <label
          htmlFor="reset-user"
          className="font-mono-tech text-[10px] font-bold uppercase text-[var(--wm-ink-muted)]"
        >
          User
        </label>
        <select
          id="reset-user"
          name="userId"
          required
          className="wm-input w-full px-3 py-1.5 text-sm"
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
        <label
          htmlFor="reset-password"
          className="font-mono-tech text-[10px] font-bold uppercase text-[var(--wm-ink-muted)]"
        >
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
          className="wm-input w-full px-3 py-1.5 text-sm"
        />
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="wm-btn-chrome font-mono-tech mt-1 w-fit px-4 py-1.5 text-[11px] font-bold uppercase disabled:opacity-60"
      >
        {submitting ? "Resetting..." : "Reset password"}
      </button>
    </form>
  );
}
