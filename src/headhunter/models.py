from __future__ import annotations

from datetime import datetime
from enum import Enum
from typing import Any

from pydantic import BaseModel, Field
import uuid


def _new_id() -> str:
    return str(uuid.uuid4())


class Job(BaseModel):
    id: str = Field(default_factory=_new_id)
    source: str
    source_id: str
    title: str
    company: str
    company_url: str | None = None
    location: str | None = None
    remote_type: str | None = None  # "remote", "hybrid", "onsite"
    description: str | None = None
    requirements: list[str] = []
    salary_min: float | None = None
    salary_max: float | None = None
    salary_currency: str | None = None
    seniority: str | None = None  # "entry", "mid", "senior", "lead", "executive"
    employment_type: str | None = None  # "full-time", "part-time", "contract", "internship"
    apply_url: str | None = None
    posted_at: datetime | None = None
    scraped_at: datetime = Field(default_factory=datetime.utcnow)
    raw_data: dict[str, Any] = {}


class ApplicationStage(str, Enum):
    DISCOVERED = "discovered"
    SAVED = "saved"
    APPLIED = "applied"
    SCREEN = "screen"
    INTERVIEW = "interview"
    FINAL = "final"
    OFFER = "offer"
    REJECTED = "rejected"
    WITHDRAWN = "withdrawn"


class StageEntry(BaseModel):
    stage: ApplicationStage
    timestamp: datetime = Field(default_factory=datetime.utcnow)
    notes: str = ""


class Application(BaseModel):
    id: str = Field(default_factory=_new_id)
    job_id: str
    current_stage: ApplicationStage
    stages: list[StageEntry] = []
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)


class Event(BaseModel):
    id: str = Field(default_factory=_new_id)
    name: str
    event_type: str | None = None  # "career_fair", "webinar", "meetup", "info_session"
    url: str | None = None
    date: datetime | None = None
    location: str | None = None
    description: str | None = None
    source: str = ""


class Contact(BaseModel):
    id: str = Field(default_factory=_new_id)
    name: str
    title: str | None = None
    company: str | None = None
    linkedin_url: str | None = None
    email: str | None = None  # Only if publicly listed
    source: str = ""


class SavedSearch(BaseModel):
    id: str = Field(default_factory=_new_id)
    name: str
    query: str
    location: str = ""
    source: str = "all"
    seniority: str = ""
    remote_type: str = ""
    days_posted: int = 30
    max_results: int = 25
    last_run_at: datetime | None = None
    created_at: datetime = Field(default_factory=datetime.utcnow)


class WatchedCompany(BaseModel):
    id: str = Field(default_factory=_new_id)
    name: str
    domain: str = ""
    careers_url: str = ""
    notes: str = ""
    created_at: datetime = Field(default_factory=datetime.utcnow)
