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
      {/* Admin System Bar */}
      <header className="sticky top-0 z-50">
        <div className="wm-sysbar">
          <div className="mx-auto flex h-10 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
            <Link
              href="/admin"
              className="inline-flex items-center gap-2 text-[var(--wm-sysbar-ink)] shrink-0"
            >
              <span
                aria-hidden
                className="inline-grid h-5 w-5 place-items-center border border-[var(--wm-sysbar-btn-border)] bg-[var(--wm-accent-top)] text-xs font-extrabold text-[#071911]"
              >
                *
              </span>
              <span className="font-mono-tech text-xs sm:text-sm font-bold tracking-widest uppercase">
                waymark.os <span className="opacity-80">{"// admin"}</span>
              </span>
            </Link>

            <nav className="font-mono-tech flex items-center gap-2.5 sm:gap-4 text-[11px] text-[var(--wm-sysbar-ink)]">
              <ThemeToggle variant="sysbar" />

              <Link
                href="/roadmaps"
                className="hover:underline transition whitespace-nowrap"
              >
                View site
              </Link>

              <SignOutButton className="border border-[var(--wm-sysbar-btn-border)] bg-[var(--wm-sysbar-btn-bg)] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider hover:brightness-115 transition whitespace-nowrap" />
            </nav>
          </div>
        </div>
      </header>

      {/* Admin Content */}
      <main className="mx-auto max-w-7xl px-4 sm:px-6 py-8">{children}</main>
    </div>
  );
}
