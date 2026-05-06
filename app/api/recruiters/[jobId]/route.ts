import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { jobStore } from "@/lib/storage";
import { findRecruiters, enrichWithGuessedEmails } from "@/lib/recruiters";

export const runtime = "nodejs";

export async function POST(_req: NextRequest, { params }: { params: { jobId: string } }) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const job = await jobStore.getOne(s.userId, params.jobId);
  if (!job) return NextResponse.json({ error: "job not found" }, { status: 404 });

  const contacts = await findRecruiters(job.company, job.title, { limit: 8 });
  const enriched = enrichWithGuessedEmails(contacts, job.companyWebsite ?? null);
  await jobStore.update(s.userId, job.id, { recruiters: enriched });
  return NextResponse.json({ contacts: enriched });
}
