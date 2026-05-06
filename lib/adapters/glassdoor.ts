import type { ActorSpec, Job, SearchParams } from "../types";
import { firstString, isoDateOrNull, numberOrNull, originOf, safeUrl } from "./normalize";

function adapter(item: any): Partial<Job> {
  if (!item || typeof item !== "object") return {};
  const jobUrl = safeUrl(firstString(item.jobUrl, item.url, item.applyUrl, item.link));
  const employer = item.employer ?? item.company ?? null;
  const company = firstString(employer?.name, item.employerName, item.companyName, item.company);
  const description = firstString(item.description, item.jobDescription, item.descriptionText);
  const pay = item.payPeriodAdjustedPay ?? item.salary ?? {};
  const salaryMin = numberOrNull(item.salaryMin ?? pay.p10 ?? pay.min);
  const salaryMax = numberOrNull(item.salaryMax ?? pay.p90 ?? pay.max);

  return {
    title: firstString(item.title, item.jobTitle, item.position),
    company,
    location: firstString(item.location, item.locationName, item.cityState),
    jobUrl,
    sourceUrl: jobUrl,
    description,
    datePosted:
      isoDateOrNull(item.postedAt ?? item.datePosted ?? item.discoveryDate) ??
      (typeof item.ageInDays === "number" && Number.isFinite(item.ageInDays)
        ? new Date(Date.now() - item.ageInDays * 86_400_000).toISOString()
        : null),
    employmentType: firstString(item.employmentType, item.jobType) || null,
    seniority: firstString(item.seniority, item.experienceLevel) || null,
    salaryMin,
    salaryMax,
    salaryCurrency: firstString(item.payCurrency, pay.currency) || (salaryMin || salaryMax ? "USD" : null),
    companyWebsite: safeUrl(firstString(employer?.website, item.companyWebsite)) || originOf(jobUrl),
    rawData: item,
  };
}

export const GlassdoorAdapter: ActorSpec = {
  key: "glassdoor",
  label: "Glassdoor",
  source: "Glassdoor",
  actorId: process.env.APIFY_ACTOR_GLASSDOOR || "bebity~glassdoor-jobs-scraper",
  runMode: "sync",
  enabled: true,
  cacheTtlMs: 60 * 60 * 1000,
  timeoutSecs: 120,
  buildInput: (p: SearchParams) => ({
    keyword: p.query || p.roles.join(" "),
    location: p.locations[0] || "United States",
    maxItems: p.limit ?? 25,
  }),
  adapter,
};
