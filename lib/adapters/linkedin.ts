import type { ActorSpec, Job, SearchParams } from "../types";
import { firstString, isoDateOrNull, numberOrNull, originOf, safeUrl } from "./normalize";

function adapter(item: any): Partial<Job> {
  if (!item || typeof item !== "object") return {};
  const jobUrl = safeUrl(firstString(item.link, item.url, item.jobUrl, item.job_url, item.applyUrl));
  const description = firstString(item.description, item.descriptionText, item.summary, item.content);
  const company = firstString(item.companyName, item.company, item.organization, item.companyTitle);
  const companyWebsite =
    safeUrl(firstString(item.companyUrl, item.companyWebsite, item.companyLink)) || originOf(jobUrl);

  const salaryMin = numberOrNull(item.salaryMin ?? item.compensationMin ?? item.salary?.min);
  const salaryMax = numberOrNull(item.salaryMax ?? item.compensationMax ?? item.salary?.max);

  return {
    title: firstString(item.title, item.position, item.jobTitle, item.name),
    company,
    location: firstString(item.location, item.formattedLocation, item.city, item.locationName),
    jobUrl,
    sourceUrl: jobUrl,
    description,
    datePosted: isoDateOrNull(item.postedAt ?? item.publishedAt ?? item.datePosted ?? item.listedAt ?? item.postedTime),
    employmentType: firstString(item.employmentType, item.contractType, item.workplaceType) || null,
    seniority: firstString(item.seniorityLevel, item.experienceLevel, item.seniority) || null,
    salaryMin,
    salaryMax,
    salaryCurrency: firstString(item.currency, item.salary?.currency) || (salaryMin || salaryMax ? "USD" : null),
    companyWebsite,
    rawData: item,
  };
}

export const LinkedInAdapter: ActorSpec = {
  key: "linkedin",
  label: "LinkedIn Jobs",
  source: "LinkedIn",
  actorId: process.env.APIFY_ACTOR_LINKEDIN || "bebity~linkedin-jobs-scraper",
  runMode: "sync",
  enabled: true,
  cacheTtlMs: 60 * 60 * 1000,
  timeoutSecs: 120,
  buildInput: (p: SearchParams) => ({
    title: p.query || p.roles.join(" OR "),
    location: p.locations[0] || "United States",
    rows: p.limit ?? 25,
    proxy: { useApifyProxy: true },
    publishedAt: "r604800",
  }),
  adapter,
};
