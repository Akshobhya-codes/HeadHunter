import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { jobStore } from "@/lib/storage";

export async function GET() {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const jobs = await jobStore.getAll(s.userId);
  jobs.sort((a, b) => (b.ranking?.fitScore ?? 0) - (a.ranking?.fitScore ?? 0));
  return NextResponse.json({ jobs });
}
