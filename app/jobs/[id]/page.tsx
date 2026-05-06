import { redirect } from "next/navigation";
import Link from "next/link";
import Sidebar from "@/components/Sidebar";
import JobDetailClient from "@/components/JobDetailClient";
import { stackServerApp } from "@/stack";
import { jobStore } from "@/lib/storage";

export const dynamic = "force-dynamic";

export default async function JobDetailPage({ params }: { params: { id: string } }) {
  const user = await stackServerApp.getUser();
  if (!user) redirect(`/handler/sign-in?after_auth_return_to=/jobs/${params.id}`);
  const job = await jobStore.getOne(user.id, params.id);

  return (
    <main className="flex h-screen overflow-hidden">
      <Sidebar email={user.primaryEmail ?? undefined} name={user.displayName ?? undefined} />
      <div className="flex h-screen flex-1 flex-col overflow-y-auto">
        <div className="mx-auto w-full max-w-3xl px-8 py-10">
          <Link href="/chat" className="mb-4 inline-block text-sm text-white/55 hover:text-white">
            ← back to chat
          </Link>
          {job ? (
            <JobDetailClient initial={job} />
          ) : (
            <div className="panel p-10 text-center">
              <h2 className="text-lg font-semibold">Job not found</h2>
              <p className="mt-1 text-sm text-white/55">It may have been removed from your shortlist.</p>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
