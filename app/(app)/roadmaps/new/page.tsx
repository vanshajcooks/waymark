import Link from "next/link";
import { redirect } from "next/navigation";
import { getAuthenticatedDbUser } from "../../../../lib/auth-guards";
import CreateRoadmapForm from "../../../../components/roadmap/CreateRoadmapForm.client";

export default async function NewRoadmapPage() {
  const user = await getAuthenticatedDbUser();
  if (!user) {
    redirect("/login");
  }

  return (
    <div className="space-y-5 max-w-2xl">
      <div>
        <Link
          href="/roadmaps"
          className="font-mono-tech text-xs font-bold text-[var(--wm-cobalt-soft-ink)] hover:underline"
        >
          ← Back to Roadmaps
        </Link>
      </div>

      <header className="wm-window-white overflow-hidden">
        <div className="wm-window-bar font-mono-tech flex items-center justify-between px-3 py-1 text-[10px] font-bold uppercase tracking-widest">
          <span>W:/roadmaps/new</span>
          <span aria-hidden className="flex items-center gap-1">
            <span className="wm-win-dot">_</span>
            <span className="wm-win-dot">□</span>
          </span>
        </div>
        <div className="wm-halftone p-4">
          <div className="wm-surface p-3 space-y-1">
            <h1 className="h2">Create a new roadmap</h1>
            <p className="text-xs text-[var(--wm-ink-muted)]">
              New roadmaps start as a draft so you can add steps, resources, and
              co-moderators before publishing.
            </p>
          </div>
        </div>
      </header>

      <CreateRoadmapForm />
    </div>
  );
}
