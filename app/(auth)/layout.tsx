import Link from "next/link";
import ThemeToggle from "../../components/theme/ThemeToggle.client";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen w-full flex flex-col">
      <header className="border-b-[1.5px] border-[var(--wm-nav-border)] bg-[var(--wm-nav-bg)]">
        <div className="mx-auto flex h-14 w-full max-w-[1600px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <Link
            href="/roadmaps"
            className="inline-flex items-center gap-2 text-[var(--wm-ink)]"
          >
            <span
              aria-hidden
              className="grid h-6 w-6 place-items-center border-[1.5px] border-[var(--wm-border)] bg-[var(--wm-primary)] font-mono-tech text-xs font-extrabold text-[var(--wm-primary-ink)] shadow-[2px_2px_0_var(--wm-shadow-soft)]"
            >
              W
            </span>
            <span className="font-mono-tech text-sm font-bold tracking-wider uppercase">
              waymark
            </span>
          </Link>
          <div className="flex items-center gap-2.5">
            <ThemeToggle />
            <Link
              href="/roadmaps"
              className="wm-btn font-mono-tech px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider whitespace-nowrap"
            >
              ← Roadmaps
            </Link>
          </div>
        </div>
      </header>
      <div className="flex-1 flex items-center justify-center px-4 py-10">
        {children}
      </div>
    </div>
  );
}
