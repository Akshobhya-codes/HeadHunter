import { promises as fs } from "fs";
import path from "path";
import crypto from "crypto";

const DIR = path.join(process.cwd(), "data", "apify-cache");
export const DEFAULT_TTL_MS = 60 * 60 * 1000;

export function cacheKey(actorId: string, input: unknown): string {
  const seed = `${actorId}|${stableStringify(input)}`;
  return crypto.createHash("sha256").update(seed).digest("hex").slice(0, 24);
}

export async function readCache<T = unknown>(key: string, ttlMs = DEFAULT_TTL_MS): Promise<T | null> {
  try {
    const file = path.join(DIR, `${key}.json`);
    const stat = await fs.stat(file);
    if (Date.now() - stat.mtimeMs > ttlMs) return null;
    const txt = await fs.readFile(file, "utf8");
    return JSON.parse(txt) as T;
  } catch {
    return null;
  }
}

export async function writeCache(key: string, data: unknown): Promise<void> {
  try {
    await fs.mkdir(DIR, { recursive: true });
    const file = path.join(DIR, `${key}.json`);
    await fs.writeFile(file, JSON.stringify(data));
  } catch {
    // best-effort cache; ignore failures
  }
}

function stableStringify(v: unknown): string {
  if (v === null || typeof v !== "object") return JSON.stringify(v);
  if (Array.isArray(v)) return "[" + v.map(stableStringify).join(",") + "]";
  const keys = Object.keys(v as Record<string, unknown>).sort();
  return "{" + keys.map((k) => JSON.stringify(k) + ":" + stableStringify((v as any)[k])).join(",") + "}";
}
