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
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-xl border border-neutral-800 bg-neutral-900/50 p-6 max-w-lg"
    >
      <h2 className="text-sm font-medium text-neutral-200">Edit profile</h2>

      {error && <p className="text-sm text-red-400">{error}</p>}
      {success && <p className="text-sm text-emerald-400">{success}</p>}

      <div className="space-y-1.5">
        <label className="text-xs text-neutral-400" htmlFor="displayName">
          Display name
        </label>
        <input
          id="displayName"
          name="displayName"
          type="text"
          defaultValue={displayName}
          maxLength={80}
          className="w-full rounded-md border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm text-neutral-100 focus:outline-none focus:border-neutral-600"
        />
      </div>

      <div className="space-y-1.5">
        <label className="text-xs text-neutral-400" htmlFor="bio">
          Bio
        </label>
        <textarea
          id="bio"
          name="bio"
          rows={3}
          defaultValue={bio}
          maxLength={280}
          className="w-full rounded-md border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm text-neutral-100 focus:outline-none focus:border-neutral-600"
        />
      </div>

      <div className="space-y-1.5">
        <label className="text-xs text-neutral-400" htmlFor="newUsername">
          Username
        </label>
        <input
          id="newUsername"
          name="newUsername"
          type="text"
          defaultValue={username}
          className="w-full rounded-md border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm text-neutral-100 focus:outline-none focus:border-neutral-600"
        />
        <p className="text-[11px] text-neutral-500">
          Changing your username requires 3–24 lowercase letters, numbers,
          hyphens, or underscores.
        </p>
      </div>

      <button
        type="submit"
        disabled={saving}
        className="rounded-md bg-neutral-200 px-4 py-2 text-xs font-medium text-neutral-900 transition hover:bg-white disabled:opacity-60"
      >
        {saving ? "Saving..." : "Save profile"}
      </button>
    </form>
  );
}
