"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { updateProfile } from "../../actions/auth";

interface EditProfileFormProps {
  username: string;
  displayName: string;
  bio: string;
}

export default function EditProfileForm({
  username,
  displayName,
  bio,
}: EditProfileFormProps) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSaving(true);

    const formData = new FormData(e.currentTarget);
    const result = await updateProfile(formData);
    setSaving(false);

    if (!result.ok) {
      setError(result.error ?? "Failed to update profile");
      return;
    }

    setSuccess("Profile updated.");
    if (result.username && result.username !== username) {
      router.push(`/u/${result.username}`);
    } else {
      router.refresh();
    }
  }

  return (
    <div className="wm-window-white max-w-lg">
      <div className="wm-window-bar font-mono-tech px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider">
        ↙ Edit Profile
      </div>

      <form onSubmit={handleSubmit} className="p-4 sm:p-5 space-y-4">
        {error && (
          <p className="wm-badge-danger px-3 py-2 text-xs">
            {error}
          </p>
        )}
        {success && (
          <p className="wm-badge-accent px-3 py-2 text-xs">
            {success}
          </p>
        )}

        <div className="space-y-1">
          <label
            className="font-mono-tech text-[11px] font-bold uppercase tracking-wider text-[var(--wm-ink-muted)]"
            htmlFor="displayName"
          >
            Display name
          </label>
          <input
            id="displayName"
            name="displayName"
            type="text"
            defaultValue={displayName}
            maxLength={80}
            className="wm-input w-full px-3 py-2 text-sm"
          />
        </div>

        <div className="space-y-1">
          <label
            className="font-mono-tech text-[11px] font-bold uppercase tracking-wider text-[var(--wm-ink-muted)]"
            htmlFor="bio"
          >
            Bio
          </label>
          <textarea
            id="bio"
            name="bio"
            rows={3}
            defaultValue={bio}
            maxLength={280}
            className="wm-input w-full px-3 py-2 text-sm"
          />
        </div>

        <div className="space-y-1">
          <label
            className="font-mono-tech text-[11px] font-bold uppercase tracking-wider text-[var(--wm-ink-muted)]"
            htmlFor="newUsername"
          >
            Username
          </label>
          <input
            id="newUsername"
            name="newUsername"
            type="text"
            defaultValue={username}
            className="wm-input w-full px-3 py-2 text-sm"
          />
          <p className="text-[11px] text-[var(--wm-ink-muted)]">
            Changing your username requires 3–24 lowercase letters, numbers,
            hyphens, or underscores.
          </p>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="wm-btn-primary font-mono-tech px-4 py-2 text-xs font-bold uppercase tracking-wider disabled:opacity-60"
        >
          {saving ? "Saving..." : "Save profile"}
        </button>
      </form>
    </div>
  );
}
