import type { SearchParams, SearchQuery, UserProfile } from "./types";

interface GenerateOpts {
  maxQueries?: number;
  maxRolesUsed?: number;
  maxLocationsUsed?: number;
  maxCompaniesUsed?: number;
}

export function generateSearchQueries(profile: UserProfile, opts: GenerateOpts = {}): SearchQuery[] {
  const maxQueries = opts.maxQueries ?? 12;
  const roles = profile.targetRoles.slice(0, opts.maxRolesUsed ?? 3);
  const locations = profile.locations.slice(0, opts.maxLocationsUsed ?? 3);
  const industries = profile.industries.slice(0, 2);
  const stages = profile.startupStages.slice(0, 2);
  const companies = profile.targetCompanies.slice(0, opts.maxCompaniesUsed ?? 5);
  const wantsRemote = profile.remotePreference === "remote" || profile.remotePreference === "any";

  const queries: SearchQuery[] = [];

  for (const company of companies) {
    queries.push({
      text: `${company} careers`,
      role: roles[0] || "engineer",
      company,
      remote: false,
      kind: "company-careers",
    });
  }

  for (const role of roles) {
    for (const company of companies) {
      queries.push({
        text: `${company} ${role}`,
        role,
        company,
        remote: false,
        kind: "company-role",
      });
    }

    for (const location of locations) {
      queries.push({
        text: `${role} ${location}`,
        role,
        location,
        remote: false,
        kind: "role-location",
      });
    }

    if (wantsRemote) {
      queries.push({
        text: `${role} remote`,
        role,
        remote: true,
        kind: "role-remote",
      });
    }

    for (const industry of industries) {
      queries.push({
        text: `${role} ${industry}`,
        role,
        industry,
        remote: false,
        kind: "role-industry",
      });
    }

    for (const stage of stages) {
      queries.push({
        text: `${stage} ${role}`,
        role,
        stage,
        remote: false,
        kind: "stage-role",
      });
    }
  }

  return dedupeBy(queries, (q) => q.text.toLowerCase()).slice(0, maxQueries);
}

export function searchParamsForQuery(
  q: SearchQuery,
  profile: UserProfile,
  base: Partial<SearchParams> = {},
): SearchParams {
  return {
    roles: [q.role],
    locations: q.location ? [q.location] : profile.locations.slice(0, 1),
    remote: q.remote ? "remote" : profile.remotePreference,
    companies: q.company ? [q.company] : [],
    keywords: q.industry ? [q.industry] : q.stage ? [q.stage] : [],
    limit: base.limit ?? 25,
    query: q.text,
  };
}

function dedupeBy<T>(arr: T[], key: (v: T) => string): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const v of arr) {
    const k = key(v);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(v);
  }
  return out;
}

export function inferCareerPageUrls(company: string): string[] {
  const slug = company
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "")
    .slice(0, 40);
  if (!slug) return [];
  return [
    `https://${slug}.com/careers`,
    `https://www.${slug}.com/careers`,
    `https://${slug}.com/jobs`,
    `https://jobs.${slug}.com`,
    `https://careers.${slug}.com`,
  ];
}
