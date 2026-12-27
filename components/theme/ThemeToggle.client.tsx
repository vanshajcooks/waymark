"use client";

import { useTheme } from "./ThemeProvider.client";

export default function ThemeToggle({
  variant = "sysbar",
}: {
  variant?: "sysbar" | "chrome";
}) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";

  if (variant === "chrome") {
    return (
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
        title={isDark ? "Switch to light theme" : "Switch to dark theme"}
        className="wm-btn-chrome font-mono-tech inline-flex items-center gap-1.5 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider whitespace-nowrap shrink-0 ui-focus"
      >
        <span aria-hidden>{isDark ? "☀" : "☾"}</span>
        <span>{isDark ? "Light" : "Dark"}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
      title={isDark ? "Switch to light theme" : "Switch to dark theme"}
      className="font-mono-tech inline-flex items-center gap-1.5 border border-[var(--wm-sysbar-btn-border)] bg-[var(--wm-sysbar-btn-bg)] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--wm-sysbar-ink)] hover:brightness-110 transition whitespace-nowrap shrink-0 ui-focus"
    >
      <span aria-hidden>{isDark ? "☀" : "☾"}</span>
      <span className="hidden xs:inline sm:inline">
        {isDark ? "Light" : "Dark"}
      </span>
    </button>
  );
}
