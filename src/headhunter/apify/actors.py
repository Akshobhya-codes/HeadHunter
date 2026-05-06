from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Callable

from headhunter.config import settings


@dataclass
class ActorSpec:
    actor_id: str
    _build_input: Callable[[dict], dict]
    _parse_output: Callable[[list[dict]], list[dict]]

    def build_input(self, params: dict) -> dict:
        return self._build_input(params)

    def parse_output(self, raw: list[dict]) -> list[dict]:
        return self._parse_output(raw)


# ── LinkedIn Jobs ────────────────────────────────────────────────────

def _linkedin_jobs_input(params: dict) -> dict:
    inp = {
        "keywords": params.get("query", ""),
        "location": params.get("location", ""),
        "maxResults": params.get("max_results", 25),
    }
    days = params.get("days_posted", 30)
    if days and days <= 1:
        inp["datePosted"] = "today"
    elif days and days <= 3:
        inp["datePosted"] = "3days"
    elif days and days <= 7:
        inp["datePosted"] = "week"
    elif days and days <= 30:
        inp["datePosted"] = "month"
    else:
        inp["datePosted"] = "all"
    return inp


def _linkedin_jobs_parse(raw: list[dict]) -> list[dict]:
    results = []
    for item in raw:
        results.append({
            "source": "linkedin",
            "source_id": str(item.get("URL") or item.get("url") or item.get("id") or ""),
            "title": item.get("job_title") or item.get("title") or "",
            "company": item.get("company_name") or item.get("company") or "",
            "company_url": item.get("company_url") or item.get("companyUrl"),
            "location": item.get("location") or "",
            "description": item.get("description") or "",
            "apply_url": item.get("URL") or item.get("url") or "",
            "posted_at": item.get("date") or item.get("posted_via") or item.get("postedAt"),
            "salary_min": None,
            "salary_max": None,
            "salary_currency": None,
            "seniority": item.get("experienceLevel") or item.get("seniority"),
            "employment_type": item.get("employment_type") or item.get("employmentType"),
            "remote_type": item.get("workType") or item.get("remote"),
            "raw_data": item,
        })
    return results


# ── Indeed ────────────────────────────────────────────────────────────

def _indeed_input(params: dict) -> dict:
    return {
        "position": params.get("query", ""),
        "location": params.get("location", ""),
        "maxItems": params.get("max_results", 25),
        "country": "US",
    }


def _indeed_parse(raw: list[dict]) -> list[dict]:
    results = []
    for item in raw:
        emp = item.get("jobType") or item.get("employmentType")
        if isinstance(emp, list):
            emp = emp[0] if emp else None
        results.append({
            "source": "indeed",
            "source_id": str(item.get("id") or item.get("externalId") or item.get("jobUrl", "")),
            "title": item.get("positionName") or item.get("title") or "",
            "company": item.get("company") or "",
            "company_url": item.get("companyUrl"),
            "location": item.get("location") or "",
            "description": item.get("description") or "",
            "apply_url": item.get("jobUrl") or item.get("url") or "",
            "posted_at": item.get("date") or item.get("postedAt"),
            "salary_min": item.get("salaryMin"),
            "salary_max": item.get("salaryMax"),
            "salary_currency": item.get("salaryCurrency"),
            "seniority": item.get("seniorityLevel"),
            "employment_type": emp,
            "remote_type": item.get("workType"),
            "raw_data": item,
        })
    return results


# ── Glassdoor Jobs ────────────────────────────────────────────────────

def _parse_salary_range(salary_str: str | None) -> tuple[float | None, float | None]:
    """Parse salary strings like '$80K-$120K/yr' into (min, max) floats."""
    if not salary_str:
        return None, None
    s = salary_str.replace(",", "").strip()
    matches = re.findall(r'\$\s*([\d.]+)\s*[kK]?', s)
    if len(matches) >= 2:
        vals = []
        for m in matches[:2]:
            v = float(m)
            idx = s.find(m)
            after = s[idx + len(m):idx + len(m) + 1] if idx + len(m) < len(s) else ""
            if after.lower() == "k":
                v *= 1000
            elif v < 1000:
                v *= 1000
            vals.append(v)
        return vals[0], vals[1]
    elif len(matches) == 1:
        v = float(matches[0])
        idx = s.find(matches[0])
        after = s[idx + len(matches[0]):idx + len(matches[0]) + 1] if idx + len(matches[0]) < len(s) else ""
        if after.lower() == "k":
            v *= 1000
        elif v < 1000:
            v *= 1000
        return v, None
    return None, None


def _glassdoor_input(params: dict) -> dict:
    inp = {
        "keyword": params.get("query", ""),
        "location": params.get("location", ""),
        "maxItems": params.get("max_results", 25),
    }
    days = params.get("days_posted", 30)
    if days and days <= 1:
        inp["datePosted"] = "today"
    elif days and days <= 3:
        inp["datePosted"] = "3days"
    elif days and days <= 7:
        inp["datePosted"] = "week"
    elif days and days <= 30:
        inp["datePosted"] = "month"
    else:
        inp["datePosted"] = "all"
    return inp


def _glassdoor_parse(raw: list[dict]) -> list[dict]:
    results = []
    for item in raw:
        salary_str = item.get("salary") or ""
        salary_min, salary_max = _parse_salary_range(salary_str)
        results.append({
            "source": "glassdoor",
            "source_id": str(item.get("URL") or item.get("url") or item.get("id") or ""),
            "title": item.get("job_title") or item.get("title") or "",
            "company": item.get("company_name") or item.get("company") or "",
            "company_url": None,
            "location": item.get("location") or "",
            "description": item.get("description") or "",
            "apply_url": item.get("URL") or item.get("url") or "",
            "posted_at": item.get("date") or item.get("posted_via"),
            "salary_min": salary_min,
            "salary_max": salary_max,
            "salary_currency": "USD" if (salary_min or salary_max) else None,
            "seniority": None,
            "employment_type": None,
            "remote_type": None,
            "raw_data": item,
        })
    return results


