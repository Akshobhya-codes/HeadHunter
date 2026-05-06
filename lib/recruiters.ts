import type { RecruiterContact } from "./types";

const SERPER_ENDPOINT = "https://google.serper.dev/search";

interface SerperResult {
  title: string;
  link: string;
  snippet?: string;
}

interface SerperResponse {
  organic?: SerperResult[];
}

async function serperSearch(query: string, num = 10): Promise<SerperResult[]> {
  const key = process.env.SERPER_API_KEY;
  if (!key) return [];
  try {
    const res = await fetch(SERPER_ENDPOINT, {
      method: "POST",
      headers: { "x-api-key": key, "content-type": "application/json" },
      body: JSON.stringify({ q: query, num }),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as SerperResponse;
    return data.organic ?? [];
  } catch {
    return [];
  }
}

const RECRUITER_TITLES = [
  "recruiter",
  "talent",
  "people",
  "hr",
  "talent acquisition",
  "head of people",
  "head of talent",
  "hiring manager",
  "engineering manager",
  "director of engineering",
  "head of engineering",
];

function looksLikeLinkedInProfile(url: string): boolean {
  return /linkedin\.com\/in\//i.test(url);
}

function parseTitleFromSnippet(snippet: string, fallback: string): { name: string; title: string } {
  const dashSplit = snippet.split(/\s[-–|]\s/);
  if (dashSplit.length >= 2) {
    return { name: fallback || dashSplit[0].trim(), title: dashSplit[1].trim() };
  }
  return { name: fallback, title: snippet.split(".")[0].trim() };
}

function extractName(title: string): string {
  const cleaned = title.replace(/\s*[-–|]\s*LinkedIn.*$/i, "").trim();
  const dashSplit = cleaned.split(/\s[-–|]\s/);
  return dashSplit[0].trim();
}

export async function findRecruiters(
  company: string,
  role?: string,
  opts: { limit?: number } = {},
): Promise<RecruiterContact[]> {
  if (!company) return [];
  const limit = opts.limit ?? 8;
  const queries = [
    `site:linkedin.com/in "${company}" (recruiter OR "talent acquisition" OR "head of people" OR "head of talent")`,
    `site:linkedin.com/in "${company}" (${role || "engineering"} manager OR director)`,
  ];

  const seen = new Set<string>();
  const out: RecruiterContact[] = [];

  for (const q of queries) {
    const results = await serperSearch(q, 10);
    for (const r of results) {
      if (!looksLikeLinkedInProfile(r.link)) continue;
      const url = r.link.split("?")[0];
      if (seen.has(url)) continue;
      seen.add(url);
      const name = extractName(r.title || "");
      const { title } = parseTitleFromSnippet(r.snippet || "", name);
      const lowered = `${title} ${r.title}`.toLowerCase();
      const matchedTitle = RECRUITER_TITLES.some((t) => lowered.includes(t));
      out.push({
        name,
        title: title || (matchedTitle ? "Recruiting / talent" : "Team member"),
        company,
        linkedinUrl: url,
        snippet: r.snippet,
        source: "serper",
        emailConfidence: "unknown",
      });
      if (out.length >= limit) return out;
    }
  }
  return out;
}

export function guessEmailPattern(name: string, companyDomain: string): string | null {
  if (!name || !companyDomain) return null;
  const domain = companyDomain
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .replace(/\/.*$/, "");
  if (!domain) return null;
  const parts = name.toLowerCase().split(/\s+/).filter(Boolean);
  if (parts.length < 2) return null;
  const first = parts[0].replace(/[^a-z]/g, "");
  const last = parts[parts.length - 1].replace(/[^a-z]/g, "");
  if (!first || !last) return null;
  return `${first}.${last}@${domain}`;
}

export function enrichWithGuessedEmails(
  contacts: RecruiterContact[],
  companyDomain: string | null,
): RecruiterContact[] {
  if (!companyDomain) return contacts;
  return contacts.map((c) => {
    if (c.email) return c;
    const guessed = guessEmailPattern(c.name, companyDomain);
    if (!guessed) return c;
    return { ...c, email: guessed, emailConfidence: "guessed" as const };
  });
}
