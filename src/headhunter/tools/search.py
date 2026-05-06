from __future__ import annotations

from headhunter.apify.actors import ACTORS
from headhunter.apify.client import HeadHunterApify
from headhunter.apify.normalize import deduplicate_jobs, normalize_jobs
from headhunter.db import Database


def _job_summary(job) -> dict:
    return {
        "id": job.id,
        "title": job.title,
        "company": job.company,
        "location": job.location,
        "seniority": job.seniority,
        "employment_type": job.employment_type,
        "apply_url": job.apply_url,
        "posted_at": job.posted_at.isoformat() if job.posted_at else None,
        "scraped_at": job.scraped_at.isoformat() if job.scraped_at else None,
    }


async def search_jobs(
    query: str,
    location: str = "",
    source: str = "all",
    seniority: str = "",
    remote_type: str = "",
    days_posted: int = 30,
    max_results: int = 25,
    db: Database = None,
    apify: HeadHunterApify = None,
) -> list[dict]:
    """Run Apify actors to search for jobs, normalize, dedup, store, and return summaries."""
    params = {
        "query": query,
        "location": location,
        "max_results": max_results,
        "days_posted": days_posted,
    }

    # Determine which actors to run
    # Job search sources (excludes utility actors like generic_crawler, linkedin_people, etc.)
    job_sources = ["linkedin_jobs", "indeed", "glassdoor", "google_jobs"]
    if source == "all":
        actor_keys = job_sources
    elif source in ACTORS:
        actor_keys = [source]
    else:
        actor_keys = job_sources

    all_jobs = []
    for key in actor_keys:
        spec = ACTORS[key]
        try:
            actor_input = spec.build_input(params)
            raw_results = await apify.run_actor(spec.actor_id, actor_input)
            parsed = spec.parse_output(raw_results)
            jobs = normalize_jobs(key, parsed)
            all_jobs.extend(jobs)
        except Exception as e:
            import sys
            print(f"[HeadHunter] Actor {key} failed: {e}", file=sys.stderr)
            continue

    # Filter by seniority/remote if specified
    if seniority:
        all_jobs = [
            j for j in all_jobs
            if not j.seniority or seniority.lower() in (j.seniority or "").lower()
        ]
    if remote_type:
        all_jobs = [
            j for j in all_jobs
            if not j.remote_type or remote_type.lower() in (j.remote_type or "").lower()
        ]

    # Dedup against existing DB jobs
    existing = await db.list_jobs(limit=200)
    unique_jobs = deduplicate_jobs(all_jobs, existing)

    # Upsert new jobs
    for job in unique_jobs:
        await db.upsert_job(job)

    return [_job_summary(j) for j in unique_jobs]


async def get_job_details(job_id: str, db: Database) -> dict:
    """Fetch full job details from DB."""
    job = await db.get_job(job_id)
    if not job:
        return {"error": f"Job {job_id} not found"}
    d = job.model_dump()
    d["posted_at"] = job.posted_at.isoformat() if job.posted_at else None
    d["scraped_at"] = job.scraped_at.isoformat() if job.scraped_at else None
    return d
