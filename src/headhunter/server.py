from __future__ import annotations

from contextlib import asynccontextmanager
from typing import Any

from fastmcp import FastMCP

from headhunter.apify.client import HeadHunterApify
from headhunter.config import settings
from headhunter.db import Database

# Module-level singletons
db: Database | None = None
apify_client: HeadHunterApify | None = None


@asynccontextmanager
async def lifespan(server):
    global db, apify_client
    db = Database(settings.db_path)
    await db.initialize()
    apify_client = HeadHunterApify(settings.apify_api_token)
    yield {}
    await db.close()


mcp = FastMCP(
    name="HeadHunter",
    instructions=(
        "Live job market intelligence for AI agents. "
        "Search niche jobs across LinkedIn, Indeed, and Glassdoor, track your application pipeline, "
        "match jobs to your resume, parse resumes for skills extraction, find recruiters via Apollo and LinkedIn, "
        "discover career events, save searches with new-job alerts, "
        "and get composite enrichment on any opportunity."
    ),
    lifespan=lifespan,
)


# ── Tool registrations ───────────────────────────────────────────────


@mcp.tool
async def search_jobs(
    query: str,
    location: str = "",
    source: str = "all",
    seniority: str = "",
    remote_type: str = "",
    days_posted: int = 30,
    max_results: int = 25,
) -> list[dict]:
    """Search for jobs across LinkedIn, Indeed, Glassdoor, and Google Jobs. Returns job summaries with IDs for further lookup.

    Args:
        query: Job search keywords (e.g. "python engineer", "data scientist")
        location: Location filter (e.g. "San Francisco", "Remote")
        source: Job source - "all", "linkedin_jobs", "indeed", "glassdoor", or "google_jobs"
        seniority: Filter by seniority level (entry, mid, senior, lead, executive)
        remote_type: Filter by work type (remote, hybrid, onsite)
        days_posted: Only show jobs posted within this many days
        max_results: Maximum number of results per source
    """
    from headhunter.tools.search import search_jobs as _search

    return await _search(
        query=query,
        location=location,
        source=source,
        seniority=seniority,
        remote_type=remote_type,
        days_posted=days_posted,
        max_results=max_results,
        db=db,
        apify=apify_client,
    )


@mcp.tool
async def get_job_details(job_id: str) -> dict:
    """Get full details for a specific job by its ID.

    Args:
        job_id: The job ID returned from search_jobs
    """
    from headhunter.tools.search import get_job_details as _details

    return await _details(job_id=job_id, db=db)


@mcp.tool
async def track_application(
    job_id: str,
    stage: str,
    notes: str = "",
) -> dict:
    """Track a job application through your pipeline. Creates or updates an application.

    Args:
        job_id: The job ID to track
        stage: Pipeline stage (discovered, saved, applied, screen, interview, final, offer, rejected, withdrawn)
        notes: Optional notes about this stage transition
    """
    from headhunter.tools.tracker import track_application as _track

    return await _track(job_id=job_id, stage=stage, notes=notes, db=db)


@mcp.tool
async def get_pipeline(
    stage_filter: str = "",
    limit: int = 50,
) -> list[dict]:
    """View your application pipeline. Optionally filter by stage.

    Args:
        stage_filter: Optional stage to filter by (e.g. "applied", "interview")
        limit: Maximum number of applications to return
    """
    from headhunter.tools.tracker import get_pipeline as _pipeline

    return await _pipeline(stage_filter=stage_filter, limit=limit, db=db)


@mcp.tool
async def get_application(
    app_id: str = "",
    job_id: str = "",
) -> dict:
    """Get details of a single application by application ID or job ID.

    Args:
        app_id: The application ID
        job_id: Or the job ID associated with the application
    """
    from headhunter.tools.tracker import get_application as _get_app

    return await _get_app(app_id=app_id, job_id=job_id, db=db)


