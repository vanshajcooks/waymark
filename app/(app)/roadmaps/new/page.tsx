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
    <div className="space-y-8">
      <div>
        <Link
          href="/roadmaps"
          className="inline-flex items-center gap-2 text-sm text-neutral-400 hover:text-neutral-200 transition"
        >
          ← Back to Roadmaps
        </Link>
      </div>

      <header className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight text-neutral-100">
          Create a new roadmap
        </h1>
        <p className="text-sm text-neutral-400">
          New roadmaps start as a draft so you can add steps, resources, and
          co-moderators before publishing.
        </p>
      </header>

      <CreateRoadmapForm />
    </div>
  );
}
