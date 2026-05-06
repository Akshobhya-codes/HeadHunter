import type { Job, RemoteType } from "../types";

export const cleanString = (v: unknown): string => {
  if (typeof v === "string") return v.replace(/\s+/g, " ").trim();
  if (typeof v === "number") return String(v);
  return "";
};

export const firstString = (...candidates: unknown[]): string => {
  for (const c of candidates) {
    const s = cleanString(c);
    if (s) return s;
  }
  return "";
};

export const firstDefined = <T>(...candidates: (T | null | undefined)[]): T | null => {
  for (const c of candidates) if (c !== null && c !== undefined) return c;
  return null;
};

export const numberOrNull = (v: unknown): number | null => {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string") {
    const m = v.replace(/[,$\s]/g, "").match(/(\d+(?:\.\d+)?)/);
    if (!m) return null;
    const n = Number(m[1]);
    return Number.isFinite(n) ? n : null;
  }
  return null;
};

export const isoDateOrNull = (v: unknown): string | null => {
  if (!v) return null;
  if (typeof v === "string") {
    const trimmed = v.trim();
    if (!trimmed) return null;
    const d = new Date(trimmed);
    if (!isNaN(d.getTime())) return d.toISOString();
    const ago = parseRelativeDate(trimmed);
    if (ago) return ago;
    return null;
  }
  if (typeof v === "number") {
    const ms = v < 1e12 ? v * 1000 : v;
    const d = new Date(ms);
    return isNaN(d.getTime()) ? null : d.toISOString();
  }
  return null;
};

const parseRelativeDate = (s: string): string | null => {
  const m = s.toLowerCase().match(/(\d+)\s*(minute|hour|day|week|month|year)s?\s*ago/);
  if (!m) return null;
  const n = Number(m[1]);
  const unit = m[2];
  const ms =
    unit === "minute" ? n * 60_000 :
    unit === "hour" ? n * 3_600_000 :
    unit === "day" ? n * 86_400_000 :
    unit === "week" ? n * 7 * 86_400_000 :
    unit === "month" ? n * 30 * 86_400_000 :
    n * 365 * 86_400_000;
  return new Date(Date.now() - ms).toISOString();
};

export const detectRemote = (text: string): RemoteType => {
  const t = text.toLowerCase();
  if (/\bhybrid\b/.test(t)) return "hybrid";
  if (/\b(fully remote|work from home|wfh|distributed|anywhere)\b/.test(t)) return "remote";
  if (/\bremote\b/.test(t) && !/\bnon[- ]remote\b/.test(t)) return "remote";
  if (/\b(on[- ]?site|in[- ]?office|in person)\b/.test(t)) return "onsite";
  return "unknown";
};

const SKILL_KEYS = [
  "react", "next.js", "vue", "svelte", "angular", "node.js", "node", "deno", "bun",
  "typescript", "javascript", "python", "go", "golang", "rust", "java", "kotlin",
  "swift", "objective-c", "ruby", "rails", "php", "laravel", "c++", "c#", "elixir",
  "aws", "gcp", "azure", "kubernetes", "docker", "terraform", "ansible", "pulumi",
  "postgres", "postgresql", "mysql", "mongodb", "redis", "elasticsearch", "snowflake",
  "graphql", "rest", "grpc", "kafka", "rabbitmq", "airflow", "spark", "dbt",
  "tensorflow", "pytorch", "jax", "llm", "rag", "langchain", "vector database",
  "figma", "design systems", "ux", "ui", "product management", "data engineering",
  "mlops", "platform engineering", "devops", "sre", "security", "infosec",
];

export const inferSkills = (text: string): string[] => {
  if (!text) return [];
  const t = text.toLowerCase();
  const found = new Set<string>();
  for (const k of SKILL_KEYS) if (t.includes(k)) found.add(k);
  return Array.from(found).slice(0, 12);
};

const idFor = (source: string, url: string, title: string, company: string): string => {
  const seed = `${source}|${url}|${title}|${company}`.toLowerCase();
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) | 0;
  return `j_${(h >>> 0).toString(36)}`;
};

export function fillJob(partial: Partial<Job>, source: string): Job {
  const description = cleanString(partial.description);
  const title = cleanString(partial.title) || "Untitled role";
  const company = cleanString(partial.company) || "Unknown company";
  const sourceUrl = cleanString(partial.sourceUrl) || cleanString(partial.jobUrl);
  const jobUrl = cleanString(partial.jobUrl) || sourceUrl;
  const location = cleanString(partial.location);
  const remoteType =
    partial.remoteType && partial.remoteType !== "unknown"
      ? partial.remoteType
      : detectRemote(`${title} ${location} ${description}`);
  const skills = partial.skills && partial.skills.length ? partial.skills : inferSkills(`${title} ${description}`);

  return {
    id: partial.id || idFor(source, jobUrl || `${title}|${company}`, title, company),
    title,
    company,
    location,
    remoteType,
    source,
    sourceUrl,
    jobUrl,
    description,
    datePosted: partial.datePosted ?? null,
    salaryMin: partial.salaryMin ?? null,
    salaryMax: partial.salaryMax ?? null,
    salaryCurrency: partial.salaryCurrency ?? null,
    seniority: partial.seniority ?? null,
    employmentType: partial.employmentType ?? null,
    skills,
    companyWebsite: partial.companyWebsite ?? null,
    rawData: partial.rawData ?? null,
  };
}

export function safeUrl(v: unknown): string {
  const s = cleanString(v);
  if (!s) return "";
  if (/^https?:\/\//i.test(s)) return s;
  if (/^www\./i.test(s)) return `https://${s}`;
  return s;
}

export function originOf(url: string): string | null {
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
}