@mcp.tool
async def match_jobs_to_resume(
    skills: list[str],
    experience_years: int = 0,
    preferred_titles: list[str] | None = None,
    job_ids: list[str] | None = None,
) -> list[dict]:
    """Score and rank jobs against your skills and experience profile.

    Args:
        skills: List of your skills (e.g. ["python", "react", "aws"])
        experience_years: Years of professional experience
        preferred_titles: Preferred job titles (e.g. ["Senior Engineer", "Staff Engineer"])
        job_ids: Optional specific job IDs to score. If empty, scores all recent jobs.
    """
    from headhunter.tools.resume import match_jobs_to_resume as _match

    return await _match(
        skills=skills,
        experience_years=experience_years,
        preferred_titles=preferred_titles,
        job_ids=job_ids,
        db=db,
    )


@mcp.tool
async def find_recruiters(
    company: str,
    title_filter: str = "recruiter",
) -> list[dict]:
    """Find recruiters and hiring contacts at a specific company via Apollo.io and LinkedIn.

    Tries Apollo first (if APOLLO_API_KEY is set), then also searches LinkedIn People.
    Results are merged and deduplicated.

    Args:
        company: Company name to search for recruiters at
        title_filter: Role filter keyword (default: "recruiter")
    """
    from headhunter.tools.contacts import find_recruiters as _find

    return await _find(
        company=company,
        title_filter=title_filter,
        db=db,
        apify=apify_client,
    )


@mcp.tool
async def search_events(
    query: str,
    location: str = "",
    event_type: str = "",
) -> list[dict]:
    """Search for career fairs, recruiting events, and industry meetups.

    Args:
        query: Search keywords (e.g. "tech career fair", "AI meetup")
        location: Location filter (e.g. "New York", "virtual")
        event_type: Event type filter (career_fair, webinar, meetup, info_session)
    """
    from headhunter.tools.events import search_events as _events

    return await _events(
        query=query,
        location=location,
        event_type=event_type,
        db=db,
        apify=apify_client,
    )


@mcp.tool
async def enrich_job(job_id: str) -> dict:
    """Get comprehensive enrichment for a job: full details, recruiter contacts, related events, and recommended next steps.

    Args:
        job_id: The job ID to enrich
    """
    from headhunter.tools.enrich import enrich_job as _enrich

    return await _enrich(job_id=job_id, db=db, apify=apify_client)


@mcp.tool
async def parse_resume(resume_text: str) -> dict:
    """Parse resume text and extract structured information including skills, experience, titles, and education.

    Use this to extract a structured profile from a resume, then pass the results to match_jobs_to_resume
    for job matching. Accepts plain text (paste resume content or have the AI extract it).

    Args:
        resume_text: Plain text content of a resume
    """
    from headhunter.tools.resume_parser import parse_resume as _parse

    return await _parse(resume_text=resume_text)


@mcp.tool
async def save_search(
    name: str,
    query: str,
    location: str = "",
    source: str = "all",
    seniority: str = "",
    remote_type: str = "",
    days_posted: int = 30,
    max_results: int = 25,
) -> dict:
    """Save a job search configuration for later re-running with new-job alerts.

    Args:
        name: User-given name for this search (e.g. "AI sales NYC")
        query: Job search keywords
        location: Location filter
        source: Job source - "all", "linkedin_jobs", "indeed", or "glassdoor"
        seniority: Seniority level filter
        remote_type: Work type filter (remote, hybrid, onsite)
        days_posted: Only show jobs posted within this many days
        max_results: Maximum results per source
    """
    from headhunter.tools.saved_searches import save_search as _save

    return await _save(
        name=name,
        query=query,
        location=location,
        source=source,
        seniority=seniority,
        remote_type=remote_type,
        days_posted=days_posted,
        max_results=max_results,
        db=db,
    )


@mcp.tool
async def list_saved_searches() -> list[dict]:
    """List all saved searches with their configurations and last run times."""
    from headhunter.tools.saved_searches import list_saved_searches as _list

    return await _list(db=db)


@mcp.tool
async def run_saved_search(search_id: str) -> dict:
    """Re-run a saved search and return only NEW jobs since the last run.

    Compares results against previously cached jobs to surface only new listings.

    Args:
        search_id: The ID of the saved search to run
    """
    from headhunter.tools.saved_searches import run_saved_search as _run

    return await _run(search_id=search_id, db=db, apify=apify_client)


