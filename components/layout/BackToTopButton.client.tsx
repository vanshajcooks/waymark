"use client";

export default function BackToTopButton() {
  return (
    <button
      type="button"
      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      className="wm-btn font-mono-tech px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider ui-focus"
    >
      Top ↑
    </button>
  );
}
