import type { ActorSpec, Job, SearchParams, SearchQuery, UserProfile } from "./types";
import { fillJob } from "./adapters/normalize";
import { getEnabledActors } from "./adapters";
import { cacheKey, readCache, writeCache } from "./apify-cache";
import { generateSearchQueries, searchParamsForQuery } from "./queries";

const API_BASE = "https://api.apify.com/v2";
const DEFAULT_TIMEOUT_MS = 120_000;
const POLL_INTERVAL_MS = 2500;
const POLL_MAX_MS = 4 * 60 * 1000;

export interface FetchOpts {
  method?: "GET" | "POST";
  body?: unknown;
  signal?: AbortSignal;
  maxRetries?: number;
  retryOn?: number[];
}

export interface ActorRunOptions {
  timeoutSecs?: number;
  cacheTtlMs?: number;
  forceFresh?: boolean;
  signal?: AbortSignal;
}

export interface ActorRunResult {
  source: string;
  actorKey: string;
  actorId: string;
  jobs: Job[];
  count: number;
  cached: boolean;
  fromQueries: string[];
  durationMs: number;
  error?: string;
}

export class ApifyClient {
  constructor(private token: string) {
    if (!token) throw new Error("ApifyClient requires APIFY_TOKEN");
  }

  private async fetchJson(path: string, opts: FetchOpts = {}): Promise<any> {
    const url = path.startsWith("http") ? path : `${API_BASE}${path}`;
    const finalUrl = url.includes("?") ? `${url}&token=${this.token}` : `${url}?token=${this.token}`;
    const maxRetries = opts.maxRetries ?? 3;
    const retryOn = opts.retryOn ?? [408, 429, 500, 502, 503, 504];

    let lastErr: unknown = null;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        const res = await fetch(finalUrl, {
          method: opts.method ?? "GET",
          headers: opts.body ? { "content-type": "application/json" } : undefined,
          body: opts.body ? JSON.stringify(opts.body) : undefined,
          signal: opts.signal,
        });
        if (res.ok) {
          if (res.status === 204) return null;
          const ct = res.headers.get("content-type") || "";
          return ct.includes("application/json") ? await res.json() : await res.text();
        }
        if (!retryOn.includes(res.status) || attempt === maxRetries) {
          const text = await res.text().catch(() => "");
          throw new ApifyError(`HTTP ${res.status}: ${text.slice(0, 200)}`, res.status);
        }
        const retryAfter = Number(res.headers.get("retry-after"));
        const backoffMs = Number.isFinite(retryAfter) && retryAfter > 0
          ? retryAfter * 1000
          : Math.min(1000 * 2 ** attempt + Math.random() * 250, 15_000);
        await sleep(backoffMs);
      } catch (e: any) {
        lastErr = e;
        if (e?.name === "AbortError") throw e;
        if (attempt === maxRetries) break;
        await sleep(Math.min(1000 * 2 ** attempt, 8000));
      }
    }
    throw lastErr instanceof Error ? lastErr : new Error(String(lastErr));
  }

  async runActorSync(actorId: string, input: Record<string, unknown>, opts: ActorRunOptions = {}): Promise<any[]> {
    const timeoutSecs = opts.timeoutSecs ?? Math.floor(DEFAULT_TIMEOUT_MS / 1000);
    const path = `/acts/${encodeURIComponent(actorId)}/run-sync-get-dataset-items?timeout=${timeoutSecs}&clean=1`;
    const items = await this.fetchJson(path, { method: "POST", body: input, signal: opts.signal, maxRetries: 1 });
    return Array.isArray(items) ? items : [];
  }

  async startActorRun(actorId: string, input: Record<string, unknown>): Promise<{ runId: string; defaultDatasetId: string }> {
    const path = `/acts/${encodeURIComponent(actorId)}/runs`;
    const data = await this.fetchJson(path, { method: "POST", body: input });
    const run = data?.data ?? data;
    return { runId: run.id, defaultDatasetId: run.defaultDatasetId };
  }

  async getRun(runId: string): Promise<{ status: string; defaultDatasetId: string; finishedAt?: string }> {
    const data = await this.fetchJson(`/actor-runs/${encodeURIComponent(runId)}`);
    const run = data?.data ?? data;
    return { status: run.status, defaultDatasetId: run.defaultDatasetId, finishedAt: run.finishedAt };
  }

  async getDatasetItems(datasetId: string, opts: { limit?: number; offset?: number; clean?: boolean } = {}): Promise<any[]> {
    const params = new URLSearchParams();
    if (opts.limit) params.set("limit", String(opts.limit));
    if (opts.offset) params.set("offset", String(opts.offset));
    if (opts.clean !== false) params.set("clean", "1");
    const qs = params.toString();
    const items = await this.fetchJson(`/datasets/${encodeURIComponent(datasetId)}/items${qs ? "?" + qs : ""}`);
    return Array.isArray(items) ? items : [];
  }

  async runActorAndWait(actorId: string, input: Record<string, unknown>, opts: ActorRunOptions = {}): Promise<any[]> {
    const { runId, defaultDatasetId } = await this.startActorRun(actorId, input);
    const deadline = Date.now() + (opts.timeoutSecs ? opts.timeoutSecs * 1000 : POLL_MAX_MS);
    let datasetId = defaultDatasetId;
    while (Date.now() < deadline) {
      if (opts.signal?.aborted) throw new Error("aborted");
      await sleep(POLL_INTERVAL_MS);
      const status = await this.getRun(runId).catch(() => null);
      if (!status) continue;
      datasetId = status.defaultDatasetId || datasetId;
      if (status.status === "SUCCEEDED") {
        return this.getDatasetItems(datasetId, { limit: (input.maxItems as number) || 100 });
      }
      if (["FAILED", "TIMED-OUT", "ABORTED"].includes(status.status)) {
        throw new Error(`Apify run ${status.status}`);
      }
    }
    throw new Error("Apify run timed out");
  }

  async listStoreActors(query: string, limit = 12): Promise<{ id: string; name: string; title: string; description: string }[]> {
    const url = `${API_BASE}/store?search=${encodeURIComponent(query)}&limit=${limit}`;
    try {
      const res = await fetch(url, { headers: { authorization: `Bearer ${this.token}` } });
      if (!res.ok) return [];
      const data = (await res.json()) as any;
      const items = data?.data?.items ?? [];
      return items.map((i: any) => ({
        id: i.username && i.name ? `${i.username}~${i.name}` : i.id,
        name: i.name,
        title: i.title,
        description: i.description,
      }));
    } catch {
      return [];
    }
  }
}