# ── Google Jobs ───────────────────────────────────────────────────────

def _google_jobs_input(params: dict) -> dict:
    return {
        "keyword": params.get("query", ""),
        "location": params.get("location", ""),
        "maxItems": params.get("max_results", 25),
    }


def _google_jobs_parse(raw: list[dict]) -> list[dict]:
    results = []
    for item in raw:
        salary_str = item.get("salary") or ""
        salary_min, salary_max = _parse_salary_range(salary_str)
        emp = item.get("jobType") or item.get("type")
        if isinstance(emp, list):
            emp = emp[0] if emp else None
        results.append({
            "source": "google_jobs",
            "source_id": str(item.get("URL") or item.get("url") or item.get("id") or item.get("title", "")),
            "title": item.get("job_title") or item.get("title") or "",
            "company": item.get("company_name") or item.get("company") or "",
            "company_url": item.get("company_url"),
            "location": item.get("location") or "",
            "description": item.get("description") or "",
            "apply_url": item.get("URL") or item.get("url") or item.get("apply_link") or "",
            "posted_at": item.get("date") or item.get("posted_at"),
            "salary_min": salary_min,
            "salary_max": salary_max,
            "salary_currency": "USD" if (salary_min or salary_max) else None,
            "seniority": None,
            "employment_type": emp,
            "remote_type": None,
            "raw_data": item,
        })
    return results


# ── Generic Website Crawler (for career pages) ───────────────────────

def _generic_crawler_input(params: dict) -> dict:
    url = params.get("url", "")
    return {
        "startUrls": [{"url": url}],
        "maxCrawlPages": params.get("max_pages", 20),
        "crawlerType": "cheerio",
    }


def _generic_crawler_parse(raw: list[dict]) -> list[dict]:
    """Parse website crawler output — returns raw page data, not normalized jobs."""
    results = []
    for item in raw:
        results.append({
            "url": item.get("url") or "",
            "title": item.get("metadata", {}).get("title") or item.get("title") or "",
            "text": item.get("text") or item.get("markdown") or "",
            "source": "career_page",
        })
    return results


# ── LinkedIn People ───────────────────────────────────────────────────

def _linkedin_people_input(params: dict) -> dict:
    title_filter = params.get("title_filter", "recruiter")
    company = params.get("company", "")
    return {
        "keywords": f"{title_filter} {company}".strip(),
        "maxResults": params.get("max_results", 10),
    }


def _linkedin_people_parse(raw: list[dict]) -> list[dict]:
    results = []
    for item in raw:
        results.append({
            "name": item.get("name") or item.get("fullName") or "",
            "title": item.get("headline") or item.get("title") or "",
            "company": item.get("company") or item.get("companyName") or "",
            "linkedin_url": item.get("profileUrl") or item.get("url") or item.get("linkedinUrl") or "",
            "email": item.get("email"),
            "raw_data": item,
        })
    return results


# ── Google Search (for events) ────────────────────────────────────────

def _google_search_input(params: dict) -> dict:
    query = params.get("query", "")
    location = params.get("location", "")
    return {
        "queries": f"{query} {location} recruiting event site:eventbrite.com OR site:meetup.com".strip(),
        "maxPagesPerQuery": 1,
        "resultsPerPage": params.get("max_results", 10),
    }


def _google_search_parse(raw: list[dict]) -> list[dict]:
    results = []
    for item in raw:
        organic = item.get("organicResults", [])
        if isinstance(organic, list):
            for result in organic:
                results.append({
                    "name": result.get("title") or "",
                    "url": result.get("url") or result.get("link") or "",
                    "description": result.get("description") or result.get("snippet") or "",
                    "date": result.get("date"),
                    "source": "google_search",
                })
        else:
            results.append({
                "name": item.get("title") or "",
                "url": item.get("url") or item.get("link") or "",
                "description": item.get("description") or item.get("snippet") or "",
                "date": item.get("date"),
                "source": "google_search",
            })
    return results


# ── Actor registry (uses configurable IDs from settings) ─────────────

ACTORS: dict[str, ActorSpec] = {
    "linkedin_jobs": ActorSpec(
        actor_id=settings.apify_actor_linkedin,
        _build_input=_linkedin_jobs_input,
        _parse_output=_linkedin_jobs_parse,
    ),
    "indeed": ActorSpec(
        actor_id=settings.apify_actor_indeed,
        _build_input=_indeed_input,
        _parse_output=_indeed_parse,
    ),
    "glassdoor": ActorSpec(
        actor_id=settings.apify_actor_glassdoor,
        _build_input=_glassdoor_input,
        _parse_output=_glassdoor_parse,
    ),
    "google_jobs": ActorSpec(
        actor_id=settings.apify_actor_google,
        _build_input=_google_jobs_input,
        _parse_output=_google_jobs_parse,
    ),
    "generic_crawler": ActorSpec(
        actor_id=settings.apify_actor_generic,
        _build_input=_generic_crawler_input,
        _parse_output=_generic_crawler_parse,
    ),
    "linkedin_people": ActorSpec(
        actor_id="harvestapi/linkedin-profile-search",
        _build_input=_linkedin_people_input,
        _parse_output=_linkedin_people_parse,
    ),
    "google_search": ActorSpec(
        actor_id="apify/google-search-scraper",
        _build_input=_google_search_input,
        _parse_output=_google_search_parse,
    ),
}