@mcp.tool
async def delete_saved_search(search_id: str) -> dict:
    """Delete a saved search by ID.

    Args:
        search_id: The ID of the saved search to delete
    """
    from headhunter.tools.saved_searches import delete_saved_search as _delete

    return await _delete(search_id=search_id, db=db)


# ── Pipeline Stats ───────────────────────────────────────────────────


@mcp.tool
async def pipeline_stats() -> dict:
    """Get a dashboard of your job search stats: counts per stage, success/rejection rates, avg time between stages, and totals."""
    return await db.get_pipeline_stats()


# ── Company Watchlist ────────────────────────────────────────────────


@mcp.tool
async def watch_company(
    name: str,
    domain: str = "",
    careers_url: str = "",
    notes: str = "",
) -> dict:
    """Add a company to your watchlist. New jobs from watched companies will be highlighted.

    Args:
        name: Company name (e.g. "Anthropic", "Google")
        domain: Company domain (e.g. "anthropic.com")
        careers_url: Company careers page URL
        notes: Any notes about why you're watching this company
    """
    return await db.add_watched_company({
        "name": name, "domain": domain, "careers_url": careers_url, "notes": notes,
    })


@mcp.tool
async def list_watched_companies() -> list[dict]:
    """List all companies on your watchlist."""
    return await db.list_watched_companies()


@mcp.tool
async def unwatch_company(company_id: str) -> dict:
    """Remove a company from your watchlist.

    Args:
        company_id: The ID of the watched company to remove
    """
    await db.remove_watched_company(company_id)
    return {"status": "removed", "company_id": company_id}


@mcp.tool
async def check_watched_companies() -> list[dict]:
    """Check for jobs from your watched companies in the database. Returns matching jobs."""
    from headhunter.tools.search import _job_summary
    companies = await db.list_watched_companies()
    if not companies:
        return [{"message": "No companies on your watchlist. Use watch_company to add some."}]
    names = [c["name"] for c in companies]
    jobs = await db.get_jobs_for_companies(names)
    return [_job_summary(j) for j in jobs]


# ── Salary Insights ──────────────────────────────────────────────────


@mcp.tool
async def salary_insights(
    query: str = "",
    location: str = "",
) -> dict:
    """Get salary insights from all scraped jobs. Shows avg/min/max salary, broken down by company and location.

    Args:
        query: Filter by job title keywords (e.g. "engineer", "data scientist")
        location: Filter by location (e.g. "New York", "Remote")
    """
    return await db.get_salary_insights(query=query, location=location)


# ── Export Pipeline ──────────────────────────────────────────────────


@mcp.tool
async def export_pipeline(format: str = "json") -> str | list[dict]:
    """Export your full application pipeline with job details and stage history.

    Args:
        format: Export format - "json" for structured data, "csv" for spreadsheet-compatible text
    """
    return await db.export_pipeline(format=format)


# ── Career Page Crawler ──────────────────────────────────────────────


@mcp.tool
async def crawl_career_page(url: str, max_pages: int = 20) -> list[dict]:
    """Crawl a company career page to extract job listings. Use this for direct company career sites, ATS pages (Greenhouse, Lever, Ashby), etc.

    Args:
        url: The career page URL to crawl (e.g. "https://boards.greenhouse.io/anthropic")
        max_pages: Maximum pages to crawl (default 20)
    """
    from headhunter.apify.actors import ACTORS

    spec = ACTORS["generic_crawler"]
    try:
        actor_input = spec.build_input({"url": url, "max_pages": max_pages})
        raw_results = await apify_client.run_actor(spec.actor_id, actor_input, timeout_secs=120)
        return spec.parse_output(raw_results)
    except Exception as e:
        return [{"error": str(e), "hint": "The generic website crawler may require a paid Apify actor rental."}]


def main():
    mcp.run()


if __name__ == "__main__":
    main()