export class ApifyError extends Error {
  constructor(message: string, public status?: number) {
    super(message);
    this.name = "ApifyError";
  }
}

const sleep = (ms: number) => new Promise<void>((res) => setTimeout(res, ms));

async function runOneActorWithInput(
  client: ApifyClient,
  actor: ActorSpec,
  params: SearchParams,
  opts: { forceFresh?: boolean; signal?: AbortSignal } = {},
): Promise<{ items: any[]; cached: boolean }> {
  if (!actor.actorId) throw new Error(`Actor ${actor.key} has no actorId configured`);
  const input = actor.buildInput(params);
  const key = cacheKey(actor.actorId, input);
  const ttl = actor.cacheTtlMs ?? 60 * 60 * 1000;

  if (!opts.forceFresh) {
    const cached = await readCache<any[]>(key, ttl);
    if (cached && cached.length) return { items: cached, cached: true };
  }

  const runOpts: ActorRunOptions = {
    timeoutSecs: actor.timeoutSecs ?? 120,
    signal: opts.signal,
  };

  const items =
    actor.runMode === "async"
      ? await client.runActorAndWait(actor.actorId, input, runOpts)
      : await client.runActorSync(actor.actorId, input, runOpts);

  if (items.length) await writeCache(key, items);
  return { items, cached: false };
}

interface RunSearchOpts {
  actorKeys?: string[];
  maxQueriesPerActor?: number;
  forceFresh?: boolean;
  signal?: AbortSignal;
  baseParams?: Partial<SearchParams>;
}

