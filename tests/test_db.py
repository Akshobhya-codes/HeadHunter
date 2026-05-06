from __future__ import annotations

from datetime import datetime

import pytest

from headhunter.db import Database
from headhunter.models import (
    Application,
    ApplicationStage,
    Contact,
    Event,
    Job,
    StageEntry,
)


# ── Job CRUD ──────────────────────────────────────────────────────────


@pytest.mark.asyncio
async def test_upsert_and_get_job(db: Database):
    job = Job(
        id="j1",
        source="linkedin",
        source_id="LI-123",
        title="Python Engineer",
        company="Acme Corp",
        location="Remote",
        description="Build cool stuff",
        requirements=["python", "sql"],
    )
    result = await db.upsert_job(job)
    assert result.id == "j1"

    fetched = await db.get_job("j1")
    assert fetched is not None
    assert fetched.title == "Python Engineer"
    assert fetched.company == "Acme Corp"
    assert fetched.requirements == ["python", "sql"]


@pytest.mark.asyncio
async def test_list_jobs(db: Database):
    for i in range(3):
        await db.upsert_job(
            Job(
                id=f"j{i}",
                source="indeed",
                source_id=f"IND-{i}",
                title=f"Job {i}",
                company="Corp",
            )
        )

    jobs = await db.list_jobs(limit=10)
    assert len(jobs) == 3


@pytest.mark.asyncio
async def test_upsert_job_dedup(db: Database):
    """Upserting same (source, source_id) should update, not duplicate."""
    job1 = Job(
        id="j1",
        source="linkedin",
        source_id="LI-123",
        title="Original Title",
        company="Acme",
    )
    await db.upsert_job(job1)

    job2 = Job(
        id="j2",
        source="linkedin",
        source_id="LI-123",
        title="Updated Title",
        company="Acme Updated",
    )
    await db.upsert_job(job2)

    jobs = await db.list_jobs(limit=10)
    assert len(jobs) == 1
    assert jobs[0].title == "Updated Title"
    assert jobs[0].company == "Acme Updated"


@pytest.mark.asyncio
async def test_get_job_not_found(db: Database):
    result = await db.get_job("nonexistent")
    assert result is None


# ── Application CRUD ──────────────────────────────────────────────────


@pytest.mark.asyncio
async def test_upsert_and_get_application(db: Database):
    # Need a job first
    await db.upsert_job(
        Job(id="j1", source="test", source_id="T1", title="Dev", company="Co")
    )

    app = Application(
        id="a1",
        job_id="j1",
        current_stage=ApplicationStage.DISCOVERED,
    )
    result = await db.upsert_application(app)
    assert result.id == "a1"

    fetched = await db.get_application_by_id("a1")
    assert fetched is not None
    assert fetched.current_stage == ApplicationStage.DISCOVERED


@pytest.mark.asyncio
async def test_get_application_by_job(db: Database):
    await db.upsert_job(
        Job(id="j1", source="test", source_id="T1", title="Dev", company="Co")
    )
    app = Application(
        id="a1", job_id="j1", current_stage=ApplicationStage.APPLIED
    )
    await db.upsert_application(app)

    fetched = await db.get_application_by_job("j1")
    assert fetched is not None
    assert fetched.id == "a1"


@pytest.mark.asyncio
async def test_list_applications_with_filter(db: Database):
    await db.upsert_job(
        Job(id="j1", source="test", source_id="T1", title="A", company="Co")
    )
    await db.upsert_job(
        Job(id="j2", source="test", source_id="T2", title="B", company="Co")
    )

    await db.upsert_application(
        Application(id="a1", job_id="j1", current_stage=ApplicationStage.APPLIED)
    )
    await db.upsert_application(
        Application(id="a2", job_id="j2", current_stage=ApplicationStage.INTERVIEW)
    )

    all_apps = await db.list_applications(limit=10)
    assert len(all_apps) == 2

    filtered = await db.list_applications(stage_filter="applied", limit=10)
    assert len(filtered) == 1
    assert filtered[0].current_stage == ApplicationStage.APPLIED


@pytest.mark.asyncio
async def test_application_upsert_updates_stage(db: Database):
    """Upserting application with same job_id should update stage."""
    await db.upsert_job(
        Job(id="j1", source="test", source_id="T1", title="Dev", company="Co")
    )

    app = Application(
        id="a1", job_id="j1", current_stage=ApplicationStage.DISCOVERED
    )
    await db.upsert_application(app)

    app.current_stage = ApplicationStage.APPLIED
    await db.upsert_application(app)

    fetched = await db.get_application_by_id("a1")
    assert fetched.current_stage == ApplicationStage.APPLIED

    # Should still be only 1 application
    all_apps = await db.list_applications(limit=10)
    assert len(all_apps) == 1


# ── Stage History ─────────────────────────────────────────────────────


@pytest.mark.asyncio
async def test_stage_history(db: Database):
    await db.upsert_job(
        Job(id="j1", source="test", source_id="T1", title="Dev", company="Co")
    )
    app = Application(
        id="a1", job_id="j1", current_stage=ApplicationStage.DISCOVERED
    )
    await db.upsert_application(app)

    now = datetime.utcnow()
    await db.add_stage_entry(
        "a1", StageEntry(stage=ApplicationStage.DISCOVERED, timestamp=now, notes="Found it")
    )
    await db.add_stage_entry(
        "a1", StageEntry(stage=ApplicationStage.APPLIED, timestamp=now, notes="Sent resume")
    )

    history = await db.get_stage_history("a1")
    assert len(history) == 2
    assert history[0].stage == ApplicationStage.DISCOVERED
    assert history[0].notes == "Found it"
    assert history[1].stage == ApplicationStage.APPLIED
    assert history[1].notes == "Sent resume"


@pytest.mark.asyncio
async def test_stage_history_appends(db: Database):
    """Stage entries should append, never overwrite."""
    await db.upsert_job(
        Job(id="j1", source="test", source_id="T1", title="Dev", company="Co")
    )
    app = Application(
        id="a1", job_id="j1", current_stage=ApplicationStage.DISCOVERED
    )
    await db.upsert_application(app)

    stages = [
        ApplicationStage.DISCOVERED,
        ApplicationStage.SAVED,
        ApplicationStage.APPLIED,
        ApplicationStage.SCREEN,
    ]
    for s in stages:
        await db.add_stage_entry("a1", StageEntry(stage=s))

    history = await db.get_stage_history("a1")
    assert len(history) == 4
    assert [h.stage for h in history] == stages


# ── Events ────────────────────────────────────────────────────────────


@pytest.mark.asyncio
async def test_upsert_event(db: Database):
    event = Event(
        id="e1",
        name="Tech Career Fair",
        event_type="career_fair",
        url="https://example.com/event",
        location="NYC",
    )
    result = await db.upsert_event(event)
    assert result.id == "e1"


# ── Contacts ──────────────────────────────────────────────────────────


@pytest.mark.asyncio
async def test_upsert_contact(db: Database):
    contact = Contact(
        id="c1",
        name="Jane Recruiter",
        title="Senior Recruiter",
        company="BigCo",
        linkedin_url="https://linkedin.com/in/jane",
    )
    result = await db.upsert_contact(contact)
    assert result.id == "c1"
    assert result.name == "Jane Recruiter"
