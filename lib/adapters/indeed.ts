import type { ActorSpec, Job, SearchParams } from "../types";
import { firstString, isoDateOrNull, numberOrNull, originOf, safeUrl } from "./normalize";

function adapter(item: any): Partial<Job> {
  if (!item || typeof item !== "object") return {};
  const jobUrl = safeUrl(firstString(item.url, item.jobUrl, item.link, item.externalApplyLink, item.applyLink));
  const company = firstString(item.company, item.companyName, item.employer);
  const description = firstString(item.description, item.descriptionText, item.snippet, item.summary);
  const salaryRaw = item.salary ?? item.salarySnippet ?? null;
  const salaryMin = numberOrNull(item.salaryMin ?? salaryRaw?.min ?? salaryRaw?.minRate);
  const salaryMax = numberOrNull(item.salaryMax ?? salaryRaw?.max ?? salaryRaw?.maxRate);

  return {
    title: firstString(item.title, item.positionName, item.jobTitle, item.position),
    company,
    location: firstString(item.location, item.jobLocation, item.locationName, item.formattedLocation),
    jobUrl,
    sourceUrl: jobUrl,
    description,
    datePosted: isoDateOrNull(item.postedDate ?? item.date ?? item.datePosted ?? item.postingDate ?? item.scrapedAt),
    employmentType: firstString(item.jobType, item.contractType, item.employmentType) || null,
    seniority: firstString(item.seniority, item.experienceLevel) || null,
    salaryMin,
    salaryMax,
    salaryCurrency: firstString(salaryRaw?.currency, item.currency) || (salaryMin || salaryMax ? "USD" : null),
    companyWebsite: safeUrl(firstString(item.companyUrl, item.companyWebsite)) || originOf(jobUrl),
    rawData: item,
  };
}

export const IndeedAdapter: ActorSpec = {
  key: "indeed",
  label: "Indeed",
  source: "Indeed",
  actorId: process.env.APIFY_ACTOR_INDEED || "misceres~indeed-scraper",
  runMode: "sync",
  enabled: true,
  cacheTtlMs: 60 * 60 * 1000,
  timeoutSecs: 120,
  buildInput: (p: SearchParams) => ({
    position: p.query || p.roles.join(" "),
    country: "US",
    location: p.locations[0] || "",
    maxItems: p.limit ?? 25,
    parseCompanyDetails: false,
    saveOnlyUniqueItems: true,
    followApplyRedirects: false,
  }),
  adapter,
};
