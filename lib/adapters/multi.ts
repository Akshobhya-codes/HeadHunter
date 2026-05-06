import type { ActorSpec, Job, SearchParams } from "../types";
import { firstString, isoDateOrNull, numberOrNull, originOf, safeUrl } from "./normalize";

function adapter(item: any): Partial<Job> {
  if (!item || typeof item !== "object") return {};
  const jobUrl = safeUrl(firstString(item.applyUrl, item.url, item.link, item.jobUrl));
  const description = firstString(item.description, item.descriptionText, item.snippet, item.summary);
  const sourceLabel = firstString(item.source, item.platform, item.site);
  const salaryMin = numberOrNull(item.salaryMin ?? item.salary?.min);
  const salaryMax = numberOrNull(item.salaryMax ?? item.salary?.max);

  return {
    title: firstString(item.title, item.jobTitle, item.position),
    company: firstString(item.company, item.companyName, item.employer),
    location: firstString(item.location, item.jobLocation, item.locationName),
    jobUrl,
    sourceUrl: jobUrl,
    description,
    datePosted: isoDateOrNull(item.datePosted ?? item.postedAt ?? item.publishedAt ?? item.scrapedAt),
    employmentType: firstString(item.employmentType, item.jobType) || null,
    seniority: firstString(item.seniorityLevel, item.seniority, item.experienceLevel) || null,
    salaryMin,
    salaryMax,
    salaryCurrency: firstString(item.salary?.currency, item.currency) || (salaryMin || salaryMax ? "USD" : null),
    companyWebsite: safeUrl(firstString(item.companyWebsite, item.companyUrl)) || originOf(jobUrl),
    rawData: { ...item, _aggregator_source: sourceLabel || null },
  };
}

export const MultiSourceAdapter: ActorSpec = {
  key: "multi",
  label: "Multi-source aggregator",
  source: "Multi-source",
  actorId: process.env.APIFY_ACTOR_MULTI || "",
  runMode: "async",
  enabled: !!process.env.APIFY_ACTOR_MULTI,
  cacheTtlMs: 60 * 60 * 1000,
  timeoutSecs: 240,
  buildInput: (p: SearchParams) => ({
    query: p.query || p.roles.join(" "),
    location: p.locations[0] || "",
    maxItems: p.limit ?? 25,
    sources: ["linkedin", "indeed", "glassdoor"],
  }),
  adapter,
};