export async function runSearchAcrossActors(
  client: ApifyClient,
  profile: UserProfile,
  opts: RunSearchOpts = {},
): Promise<{ jobs: Job[]; results: ActorRunResult[]; queries: SearchQuery[] }> {
  const actors = getEnabledActors(opts.actorKeys);
  const queries = generateSearchQueries(profile, { maxQueries: 16 });
  const maxPerActor = opts.maxQueriesPerActor ?? 2;

  const results = await Promise.all(
    actors.map((actor) => runActorAcrossQueries(client, actor, profile, queries, maxPerActor, opts)),
  );

  const seen = new Set<string>();
  const merged: Job[] = [];
  for (const r of results) {
    for (const j of r.jobs) {
      if (seen.has(j.id)) continue;
      seen.add(j.id);
      merged.push(j);
    }
  }

  return { jobs: merged, results, queries };
}

async function runActorAcrossQueries(
  client: ApifyClient,
  actor: ActorSpec,
  profile: UserProfile,
  queries: SearchQuery[],
  maxPerActor: number,
  opts: RunSearchOpts,
): Promise<ActorRunResult> {
  const start = Date.now();
  const picked = pickQueriesForActor(actor, queries, maxPerActor, profile);
  const errors: string[] = [];
  const usedQueries: string[] = [];
  let totalRaw: any[] = [];
  let cachedAll = true;

  if (picked.length === 0) {
    return {
      source: actor.source,
      actorKey: actor.key,
      actorId: actor.actorId,
      jobs: [],
      count: 0,
      cached: false,
      fromQueries: [],
      durationMs: Date.now() - start,
      error: "No matching queries for this actor",
    };
  }

  for (const q of picked) {
    const params = searchParamsForQuery(q, profile, opts.baseParams);
    if (actor.prefersCompanyTargeting) params.companies = q.company ? [q.company] : profile.targetCompanies.slice(0, 5);
    try {
      const { items, cached } = await runOneActorWithInput(client, actor, params, {
        forceFresh: opts.forceFresh,
        signal: opts.signal,
      });
      totalRaw = totalRaw.concat(items);
      usedQueries.push(q.text);
      cachedAll = cachedAll && cached;
    } catch (e: any) {
      cachedAll = false;
      errors.push(`[${q.text}] ${truncate(e?.message || String(e), 160)}`);
    }
  }

  const jobs: Job[] = [];
  const seen = new Set<string>();
  for (const item of totalRaw) {
    try {
      const partial = actor.adapter(item);
      if (!partial || (!partial.title && !partial.description)) continue;
      const job = fillJob(partial, actor.source);
      if (!job.title || job.title === "Untitled role") continue;
      if (seen.has(job.id)) continue;
      seen.add(job.id);
      jobs.push(job);
    } catch {
      // skip malformed item
    }
  }

  return {
    source: actor.source,
    actorKey: actor.key,
    actorId: actor.actorId,
    jobs,
    count: jobs.length,
    cached: cachedAll && jobs.length > 0,
    fromQueries: usedQueries,
    durationMs: Date.now() - start,
    error: errors.length ? errors.join(" | ") : undefined,
  };
}

function pickQueriesForActor(
  actor: ActorSpec,
  queries: SearchQuery[],
  maxPerActor: number,
  profile: UserProfile,
): SearchQuery[] {
  if (actor.prefersCompanyTargeting) {
    const companyQueries = queries.filter((q) => q.kind === "company-careers" || q.kind === "company-role");
    if (companyQueries.length) return companyQueries.slice(0, Math.max(1, maxPerActor));
    return [];
  }
  if (actor.key === "google") {
    return queries.filter((q) => q.kind !== "company-careers").slice(0, maxPerActor);
  }
  if (actor.key === "linkedin" || actor.key === "indeed" || actor.key === "glassdoor") {
    const preferred = queries.filter((q) => q.kind === "role-location" || q.kind === "role-remote");
    const fallback = queries.filter((q) => q.kind === "role-industry" || q.kind === "stage-role");
    return [...preferred, ...fallback].slice(0, maxPerActor);
  }
  return queries.filter((q) => q.kind !== "company-careers").slice(0, maxPerActor);
}

function truncate(s: string, n: number): string {
  return s.length > n ? s.slice(0, n - 1) + "…" : s;
}
