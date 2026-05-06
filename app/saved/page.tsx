import { redirect } from "next/navigation";
import { stackServerApp } from "@/stack";
import Sidebar from "@/components/Sidebar";
import SavedList from "@/components/SavedList";
import { jobStore, profileStore } from "@/lib/storage";

export const dynamic = "force-dynamic";

export default async function SavedPage() {
  const user = await stackServerApp.getUser();
  if (!user) redirect("/handler/sign-in?after_auth_return_to=/saved");
  const profile = await profileStore.get(user.id);
  if (!profile) redirect("/onboarding");

  const all = await jobStore.getAll(user.id);
  const saved = all.filter((j) => j.saved).sort((a, b) => (b.ranking?.fitScore ?? 0) - (a.ranking?.fitScore ?? 0));
  const applied = all.filter((j) => j.applied);

  return (
    <main className="flex h-screen overflow-hidden">
      <Sidebar email={user.primaryEmail ?? undefined} name={user.displayName ?? undefined} />
      <div className="flex h-screen flex-1 flex-col overflow-y-auto">
        <div className="mx-auto w-full max-w-5xl px-8 py-12">
          <header className="mb-8">
            <h1 className="text-2xl font-semibold tracking-tight">Shortlist</h1>
            <p className="mt-1 text-sm text-white/55">
              {saved.length} saved · {applied.length} applied
            </p>
          </header>
          <SavedList initialJobs={saved} />
        </div>
      </div>
    </main>
  );
}
