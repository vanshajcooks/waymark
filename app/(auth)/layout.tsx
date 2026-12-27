import Link from "next/link";
import ThemeToggle from "../../components/theme/ThemeToggle.client";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen w-full flex flex-col">
      <header className="wm-sysbar">
        <div className="mx-auto flex h-10 max-w-7xl items-center justify-between gap-3 px-4">
          <Link
            href="/roadmaps"
            className="inline-flex items-center gap-2 text-[var(--wm-sysbar-ink)]"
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
          <div className="flex items-center gap-3">
            <ThemeToggle variant="sysbar" />
            <Link
              href="/roadmaps"
              className="font-mono-tech text-[11px] font-semibold text-[var(--wm-sysbar-ink)] hover:underline whitespace-nowrap"
            >
              ← Browse Roadmaps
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
