import { promises as fs } from "fs";
import path from "path";
import type { Conversation, SearchRecord, StoredJob, UserProfile } from "./types";

const DATA_DIR = path.join(process.cwd(), "data");
const PROFILES = path.join(DATA_DIR, "profiles.json");
const JOBS = path.join(DATA_DIR, "jobs.json");
const SEARCHES = path.join(DATA_DIR, "searches.json");
const CONVERSATIONS = path.join(DATA_DIR, "conversations.json");

async function ensure() {
  await fs.mkdir(DATA_DIR, { recursive: true });
  for (const f of [PROFILES, JOBS, SEARCHES, CONVERSATIONS]) {
    try {
      await fs.access(f);
    } catch {
      await fs.writeFile(f, "{}");
    }
  }
}

async function readJson<T>(file: string): Promise<T> {
  await ensure();
  const txt = await fs.readFile(file, "utf8");
  return JSON.parse(txt || "{}") as T;
}

async function writeJson(file: string, data: unknown) {
  await ensure();
  await fs.writeFile(file, JSON.stringify(data, null, 2));
}

export const profileStore = {
  async get(userId: string): Promise<UserProfile | null> {
    const all = await readJson<Record<string, UserProfile>>(PROFILES);
    return all[userId] ?? null;
  },
  async set(profile: UserProfile) {
    const all = await readJson<Record<string, UserProfile>>(PROFILES);
    all[profile.userId] = profile;
    await writeJson(PROFILES, all);
  },
};

export const jobStore = {
  async getAll(userId: string): Promise<StoredJob[]> {
    const all = await readJson<Record<string, StoredJob[]>>(JOBS);
    return all[userId] ?? [];
  },
  async setAll(userId: string, jobs: StoredJob[]) {
    const all = await readJson<Record<string, StoredJob[]>>(JOBS);
    all[userId] = jobs;
    await writeJson(JOBS, all);
  },
  async upsert(userId: string, jobs: StoredJob[]) {
    const existing = await this.getAll(userId);
    const map = new Map(existing.map((j) => [j.id, j]));
    for (const j of jobs) {
      const prev = map.get(j.id);
      map.set(j.id, prev ? { ...prev, ...j, ranking: j.ranking ?? prev.ranking } : j);
    }
    await this.setAll(userId, Array.from(map.values()));
  },
  async update(userId: string, jobId: string, patch: Partial<StoredJob>) {
    const all = await this.getAll(userId);
    const next = all.map((j) => (j.id === jobId ? { ...j, ...patch } : j));
    await this.setAll(userId, next);
    return next.find((j) => j.id === jobId) ?? null;
  },
  async getOne(userId: string, jobId: string): Promise<StoredJob | null> {
    const all = await this.getAll(userId);
    return all.find((j) => j.id === jobId) ?? null;
  },
};

export const conversationStore = {
  async list(userId: string): Promise<Conversation[]> {
    const all = await readJson<Record<string, Conversation[]>>(CONVERSATIONS);
    return all[userId] ?? [];
  },
  async get(userId: string, id: string): Promise<Conversation | null> {
    const list = await this.list(userId);
    return list.find((c) => c.id === id) ?? null;
  },
  async upsert(conv: Conversation): Promise<void> {
    const all = await readJson<Record<string, Conversation[]>>(CONVERSATIONS);
    const list = all[conv.userId] ?? [];
    const idx = list.findIndex((c) => c.id === conv.id);
    if (idx >= 0) list[idx] = conv;
    else list.unshift(conv);
    all[conv.userId] = list.slice(0, 100);
    await writeJson(CONVERSATIONS, all);
  },
  async remove(userId: string, id: string): Promise<void> {
    const all = await readJson<Record<string, Conversation[]>>(CONVERSATIONS);
    all[userId] = (all[userId] ?? []).filter((c) => c.id !== id);
    await writeJson(CONVERSATIONS, all);
  },
};

export const searchStore = {
  async create(record: SearchRecord) {
    const all = await readJson<Record<string, SearchRecord[]>>(SEARCHES);
    const list = all[record.userId] ?? [];
    list.unshift(record);
    all[record.userId] = list.slice(0, 25);
    await writeJson(SEARCHES, all);
  },
  async update(userId: string, id: string, patch: Partial<SearchRecord>) {
    const all = await readJson<Record<string, SearchRecord[]>>(SEARCHES);
    const list = all[userId] ?? [];
    const next = list.map((r) => (r.id === id ? { ...r, ...patch } : r));
    all[userId] = next;
    await writeJson(SEARCHES, all);
  },
  async latest(userId: string): Promise<SearchRecord | null> {
    const all = await readJson<Record<string, SearchRecord[]>>(SEARCHES);
    return (all[userId] ?? [])[0] ?? null;
  },
};
