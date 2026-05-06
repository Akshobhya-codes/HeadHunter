import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { jobStore, profileStore } from "@/lib/storage";
import { generateOutreach } from "@/lib/ai";

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const profile = await profileStore.get(s.userId);
  const job = await jobStore.getOne(s.userId, params.id);
  if (!profile || !job) return NextResponse.json({ error: "missing data" }, { status: 400 });

  const body = await req.json().catch(() => ({}));
  const companyResearch = typeof body?.companyResearch === "string" ? body.companyResearch : undefined;

  const outreach = await generateOutreach(profile, job, job.ranking, { companyResearch });
  await jobStore.update(s.userId, job.id, { outreach });
  return NextResponse.json({ outreach });
}
