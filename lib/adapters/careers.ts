import type { ActorSpec, Job, SearchParams } from "../types";
import { inferCareerPageUrls } from "../queries";
import { firstString, originOf, safeUrl } from "./normalize";

function adapter(item: any): Partial<Job> {
  if (!item || typeof item !== "object") return {};
  const jobUrl = safeUrl(firstString(item.url, item.link, item.requestUrl, item.metadata?.url));
  const description = firstString(
    item.text,
    item.markdown,
    item.description,
    item.metadata?.description,
    item.content,
  );

  if (!description || description.length < 200) return {};
  if (!/(careers?|jobs?|hiring|positions?|openings?|apply)/i.test(`${jobUrl} ${description.slice(0, 400)}`)) {
    return {};
  }

  const titleHints = description.split(/\n+/).find((line: string) => /[A-Za-z]/.test(line) && line.length < 120) || "";
  const companyFromUrl = (() => {
    const origin = originOf(jobUrl);
    if (!origin) return "";
    const host = origin.replace(/^https?:\/\//, "").replace(/^www\./, "");
    const slug = host.split(".")[0];
    return slug ? slug.charAt(0).toUpperCase() + slug.slice(1) : "";
  })();

  return {
    title: firstString(item.metadata?.title, titleHints, "Careers page listing"),
    company: firstString(item.metadata?.company, companyFromUrl, "Unknown company"),
    location: firstString(item.metadata?.location, ""),
    jobUrl,
    sourceUrl: jobUrl,
    description,
    companyWebsite: originOf(jobUrl),
    rawData: item,
  };
}

export const CompanyCareersAdapter: ActorSpec = {
  key: "careers",
  label: "Company careers",
  source: "Company careers",
  actorId: process.env.APIFY_ACTOR_GENERIC || "apify~website-content-crawler",
  runMode: "async",
  enabled: false,
  cacheTtlMs: 6 * 60 * 60 * 1000,
  timeoutSecs: 240,
  prefersCompanyTargeting: true,
  buildInput: (p: SearchParams) => {
    const companies = (p.companies ?? []).slice(0, 5);
    const startUrls = companies.flatMap((c) =>
      inferCareerPageUrls(c).map((url) => ({ url })),
    );
    return {
      startUrls,
      maxCrawlPages: Math.max(20, companies.length * 8),
      maxCrawlDepth: 2,
      crawlerType: "playwright:firefox",
      saveMarkdown: true,
      saveHtml: false,
      proxyConfiguration: { useApifyProxy: true },
    };
  },
  adapter,
};
