"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import ThemeToggle from "../theme/ThemeToggle.client";

interface NavbarUser {
  username: string;
  role: "user" | "admin";
}

function NavItem({
  href,
  label,
  active,
}: {
  href: string;
  label: string;
  active: boolean;
}) {
  return (
    <Link
      href={href}
      className={`font-mono-tech px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider whitespace-nowrap ui-transition ui-focus ${
        active
          ? "wm-btn-primary"
          : "border border-transparent text-[var(--wm-ink-muted)] hover:border-[var(--wm-border-soft)] hover:bg-[var(--wm-surface-alt)] hover:text-[var(--wm-ink)]"
      }`}
    >
      {label}
    </Link>
  );
}

export default function AppNavbar({ user }: { user: NavbarUser | null }) {
  const pathname = usePathname();

  const isRoadmaps =
    pathname === "/roadmaps" ||
    (pathname.startsWith("/roadmaps/") && !pathname.startsWith("/roadmaps/new"));
  const isCreate = pathname === "/roadmaps/new";
  const isProfile = user ? pathname === `/u/${user.username}` : false;
  const isAdmin = pathname.startsWith("/admin");

  return (
    <header className="sticky top-0 z-50 border-b-[1.5px] border-[var(--wm-nav-border)] bg-[var(--wm-nav-bg)]">
      <div className="mx-auto flex h-14 w-full max-w-[1600px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        {/* Left: Brand + Primary Navigation */}
        <div className="flex items-center gap-3 sm:gap-5 min-w-0">
          <Link
            href="/roadmaps"
            className="inline-flex items-center gap-2 shrink-0 whitespace-nowrap ui-focus"
          >
            <span
              aria-hidden
              className="grid h-6 w-6 place-items-center border-[1.5px] border-[var(--wm-border)] bg-[var(--wm-primary)] font-mono-tech text-xs font-extrabold text-[var(--wm-primary-ink)] shadow-[2px_2px_0_var(--wm-shadow-soft)]"
            >
              W
            </span>
            <span className="font-mono-tech text-sm font-bold tracking-wider uppercase text-[var(--wm-ink)]">
              waymark
            </span>
          </Link>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-1.5"
          >
            <NavItem href="/roadmaps" label="Roadmaps" active={isRoadmaps} />
            {user && (
              <NavItem
                href="/roadmaps/new"
                label="+ Create"
                active={isCreate}
              />
            )}
            {user && (
              <NavItem
                href={`/u/${user.username}`}
                label="Profile"
                active={isProfile}
              />
            )}
            {user?.role === "admin" && (
              <NavItem href="/admin" label="Admin" active={isAdmin} />
            )}
          </nav>
        </div>

        {/* Right: Theme Toggle + Auth Actions */}
        <div className="font-mono-tech flex items-center gap-2 sm:gap-2.5 text-[11px] min-w-0">
          <ThemeToggle />

          {user ? (
            <>
              <Link
                href={`/u/${user.username}`}
                className="max-w-[96px] sm:max-w-[160px] truncate font-bold text-[var(--wm-ink)] hover:text-[var(--wm-primary)] hover:underline"
              >
                @{user.username}
              </Link>
              <button
                type="button"
                onClick={() => signOut({ callbackUrl: "/roadmaps" })}
                className="wm-btn px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider whitespace-nowrap shrink-0 ui-focus"
              >
                Logout
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="wm-btn px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider whitespace-nowrap shrink-0 ui-focus"
              >
                Sign in
              </Link>
              <Link
                href="/register"
                className="wm-btn-primary px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider whitespace-nowrap shrink-0 ui-focus"
              >
                Sign up
              </Link>
            </>
          )}
        </div>
      </div>

      {/* Compact Mobile Navigation Row (< md) */}
      <nav
        aria-label="Mobile navigation"
        className="flex md:hidden items-center gap-1.5 overflow-x-auto border-t border-[var(--wm-border-soft)] bg-[var(--wm-surface-alt)] px-4 py-1.5"
      >
        <NavItem href="/roadmaps" label="Roadmaps" active={isRoadmaps} />
        {user && (
          <NavItem href="/roadmaps/new" label="+ Create" active={isCreate} />
        )}
        {user && (
          <NavItem
            href={`/u/${user.username}`}
            label="Profile"
            active={isProfile}
          />
        )}
        {user?.role === "admin" && (
          <NavItem href="/admin" label="Admin" active={isAdmin} />
        )}
      </nav>
    </header>
  );
}
