import { redirect } from "next/navigation";
import Link from "next/link";
import { getAuthenticatedDbUser } from "../../../lib/auth-guards";
import SignOutButton from "../../../components/auth/SignOutButton.client";
import ThemeToggle from "../../../components/theme/ThemeToggle.client";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getAuthenticatedDbUser();

  if (!user) {
    redirect("/login");
  }

  if (user.role !== "admin") {
    redirect("/roadmaps");
  }

  return (
    <div className="min-h-screen text-[var(--wm-ink)]">
      <header className="sticky top-0 z-50 border-b-[1.5px] border-[var(--wm-nav-border)] bg-[var(--wm-nav-bg)]">
        <div className="mx-auto flex h-14 w-full max-w-[1600px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <Link
            href="/admin"
            className="inline-flex items-center gap-2 text-[var(--wm-ink)] shrink-0"
          >
            <span
              aria-hidden
              className="grid h-6 w-6 place-items-center border-[1.5px] border-[var(--wm-border)] bg-[var(--wm-primary)] font-mono-tech text-xs font-extrabold text-[var(--wm-primary-ink)] shadow-[2px_2px_0_var(--wm-shadow-soft)]"
            >
              W
            </span>
            <span className="font-mono-tech text-sm font-bold tracking-wider uppercase">
              waymark <span className="text-[var(--wm-ink-muted)]">/ admin</span>
            </span>
          </Link>

          <nav className="font-mono-tech flex items-center gap-2.5 text-[11px]">
            <ThemeToggle />

            <Link
              href="/roadmaps"
              className="wm-btn px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider whitespace-nowrap"
            >
              View site
            </Link>

            <SignOutButton className="wm-btn px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider whitespace-nowrap" />
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1600px] px-4 sm:px-6 lg:px-8 py-6">
        {children}
      </main>
    </div>
  );
}
