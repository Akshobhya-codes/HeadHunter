from __future__ import annotations

from headhunter.apollo_client import ApolloClient
from headhunter.apify.actors import ACTORS
from headhunter.apify.client import HeadHunterApify
from headhunter.apify.normalize import normalize_contacts
from headhunter.config import settings
from headhunter.db import Database


def _dedup_contacts(contacts: list[dict]) -> list[dict]:
    """Deduplicate contact dicts by (lowercase name, lowercase company)."""
    seen = set()
    unique = []
    for c in contacts:
        key = (
            (c.get("name") or "").lower().strip(),
            (c.get("company") or "").lower().strip(),
        )
        if key not in seen:
            seen.add(key)
            unique.append(c)
    return unique


async def find_recruiters(
    company: str,
    title_filter: str = "recruiter",
    db: Database = None,
    apify: HeadHunterApify = None,
) -> list[dict]:
    """Search for recruiters at a given company using Apollo (if key set) and Apify LinkedIn."""
    all_raw_contacts = []
    sources_used = []

    # Try Apollo first if API key is configured
    apollo = ApolloClient(settings.apollo_api_key)
    apollo_results = await apollo.search_recruiters(
        company=company,
        title_filter=title_filter,
        limit=10,
    )
    if apollo_results:
        all_raw_contacts.extend(apollo_results)
        sources_used.append("apollo")

    # Also try Apify LinkedIn People actor
    spec = ACTORS["linkedin_people"]
    params = {
        "company": company,
        "title_filter": title_filter,
        "max_results": 10,
    }

    try:
        actor_input = spec.build_input(params)
        raw_results = await apify.run_actor(spec.actor_id, actor_input)
        parsed = spec.parse_output(raw_results)
        all_raw_contacts.extend(parsed)
        sources_used.append("linkedin_people")
    except Exception as e:
        import sys
        print(f"[HeadHunter] LinkedIn People actor failed: {e}", file=sys.stderr)

    if not all_raw_contacts:
        notes = []
        if not settings.apollo_api_key:
            notes.append("Set APOLLO_API_KEY in .env for Apollo results")
        return [{"error": "No recruiters found", "notes": notes}]

    # Deduplicate raw contacts by name+company before normalizing
    deduped = _dedup_contacts(all_raw_contacts)

    # Determine source label
    source_label = "+".join(sources_used) if sources_used else "unknown"

    contacts = normalize_contacts(source_label, deduped)

    for contact in contacts:
        await db.upsert_contact(contact)

    result = [
        {
            "id": c.id,
            "name": c.name,
            "title": c.title,
            "company": c.company,
            "linkedin_url": c.linkedin_url,
            "email": c.email,
        }
        for c in contacts
    ]

    # Add a note if Apollo key is missing
    if not settings.apollo_api_key:
        result.append({"_note": "Set APOLLO_API_KEY in .env for Apollo results"})

    return result
