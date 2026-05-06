from __future__ import annotations

from datetime import datetime

from headhunter.apify.actors import ACTORS
from headhunter.apify.client import HeadHunterApify
from headhunter.apify.normalize import deduplicate_jobs, normalize_jobs
from headhunter.db import Database
from headhunter.models import SavedSearch


def _search_summary(search: SavedSearch) -> dict:
    return {
        "id": search.id,
        "name": search.name,
        "query": search.query,
        "location": search.location,
        "source": search.source,
        "seniority": search.seniority,
        "remote_type": search.remote_type,
        "days_posted": search.days_posted,
        "max_results": search.max_results,
        "last_run_at": search.last_run_at.isoformat() if search.last_run_at else None,
        "created_at": search.created_at.isoformat() if search.created_at else None,
    }


async def save_search(
    name: str,
    query: str,
    location: str = "",
    source: str = "all",
    seniority: str = "",
    remote_type: str = "",
    days_posted: int = 30,
    max_results: int = 25,
    db: Database = None,
) -> dict:
    """Save a search configuration for later re-running."""
    search = SavedSearch(
        name=name,
        query=query,
        location=location,
        source=source,
        seniority=seniority,
        remote_type=remote_type,
        days_posted=days_posted,
        max_results=max_results,
    )
    saved = await db.upsert_saved_search(search)
    result = _search_summary(saved)
    result["message"] = f"Search '{name}' saved successfully."
    return result


async def list_saved_searches(db: Database = None) -> list[dict]:
    """Return all saved searches."""
    searches = await db.list_saved_searches()
    return [_search_summary(s) for s in searches]


async def run_saved_search(
    search_id: str,
    db: Database = None,
    apify: HeadHunterApify = None,
) -> dict:
    """Re-run a saved search and return only NEW jobs since the last run.

    Compares against jobs already in the DB to identify truly new results.
    """
    search = await db.get_saved_search(search_id)
    if not search:
        return {"error": f"Saved search '{search_id}' not found."}

    # Collect existing job source_ids before running
    existing_jobs = await db.list_jobs(limit=500)
    existing_source_ids = {(j.source, j.source_id) for j in existing_jobs}

    params = {
        "query": search.query,
        "location": search.location,
        "max_results": search.max_results,
        "days_posted": search.days_posted,
    }

    # Determine which actors to run
    if search.source == "all":
        actor_keys = ["linkedin_jobs", "indeed", "glassdoor"]
    elif search.source in ACTORS:
        actor_keys = [search.source]
    else:
        actor_keys = ["linkedin_jobs", "indeed", "glassdoor"]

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
            print(f"[HeadHunter] Actor {key} failed during saved search: {e}", file=sys.stderr)
            continue

    # Filter by seniority/remote if specified
    if search.seniority:
        all_jobs = [
            j for j in all_jobs
            if not j.seniority or search.seniority.lower() in (j.seniority or "").lower()
        ]
    if search.remote_type:
        all_jobs = [
            j for j in all_jobs
            if not j.remote_type or search.remote_type.lower() in (j.remote_type or "").lower()
        ]

    # Dedup against existing DB jobs
    unique_jobs = deduplicate_jobs(all_jobs, existing_jobs)

    # Identify truly new jobs (not in DB before this run)
    new_jobs = [
        j for j in unique_jobs
        if (j.source, j.source_id) not in existing_source_ids
    ]

    # Upsert all unique jobs
    for job in unique_jobs:
        await db.upsert_job(job)

    # Update last_run_at
    now = datetime.utcnow()
    await db.update_saved_search_run_time(search_id, now)

    return {
        "search_id": search.id,
        "search_name": search.name,
        "total_results": len(all_jobs),
        "new_jobs_count": len(new_jobs),
        "new_jobs": [
            {
                "id": j.id,
                "title": j.title,
                "company": j.company,
                "location": j.location,
                "source": j.source,
                "seniority": j.seniority,
                "employment_type": j.employment_type,
                "apply_url": j.apply_url,
                "posted_at": j.posted_at.isoformat() if j.posted_at else None,
            }
            for j in new_jobs
        ],
        "last_run_at": now.isoformat(),
    }


async def delete_saved_search(
    search_id: str,
    db: Database = None,
) -> dict:
    """Delete a saved search by ID."""
    search = await db.get_saved_search(search_id)
    if not search:
        return {"error": f"Saved search '{search_id}' not found."}

    await db.delete_saved_search(search_id)
    return {
        "message": f"Saved search '{search.name}' (ID: {search_id}) deleted.",
        "deleted_id": search_id,
    }
