import { redirect } from "next/navigation";
import { stackServerApp } from "@/stack";
import Sidebar from "@/components/Sidebar";
import ProfileEditor from "@/components/ProfileEditor";
import { profileStore } from "@/lib/storage";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const user = await stackServerApp.getUser();
  if (!user) redirect("/handler/sign-in?after_auth_return_to=/profile");
  const profile = await profileStore.get(user.id);
  if (!profile || profile.targetRoles.length === 0) redirect("/onboarding");

  return (
    <main className="flex h-screen overflow-hidden">
      <Sidebar email={user.primaryEmail ?? undefined} name={user.displayName ?? undefined} />
      <div className="flex h-screen flex-1 flex-col overflow-y-auto">
        <div className="mx-auto w-full max-w-3xl px-8 py-12">
          <header className="mb-10">
            <h1 className="text-2xl font-semibold tracking-tight">Profile</h1>
            <p className="mt-1 text-sm text-white/55">
              Edit anything here and the agent uses the new context immediately.
            </p>
          </header>
          <ProfileEditor initial={profile} email={user.primaryEmail ?? undefined} />
        </div>
      </div>
    </main>
  );
}
