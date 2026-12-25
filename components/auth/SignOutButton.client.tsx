"use client";

import { signOut } from "next-auth/react";

export default function SignOutButton({
  className = "text-sm text-neutral-400 hover:text-neutral-200 transition",
}: {
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={() => signOut({ callbackUrl: "/roadmaps" })}
      className={className}
    >
      Logout
    </button>
  );
}
