"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import ThemeToggle from "../theme/ThemeToggle.client";

interface NavbarUser {
  username: string;
  role: "user" | "admin";
}

function ChromeTab({
  href,
  label,
  badge,
  active,
}: {
  href: string;
  label: string;
  badge: string;
  active: boolean;
}) {
  return (
    <Link
      href={href}
      className={`font-mono-tech inline-flex items-center gap-1.5 px-3 sm:px-4 py-1.5 text-[11px] font-bold tracking-wide whitespace-nowrap ui-transition ui-focus ${
        active ? "wm-tab-active" : "wm-tab"
      }`}
    >
      <span
        aria-hidden
        className={`inline-grid h-3.5 w-3.5 place-items-center border text-[9px] font-bold leading-none ${
          active
            ? "border-current/60 bg-black/15 text-current"
            : "border-[var(--wm-border)] bg-[var(--wm-surface)] text-[var(--wm-ink)]"
        }`}
      >
        {badge}
      </span>
      <span>{label}</span>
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
    <header className="sticky top-0 z-50">
      {/* Top Waymark System Bar */}
      <div className="wm-sysbar">
        <div className="mx-auto flex h-10 max-w-7xl items-center justify-between gap-2 sm:gap-3 px-3 sm:px-5">
          <div className="flex items-center gap-2.5 min-w-0">
            <Link
              href="/roadmaps"
              className="inline-flex items-center gap-2 text-[var(--wm-sysbar-ink)] shrink-0 whitespace-nowrap ui-focus"
            >
              <span
                aria-hidden
                className="inline-grid h-5 w-5 place-items-center border border-[var(--wm-sysbar-btn-border)] bg-[var(--wm-accent-top)] text-xs font-extrabold text-[#071911]"
              >
                *
              </span>
              <span className="font-mono-tech text-xs sm:text-sm font-bold tracking-widest uppercase">
                waymark.os
              </span>
            </Link>

            <span
              aria-hidden
              className="hidden md:inline-block font-mono-tech border border-[var(--wm-sysbar-btn-border)] bg-[var(--wm-sysbar-btn-bg)] px-1.5 py-0.5 text-[9px] uppercase tracking-widest opacity-85"
            >
              roadmaps
            </span>
          </div>

          <div className="font-mono-tech flex items-center gap-2 sm:gap-2.5 text-[11px] text-[var(--wm-sysbar-ink)] min-w-0">
            <ThemeToggle variant="sysbar" />

            {user ? (
              <>
                <Link
                  href={`/u/${user.username}`}
                  className="max-w-[96px] sm:max-w-[160px] truncate font-semibold opacity-95 hover:opacity-100 hover:underline"
                >
                  @{user.username}
                </Link>
                <button
                  type="button"
                  onClick={() => signOut({ callbackUrl: "/roadmaps" })}
                  className="border border-[var(--wm-sysbar-btn-border)] bg-[var(--wm-sysbar-btn-bg)] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider hover:brightness-115 transition whitespace-nowrap shrink-0"
                >
                  Logout
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="font-semibold opacity-95 hover:opacity-100 hover:underline whitespace-nowrap"
                >
                  Sign in
                </Link>
                <Link
                  href="/register"
                  className="border border-[var(--wm-border)] bg-[var(--wm-accent-top)] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#071911] hover:brightness-110 transition whitespace-nowrap shrink-0"
                >
                  Sign up
                </Link>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Brushed Hardware Tab Navigation */}
      <nav
        aria-label="Primary navigation"
        className="border-b-[1.5px] border-[var(--wm-border)] bg-[var(--wm-rail)]"
      >
        <div className="mx-auto flex max-w-7xl items-stretch overflow-x-auto lg:pl-[40px]">
          <ChromeTab
            href="/roadmaps"
            label="roadmaps"
            badge="R"
            active={isRoadmaps}
          />
          {user && (
            <ChromeTab
              href="/roadmaps/new"
              label="create"
              badge="+"
              active={isCreate}
            />
          )}
          {user && (
            <ChromeTab
              href={`/u/${user.username}`}
              label="profile"
              badge="@"
              active={isProfile}
            />
          )}
          {user?.role === "admin" && (
            <ChromeTab
              href="/admin"
              label="admin"
              badge="A"
              active={isAdmin}
            />
          )}
          {!user && (
            <ChromeTab
              href="/login"
              label="sign in"
              badge=">"
              active={pathname === "/login"}
            />
          )}
          {!user && (
            <ChromeTab
              href="/register"
              label="join"
              badge="*"
              active={pathname === "/register"}
            />
          )}
        </div>
      </nav>
    </header>
  );
}
