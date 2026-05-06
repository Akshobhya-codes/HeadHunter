import { redirect } from "next/navigation";
import { stackServerApp } from "@/stack";
import OnboardingFlow from "@/components/OnboardingFlow";
import { profileStore } from "@/lib/storage";

export const dynamic = "force-dynamic";

export default async function OnboardingPage() {
  const user = await stackServerApp.getUser();
  if (!user) redirect("/handler/sign-in?after_auth_return_to=/onboarding");
  const profile = await profileStore.get(user.id);
  if (profile && profile.targetRoles.length > 0) redirect("/profile");

  return (
    <main className="min-h-screen">
      <div className="mx-auto px-6 py-16">
        <div className="mb-10 text-center">
          <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">Tell Headhunter who you are.</h1>
          <p className="mt-2 text-sm text-white/55">
            5 quick steps. We use this to find roles, rank fit, surface recruiters, and draft outreach.
          </p>
        </div>
        <OnboardingFlow
          initial={profile}
          defaultName={user.displayName ?? undefined}
          defaultEmail={user.primaryEmail ?? undefined}
        />
      </div>
    </main>
  );
}
