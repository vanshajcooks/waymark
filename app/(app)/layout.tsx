import AppNavbar from "../../components/layout/AppNavbar";
import { getAuthenticatedDbUser } from "../../lib/auth-guards";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getAuthenticatedDbUser();

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100">
      <AppNavbar
        user={user ? { username: user.username, role: user.role } : null}
      />
      <main className="mx-auto max-w-7xl px-4 sm:px-6 py-8 sm:py-10">
        {children}
      </main>
    </div>
  );
}
