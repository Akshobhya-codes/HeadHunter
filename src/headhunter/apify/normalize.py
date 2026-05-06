from __future__ import annotations

import hashlib
from datetime import datetime

from rapidfuzz import fuzz

from headhunter.models import Contact, Job


def _deterministic_id(source: str, source_id: str) -> str:
    """Generate a deterministic UUID-like ID from source + source_id."""
    raw = f"{source}:{source_id}"
    return hashlib.sha256(raw.encode()).hexdigest()[:32]


def _parse_datetime(value) -> datetime | None:
    if value is None:
        return None
    if isinstance(value, datetime):
        return value
    if isinstance(value, str):
        for fmt in (
            "%Y-%m-%dT%H:%M:%S.%fZ",
            "%Y-%m-%dT%H:%M:%SZ",
            "%Y-%m-%dT%H:%M:%S",
            "%Y-%m-%d",
            "%b %d, %Y",
            "%d %b %Y",
        ):
            try:
                return datetime.strptime(value, fmt)
            except ValueError:
                continue
        # Try fromisoformat as fallback
        try:
            return datetime.fromisoformat(value.replace("Z", "+00:00"))
        except (ValueError, AttributeError):
            pass
    return None


def normalize_jobs(source: str, parsed_items: list[dict]) -> list[Job]:
    """Convert parsed actor output dicts into Job model instances."""
    jobs = []
    for item in parsed_items:
        src = item.get("source", source)
        src_id = item.get("source_id", "")
        if not src_id:
            continue

        job_id = _deterministic_id(src, src_id)

        requirements = item.get("requirements", [])
        if isinstance(requirements, str):
            requirements = [r.strip() for r in requirements.split(",") if r.strip()]

        jobs.append(
            Job(
                id=job_id,
                source=src,
                source_id=str(src_id),
                title=item.get("title", ""),
                company=item.get("company", ""),
                company_url=item.get("company_url"),
                location=item.get("location"),
                remote_type=item.get("remote_type"),
                description=item.get("description"),
                requirements=requirements,
                salary_min=item.get("salary_min"),
                salary_max=item.get("salary_max"),
                salary_currency=item.get("salary_currency"),
                seniority=item.get("seniority"),
                employment_type=item.get("employment_type"),
                apply_url=item.get("apply_url"),
                posted_at=_parse_datetime(item.get("posted_at")),
                scraped_at=datetime.utcnow(),
                raw_data=item.get("raw_data", {}),
            )
        )
    return jobs


def normalize_contacts(source: str, parsed_items: list[dict]) -> list[Contact]:
    """Convert parsed people results into Contact model instances."""
    contacts = []
    for item in parsed_items:
        name = item.get("name", "").strip()
        if not name:
            continue
        linkedin_url = item.get("linkedin_url", "")
        cid = _deterministic_id("contact", linkedin_url or name)
        contacts.append(
            Contact(
                id=cid,
                name=name,
                title=item.get("title"),
                company=item.get("company"),
                linkedin_url=linkedin_url or None,
                email=item.get("email"),
                source=source,
            )
        )
    return contacts


def deduplicate_jobs(jobs: list[Job], existing: list[Job]) -> list[Job]:
    """Return only jobs from `jobs` that are not duplicates of `existing`.

    Uses rapidfuzz on (title, company, location) with ~85 similarity threshold.
    Same (source, source_id) pairs are always considered duplicates.
    """
    if not existing:
        return jobs

    existing_keys = {(j.source, j.source_id) for j in existing}
    existing_signatures = []
    for j in existing:
        sig = f"{j.title.lower()} | {j.company.lower()} | {(j.location or '').lower()}"
        existing_signatures.append(sig)

    unique = []
    for job in jobs:
        # Exact source dedup
        if (job.source, job.source_id) in existing_keys:
            continue

        # Fuzzy cross-source dedup
        sig = f"{job.title.lower()} | {job.company.lower()} | {(job.location or '').lower()}"
        is_dup = False
        for existing_sig in existing_signatures:
            if fuzz.ratio(sig, existing_sig) >= 85:
                is_dup = True
                break
        if not is_dup:
            unique.append(job)
            existing_keys.add((job.source, job.source_id))
            existing_signatures.append(sig)

    return unique
