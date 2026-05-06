from __future__ import annotations

import hashlib
from datetime import datetime

from headhunter.apify.actors import ACTORS
from headhunter.apify.client import HeadHunterApify
from headhunter.db import Database
from headhunter.models import Event


async def search_events(
    query: str,
    location: str = "",
    event_type: str = "",
    db: Database = None,
    apify: HeadHunterApify = None,
) -> list[dict]:
    """Search for recruiting/career events using Google Search scraper."""
    spec = ACTORS["google_search"]
    params = {
        "query": query,
        "location": location,
        "max_results": 10,
    }

    try:
        actor_input = spec.build_input(params)
        raw_results = await apify.run_actor(spec.actor_id, actor_input)
        parsed = spec.parse_output(raw_results)
    except Exception as e:
        return [{"error": f"Failed to search events: {e}"}]

    events = []
    for item in parsed:
        name = item.get("name", "").strip()
        url = item.get("url", "")
        if not name:
            continue

        eid = hashlib.sha256(f"event:{url or name}".encode()).hexdigest()[:32]

        # Try to parse date
        raw_date = item.get("date")
        date_val = None
        if raw_date:
            if isinstance(raw_date, datetime):
                date_val = raw_date
            elif isinstance(raw_date, str):
                try:
                    date_val = datetime.fromisoformat(raw_date)
                except ValueError:
                    pass

        event = Event(
            id=eid,
            name=name,
            event_type=event_type or "career_event",
            url=url,
            date=date_val,
            location=location or None,
            description=item.get("description"),
            source="google_search",
        )
        await db.upsert_event(event)
        events.append(event)

    return [
        {
            "id": e.id,
            "name": e.name,
            "event_type": e.event_type,
            "url": e.url,
            "date": e.date.isoformat() if e.date else None,
            "location": e.location,
            "description": e.description,
        }
        for e in events
    ]
