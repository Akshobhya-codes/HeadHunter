from __future__ import annotations

from headhunter.db import Database
from headhunter.models import Job


def _score_job(
    job: Job,
    skills: list[str],
    experience_years: int,
    preferred_titles: list[str],
) -> tuple[float, list[str], list[str]]:
    """Score a job against user profile. Returns (score, matching_skills, missing_skills)."""
    score = 0.0
    matching = []
    missing = []

    title_lower = (job.title or "").lower()
    desc_lower = (job.description or "").lower()
    reqs_lower = " ".join(job.requirements).lower()
    combined_text = f"{desc_lower} {reqs_lower}"

    for skill in skills:
        s = skill.lower()
        if s in title_lower:
            score += 3.0
            matching.append(skill)
        elif s in combined_text:
            score += 1.0
            matching.append(skill)
        else:
            missing.append(skill)

    # Preferred title bonus
    for pref in preferred_titles:
        if pref.lower() in title_lower:
            score += 5.0
            break

    # Seniority alignment with experience
    if job.seniority and experience_years > 0:
        seniority_map = {
            "entry": (0, 2),
            "junior": (0, 3),
            "mid": (2, 6),
            "senior": (5, 15),
            "lead": (7, 20),
            "staff": (8, 25),
            "principal": (10, 30),
            "executive": (15, 40),
        }
        sen = job.seniority.lower()
        for key, (lo, hi) in seniority_map.items():
            if key in sen:
                if lo <= experience_years <= hi:
                    score += 3.0
                elif experience_years < lo:
                    score -= 1.0
                break

    return score, matching, missing


async def match_jobs_to_resume(
    skills: list[str],
    experience_years: int = 0,
    preferred_titles: list[str] | None = None,
    job_ids: list[str] | None = None,
    db: Database = None,
) -> list[dict]:
    """Score and rank jobs against a user's skills/experience profile."""
    preferred_titles = preferred_titles or []
    job_ids = job_ids or []

    # Fetch jobs to score
    if job_ids:
        jobs = []
        for jid in job_ids:
            job = await db.get_job(jid)
            if job:
                jobs.append(job)
    else:
        jobs = await db.list_jobs(limit=100)

    if not jobs:
        return []

    scored = []
    for job in jobs:
        score, matching, missing = _score_job(
            job, skills, experience_years, preferred_titles
        )
        scored.append({
            "job": {
                "id": job.id,
                "title": job.title,
                "company": job.company,
                "location": job.location,
                "seniority": job.seniority,
                "employment_type": job.employment_type,
                "apply_url": job.apply_url,
            },
            "match_score": round(score, 2),
            "matching_skills": matching,
            "missing_skills": missing,
        })

    scored.sort(key=lambda x: x["match_score"], reverse=True)
    return scored
