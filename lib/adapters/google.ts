import type { ActorSpec, Job, SearchParams } from "../types";
import { firstString, isoDateOrNull, originOf, safeUrl } from "./normalize";

function adapter(item: any): Partial<Job> {
  if (!item || typeof item !== "object") return {};
  const jobUrl = safeUrl(
    firstString(item.applyLink, item.shareLink, item.url, item.applyLinks?.[0]?.link, item.applyOptions?.[0]?.link),
  );

  let location = firstString(item.location, item.locationName);
  if (!location && Array.isArray(item.locations) && item.locations.length) {
    location = firstString(item.locations[0]?.name, item.locations[0]);
  }

  return {
    title: firstString(item.title, item.jobTitle, item.position),
    company: firstString(item.companyName, item.company, item.employer),
    location,
    jobUrl,
    sourceUrl: jobUrl,
    description: firstString(item.description, item.jobDescription, item.snippet),
    datePosted: isoDateOrNull(item.postedAt ?? item.datePosted ?? item.detectedExtensions?.posted_at),
    employmentType:
      firstString(item.scheduleType, item.detectedExtensions?.schedule_type, item.employmentType) || null,
    seniority: null,
    salaryMin: null,
    salaryMax: null,
    salaryCurrency: null,
    companyWebsite: safeUrl(firstString(item.companyUrl)) || originOf(jobUrl),
    rawData: item,
  };
}

export const GoogleJobsAdapter: ActorSpec = {
  key: "google",
  label: "Google Jobs",
  source: "Google Jobs",
  actorId: process.env.APIFY_ACTOR_GOOGLE || "dan.poltavski~google-jobs-scraper",
  runMode: "sync",
  enabled: true,
  cacheTtlMs: 60 * 60 * 1000,
  timeoutSecs: 120,
  buildInput: (p: SearchParams) => ({
    queries: p.query ? [p.query] : p.roles.map((r) => `${r} ${p.locations[0] || ""}`.trim()),
    maxResults: p.limit ?? 25,
    countryCode: "us",
    languageCode: "en",
  }),
  adapter,
};
