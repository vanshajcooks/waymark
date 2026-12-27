import Link from "next/link";
import AppNavbar from "../../components/layout/AppNavbar";
import { getAuthenticatedDbUser } from "../../lib/auth-guards";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getAuthenticatedDbUser();

  return (
    <div className="min-h-screen text-[var(--wm-ink)]">
      <AppNavbar
        user={user ? { username: user.username, role: user.role } : null}
      />

      <div className="mx-auto flex max-w-7xl min-h-[calc(100vh-72px)]">
        {/* Left Hardware Utility Rail (Desktop lg+) */}
        <aside
          aria-label="Quick navigation rail"
          className="hidden lg:flex w-[40px] shrink-0 flex-col items-center border-r-[1.5px] border-[var(--wm-border)] bg-[var(--wm-rail)] py-3 gap-2.5"
        >
          <Link
            href="/roadmaps"
            title="Roadmaps Directory"
            className="wm-btn-chrome grid h-6 w-6 place-items-center text-[10px] font-bold"
          >
            R
          </Link>
          <Link
            href={user ? "/roadmaps/new" : "/register"}
            title={user ? "Create Roadmap" : "Join Waymark"}
            className="wm-btn-chrome grid h-6 w-6 place-items-center text-[11px] font-bold"
          >
            +
          </Link>
          <Link
            href={user ? `/u/${user.username}` : "/login"}
            title={user ? `@${user.username}` : "Sign in"}
            className="wm-btn-chrome grid h-6 w-6 place-items-center text-[10px] font-bold"
          >
            @
          </Link>
          {user?.role === "admin" && (
            <Link
              href="/admin"
              title="Admin Console"
              className="wm-btn-primary grid h-6 w-6 place-items-center text-[10px] font-bold"
            >
              A
            </Link>
          )}

          <div
            aria-hidden
            className="font-mono-tech mt-8 select-none text-[10px] tracking-[0.22em] text-[var(--wm-rail-ink)]"
            style={{ writingMode: "vertical-rl", transform: "rotate(180deg)" }}
          >
            waymark // roadmaps
          </div>

          <div aria-hidden className="mt-4 flex flex-col gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full border border-black/60 bg-[var(--wm-accent-top)] shadow-[0_0_6px_var(--wm-accent-top)]" />
            <span className="h-2.5 w-2.5 rounded-full border border-black/60 bg-[var(--wm-cobalt-top)]" />
            <span className="h-2.5 w-2.5 rounded-full border border-black/60 bg-[#f3c45b]" />
          </div>
        </aside>

        {/* Main Portal Canvas */}
        <main className="min-w-0 flex-1 px-3 sm:px-6 py-6 sm:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
