import Link from "next/link";
import AppNavbar from "../../components/layout/AppNavbar";
import BackToTopButton from "../../components/layout/BackToTopButton.client";
import { getAuthenticatedDbUser } from "../../lib/auth-guards";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getAuthenticatedDbUser();

  return (
    <div className="min-h-screen flex flex-col text-[var(--wm-ink)]">
      <AppNavbar
        user={user ? { username: user.username, role: user.role } : null}
      />

      {/* Full-Width Responsive Workspace */}
      <main className="mx-auto w-full max-w-[1600px] flex-1 px-4 sm:px-6 lg:px-8 py-6">
        {children}
      </main>

      {/* Functional Footer (every control works) */}
      <footer className="mt-10 border-t-[1.5px] border-[var(--wm-border)] bg-[var(--wm-nav-bg)]">
        <div className="mx-auto flex w-full max-w-[1600px] flex-wrap items-center justify-between gap-4 px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 font-mono-tech text-[11px] font-bold uppercase tracking-wider">
            <Link
              href="/roadmaps"
              className="text-[var(--wm-ink)] hover:text-[var(--wm-primary)] hover:underline"
            >
              Roadmaps
            </Link>
            <Link
              href="/roadmaps?sort=popular"
              className="text-[var(--wm-ink-muted)] hover:text-[var(--wm-ink)] hover:underline"
            >
              Popular
            </Link>
            <Link
              href={user ? "/roadmaps/new" : "/register"}
              className="text-[var(--wm-ink-muted)] hover:text-[var(--wm-ink)] hover:underline"
            >
              {user ? "Create roadmap" : "Join Waymark"}
            </Link>
            <Link
              href={user ? `/u/${user.username}` : "/login"}
              className="text-[var(--wm-ink-muted)] hover:text-[var(--wm-ink)] hover:underline"
            >
              {user ? `@${user.username}` : "Sign in"}
            </Link>
          </div>

          <div className="flex items-center gap-3">
            <span className="font-mono-tech text-[11px] text-[var(--wm-ink-muted)]">
              Waymark · MIT License
            </span>
            <BackToTopButton />
          </div>
        </div>
      </footer>
    </div>
  );
}
