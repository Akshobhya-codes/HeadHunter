from __future__ import annotations

from datetime import datetime

from headhunter.db import Database
from headhunter.models import Application, ApplicationStage, StageEntry


def _app_to_dict(app: Application, job_summary: dict | None = None) -> dict:
    d = {
        "id": app.id,
        "job_id": app.job_id,
        "current_stage": app.current_stage.value,
        "stages": [
            {
                "stage": s.stage.value,
                "notes": s.notes,
                "timestamp": s.timestamp.isoformat() if s.timestamp else None,
            }
            for s in app.stages
        ],
        "created_at": app.created_at.isoformat() if app.created_at else None,
        "updated_at": app.updated_at.isoformat() if app.updated_at else None,
    }
    if job_summary:
        d["job"] = job_summary
    return d


async def track_application(
    job_id: str,
    stage: str,
    notes: str = "",
    db: Database = None,
) -> dict:
    """Create or update an application's stage."""
    # Validate stage
    try:
        stage_enum = ApplicationStage(stage.lower())
    except ValueError:
        valid = [s.value for s in ApplicationStage]
        return {"error": f"Invalid stage '{stage}'. Valid stages: {valid}"}

    # Verify job exists
    job = await db.get_job(job_id)
    if not job:
        return {"error": f"Job {job_id} not found. Search for jobs first."}

    # Get or create application
    app = await db.get_application_by_job(job_id)
    now = datetime.utcnow()

    if app is None:
        # Create new application with DISCOVERED stage first if needed
        app = Application(
            job_id=job_id,
            current_stage=ApplicationStage.DISCOVERED,
            created_at=now,
            updated_at=now,
        )
        await db.upsert_application(app)
        discovered_entry = StageEntry(
            stage=ApplicationStage.DISCOVERED, timestamp=now, notes=""
        )
        await db.add_stage_entry(app.id, discovered_entry)

    # Add the new stage entry
    entry = StageEntry(stage=stage_enum, timestamp=now, notes=notes)
    await db.add_stage_entry(app.id, entry)

    # Update current stage
    app.current_stage = stage_enum
    app.updated_at = now
    await db.upsert_application(app)

    # Re-fetch to get full history
    app = await db.get_application_by_id(app.id)

    job_summary = {
        "id": job.id,
        "title": job.title,
        "company": job.company,
        "location": job.location,
    }
    return _app_to_dict(app, job_summary)


async def get_pipeline(
    stage_filter: str = "",
    limit: int = 50,
    db: Database = None,
) -> list[dict]:
    """Return all applications, optionally filtered by stage."""
    filt = stage_filter if stage_filter else None
    apps = await db.list_applications(stage_filter=filt, limit=limit)

    results = []
    for app in apps:
        job = await db.get_job(app.job_id)
        job_summary = None
        if job:
            job_summary = {
                "id": job.id,
                "title": job.title,
                "company": job.company,
                "location": job.location,
            }
        results.append(_app_to_dict(app, job_summary))
    return results


async def get_application(
    app_id: str = "",
    job_id: str = "",
    db: Database = None,
) -> dict:
    """Return a single application with full details."""
    app = None
    if app_id:
        app = await db.get_application_by_id(app_id)
    elif job_id:
        app = await db.get_application_by_job(job_id)

    if not app:
        return {"error": "Application not found"}

    job = await db.get_job(app.job_id)
    job_detail = None
    if job:
        job_detail = {
            "id": job.id,
            "title": job.title,
            "company": job.company,
            "location": job.location,
            "apply_url": job.apply_url,
            "description": job.description,
        }
    return _app_to_dict(app, job_detail)
