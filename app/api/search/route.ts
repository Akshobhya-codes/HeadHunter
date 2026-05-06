import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { jobStore, profileStore, searchStore } from "@/lib/storage";
import { ApifyClient, runSearchAcrossActors } from "@/lib/apify";
import { rankJobs } from "@/lib/ai";
import { generateSearchQueries } from "@/lib/queries";
import type { SearchParams, SearchRecord, StoredJob } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 300;

export async function POST(req: NextRequest) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  if (!process.env.APIFY_TOKEN) {
    return NextResponse.json(
      { error: "APIFY_TOKEN not configured on the server. Add it to .env.local." },
      { status: 500 },
    );
  }

  const body = (await req.json().catch(() => ({}))) as Partial<SearchParams> & {
    actorKeys?: string[];
    forceFresh?: boolean;
    maxQueriesPerActor?: number;
  };
  const profile = await profileStore.get(s.userId);
  if (!profile) return NextResponse.json({ error: "profile required" }, { status: 400 });
  if (profile.targetRoles.length === 0) {
    return NextResponse.json({ error: "Add at least one target role to your profile" }, { status: 400 });
  }

  const baseParams: SearchParams = {
    roles: body.roles?.length ? body.roles : profile.targetRoles,
    locations: body.locations?.length ? body.locations : profile.locations,
    remote: body.remote ?? profile.remotePreference,
    companies: body.companies ?? profile.targetCompanies,
    keywords: body.keywords ?? [],
    limit: body.limit ?? 25,
  };

  const id = `s_${Date.now().toString(36)}`;
  const record: SearchRecord = {
    id,
    userId: s.userId,
    startedAt: new Date().toISOString(),
    status: "running",
    params: baseParams,
    jobIds: [],
    errors: [],
    demoMode: false,
  };
  await searchStore.create(record);

  const errors: string[] = [];
  const sourceBreakdown: Record<string, number> = {};
  const queriesUsed = generateSearchQueries(profile, { maxQueries: 16 }).map((q) => q.text);

  const client = new ApifyClient(process.env.APIFY_TOKEN!);
  const { jobs: liveJobs, results } = await runSearchAcrossActors(client, profile, {
    actorKeys: body.actorKeys,
    maxQueriesPerActor: body.maxQueriesPerActor ?? 2,
    forceFresh: body.forceFresh ?? false,
    baseParams,
  });
  for (const r of results) {
    if (r.error) errors.push(`${r.source}: ${r.error}`);
    if (r.count > 0) sourceBreakdown[r.source] = (sourceBreakdown[r.source] ?? 0) + r.count;
  }

  const rankings = await rankJobs(profile, liveJobs, { resume: profile.resume });
  const ranked: StoredJob[] = liveJobs.map((j, i) => ({ ...j, ranking: rankings[i] }));
  ranked.sort((a, b) => (b.ranking?.fitScore ?? 0) - (a.ranking?.fitScore ?? 0));

  await jobStore.upsert(s.userId, ranked);
  await searchStore.update(s.userId, id, {
    status: "complete",
    jobIds: ranked.map((j) => j.id),
    errors,
    demoMode: false,
  });

  return NextResponse.json({
    searchId: id,
    errors,
    count: ranked.length,
    sourceBreakdown,
    queries: queriesUsed,
    jobs: ranked,
  });
}
