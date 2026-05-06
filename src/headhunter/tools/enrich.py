from __future__ import annotations

from headhunter.apify.client import HeadHunterApify
from headhunter.db import Database
from headhunter.tools.contacts import find_recruiters
from headhunter.tools.events import search_events
from headhunter.tools.search import get_job_details


async def enrich_job(
    job_id: str,
    db: Database = None,
    apify: HeadHunterApify = None,
) -> dict:
    """Enrich a job with recruiter contacts, related events, and recommended actions."""
    # Get full job details
    job_data = await get_job_details(job_id, db)
    if "error" in job_data:
        return job_data

    company = job_data.get("company", "")
    title = job_data.get("title", "")

    # Find recruiters at the company
    recruiters = []
    try:
        recruiters = await find_recruiters(company=company, db=db, apify=apify)
        # Filter out error entries
        recruiters = [r for r in recruiters if "error" not in r]
    except Exception:
        pass

    # Search for related events
    related_events = []
    try:
        query = f"{company} {title.split()[0] if title else ''}"
        related_events = await search_events(
            query=query, db=db, apify=apify
        )
        related_events = [e for e in related_events if "error" not in e]
    except Exception:
        pass

    # Build recommended actions
    actions = []
    if recruiters:
        actions.append(
            f"Reach out to {recruiters[0].get('name', 'a recruiter')} at {company} on LinkedIn"
        )
    actions.append(f"Tailor your resume for the {title} role at {company}")
    if job_data.get("apply_url"):
        actions.append(f"Apply directly at: {job_data['apply_url']}")
    if related_events:
        actions.append(
            f"Check out related event: {related_events[0].get('name', 'event')}"
        )
    actions.append(f"Research {company} culture and recent news before applying")

    return {
        "job": job_data,
        "recruiters": recruiters,
        "related_events": related_events,
        "recommended_actions": actions,
    }
