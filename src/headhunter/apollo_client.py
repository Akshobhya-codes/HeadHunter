from __future__ import annotations

import sys

import httpx


class ApolloClient:
    """Async client for the Apollo.io people search API."""

    BASE = "https://api.apollo.io/api/v1"

    def __init__(self, api_key: str):
        self._api_key = api_key

    async def search_recruiters(
        self,
        company: str,
        title_filter: str = "recruiter",
        limit: int = 10,
    ) -> list[dict]:
        """Search Apollo for recruiters at a given company.

        Returns a normalized list of contact dicts compatible with normalize_contacts.
        If api_key is empty, returns [] with a warning printed to stderr.
        """
        if not self._api_key:
            print(
                "[HeadHunter] Apollo API key not set. "
                "Set APOLLO_API_KEY in .env for Apollo recruiter results.",
                file=sys.stderr,
            )
            return []

        # Build title keywords from the filter
        title_keywords = [title_filter]
        if title_filter.lower() == "recruiter":
            title_keywords = ["recruiter", "talent acquisition", "university recruiter"]

        payload = {
            "person_titles": title_keywords,
            "organization_names": [company],
            "per_page": limit,
        }

        headers = {
            "X-Api-Key": self._api_key,
            "Content-Type": "application/json",
        }

        try:
            async with httpx.AsyncClient(timeout=30.0) as client:
                resp = await client.post(
                    f"{self.BASE}/mixed_people/search",
                    json=payload,
                    headers=headers,
                )
                resp.raise_for_status()
                data = resp.json()
        except httpx.HTTPStatusError as e:
            print(
                f"[HeadHunter] Apollo API error: {e.response.status_code} {e.response.text}",
                file=sys.stderr,
            )
            return []
        except Exception as e:
            print(f"[HeadHunter] Apollo request failed: {e}", file=sys.stderr)
            return []

        people = data.get("people") or []
        results = []
        for person in people:
            first = person.get("first_name") or ""
            last = person.get("last_name") or ""
            name = f"{first} {last}".strip()
            if not name:
                continue
            results.append({
                "name": name,
                "title": person.get("title") or "",
                "company": person.get("organization_name") or company,
                "linkedin_url": person.get("linkedin_url") or "",
                "email": person.get("email"),
            })

        return results
