import { NextRequest, NextResponse } from "next/server";
import { ApifyClient } from "@/lib/apify";
import { ACTOR_REGISTRY } from "@/lib/adapters";

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q");
  const registry = ACTOR_REGISTRY.map((a) => ({
    key: a.key,
    label: a.label,
    source: a.source,
    actorId: a.actorId,
    enabled: a.enabled,
  }));

  if (!q) return NextResponse.json({ registry, store: [] });

  if (!process.env.APIFY_TOKEN) {
    return NextResponse.json({ registry, store: [], error: "APIFY_TOKEN not configured" });
  }
  const client = new ApifyClient(process.env.APIFY_TOKEN);
  const store = await client.listStoreActors(q, 12).catch(() => []);
  return NextResponse.json({ registry, store });
}
