import { redirect } from "next/navigation";
import Link from "next/link";
import { getAuthenticatedDbUser } from "../../../lib/auth-guards";
import SignOutButton from "../../../components/auth/SignOutButton.client";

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
    <div className="min-h-screen bg-neutral-950 text-neutral-100">
      {/* Admin Header */}
      <header className="sticky top-0 z-50 border-b border-neutral-800 bg-neutral-950/80 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          {/* Left: Admin title */}
          <div className="flex items-center gap-3 shrink-0">
            <Link href="/admin" className="text-sm font-semibold tracking-wide">
              MLSC <span className="text-neutral-400">Admin</span>
            </Link>
          </div>

          {/* Right: Actions */}
          <nav className="flex items-center gap-4 sm:gap-6 text-sm text-neutral-400">
            <Link
              href="/roadmaps"
              className="hover:text-neutral-200 transition whitespace-nowrap"
            >
              View site
            </Link>

            <SignOutButton className="hover:text-neutral-200 transition whitespace-nowrap" />
          </nav>
        </div>
      </header>

      {/* Admin Content */}
      <main className="mx-auto max-w-7xl px-4 sm:px-6 py-8 sm:py-10">
        {children}
      </main>
    </div>
  );
}
