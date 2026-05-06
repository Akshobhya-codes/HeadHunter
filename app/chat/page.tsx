import { redirect } from "next/navigation";
import { stackServerApp } from "@/stack";
import Sidebar from "@/components/Sidebar";
import Chat from "@/components/Chat";
import { conversationStore, profileStore } from "@/lib/storage";

export const dynamic = "force-dynamic";

export default async function ChatPage() {
  const user = await stackServerApp.getUser();
  if (!user) redirect("/handler/sign-in?after_auth_return_to=/chat");
  const profile = await profileStore.get(user.id);
  if (!profile || profile.targetRoles.length === 0) redirect("/onboarding");

  const list = await conversationStore.list(user.id);
  const latest = list[0] ?? null;

  return (
    <main className="flex h-screen overflow-hidden">
      <Sidebar email={user.primaryEmail ?? undefined} name={user.displayName ?? undefined} />
      <div className="flex h-screen flex-1 flex-col overflow-hidden">
        <Chat profile={profile} initialConversation={latest} />
      </div>
    </main>
  );
}
