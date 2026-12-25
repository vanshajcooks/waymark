"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";

interface NavbarUser {
  username: string;
  role: "user" | "admin";
}

function NavLink({
  href,
  label,
  className = "",
}: {
  href: string;
  label: string;
  className?: string;
}) {
  const pathname = usePathname();
  const active = pathname === href;

  return (
    <Link
      href={href}
      className={`text-sm ui-transition ui-focus whitespace-nowrap ${
        active ? "text-neutral-100" : "text-neutral-400 hover:text-neutral-200"
      } ${className}`}
    >
      {label}
    </Link>
  );
}

export default function AppNavbar({ user }: { user: NavbarUser | null }) {
  return (
    <header className="sticky top-0 z-50 border-b border-neutral-800 bg-neutral-950/80 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
        {/* Left */}
        <Link
          href="/roadmaps"
          className="text-sm font-semibold tracking-tight text-neutral-100 shrink-0 whitespace-nowrap"
        >
          MLSC Hub
        </Link>

        {/* Right */}
        <nav className="flex items-center gap-3 sm:gap-6 min-w-0">
          <NavLink
            href="/roadmaps"
            label="Roadmaps"
            className="hidden xs:inline sm:inline"
          />

          {user ? (
            <>
              <NavLink
                href={`/u/${user.username}`}
                label={`@${user.username}`}
                className="max-w-[110px] sm:max-w-[180px] truncate"
              />
              {user.role === "admin" && (
                <NavLink href="/admin" label="Admin" />
              )}
              <button
                type="button"
                onClick={() => signOut({ callbackUrl: "/roadmaps" })}
                className="text-sm text-neutral-400 hover:text-neutral-200 ui-transition ui-focus ui-press whitespace-nowrap shrink-0"
              >
                Logout
              </button>
            </>
          ) : (
            <>
              <NavLink href="/login" label="Sign in" />
              <Link
                href="/register"
                className="rounded-md bg-neutral-200 px-3 py-1.5 text-xs font-medium text-neutral-900 transition hover:bg-white whitespace-nowrap shrink-0"
              >
                Sign up
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
