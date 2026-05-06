import "server-only";
import { stackServerApp } from "@/stack";

export interface Session {
  userId: string;
  email: string;
  name?: string;
}

export async function getSession(): Promise<Session | null> {
  const user = await stackServerApp.getUser();
  if (!user) return null;
  return {
    userId: user.id,
    email: user.primaryEmail ?? "",
    name: user.displayName ?? undefined,
  };
}

export async function requireSession(): Promise<Session> {
  const s = await getSession();
  if (!s) throw new Error("unauthorized");
  return s;
}
