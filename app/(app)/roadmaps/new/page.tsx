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
    <div className="mx-auto space-y-5 max-w-3xl">
      <div>
        <Link
          href="/roadmaps"
          className="font-mono-tech text-xs font-bold text-[var(--wm-primary-soft-ink)] hover:underline"
        >
          ← Back to Roadmaps
        </Link>
      </div>

      <header className="wm-card p-5 space-y-1">
        <h1 className="h2">Create a new roadmap</h1>
        <p className="text-xs text-[var(--wm-ink-muted)]">
          New roadmaps start as a draft so you can add steps, resources, and
          co-moderators before publishing.
        </p>
      </header>

      <CreateRoadmapForm />
    </div>
  );
}
