from __future__ import annotations

import json
from datetime import datetime

import aiosqlite

from headhunter.models import (
    Application,
    ApplicationStage,
    Contact,
    Event,
    Job,
    SavedSearch,
    StageEntry,
)

_SCHEMA = """
CREATE TABLE IF NOT EXISTS jobs (
    id TEXT PRIMARY KEY,
    source TEXT NOT NULL,
    source_id TEXT NOT NULL,
    title TEXT NOT NULL,
    company TEXT NOT NULL,
    company_url TEXT,
    location TEXT,
    remote_type TEXT,
    description TEXT,
    requirements TEXT DEFAULT '[]',
    salary_min REAL,
    salary_max REAL,
    salary_currency TEXT,
    seniority TEXT,
    employment_type TEXT,
    apply_url TEXT,
    posted_at TEXT,
    scraped_at TEXT NOT NULL,
    raw_data TEXT DEFAULT '{}',
    UNIQUE(source, source_id)
);

CREATE TABLE IF NOT EXISTS applications (
    id TEXT PRIMARY KEY,
    job_id TEXT NOT NULL UNIQUE,
    current_stage TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS stage_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    application_id TEXT NOT NULL,
    stage TEXT NOT NULL,
    notes TEXT DEFAULT '',
    timestamp TEXT NOT NULL,
    FOREIGN KEY (application_id) REFERENCES applications(id)
);

CREATE TABLE IF NOT EXISTS events (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    event_type TEXT,
    url TEXT,
    date TEXT,
    location TEXT,
    description TEXT,
    source TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS contacts (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    title TEXT,
    company TEXT,
    linkedin_url TEXT,
    email TEXT,
    source TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS saved_searches (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    query TEXT NOT NULL,
    location TEXT DEFAULT '',
    source TEXT DEFAULT 'all',
    seniority TEXT DEFAULT '',
    remote_type TEXT DEFAULT '',
    days_posted INTEGER DEFAULT 30,
    max_results INTEGER DEFAULT 25,
    last_run_at TEXT,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS watched_companies (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    domain TEXT,
    careers_url TEXT,
    notes TEXT DEFAULT '',
    created_at TEXT NOT NULL
);
"""


def _dt_to_str(dt: datetime | None) -> str | None:
    if dt is None:
        return None
    return dt.isoformat()


def _str_to_dt(s: str | None) -> datetime | None:
    if s is None:
        return None
    return datetime.fromisoformat(s)


class Database:
    def __init__(self, db_path: str = "data/headhunter.db"):
        import os
        if db_path != ":memory:":
            # Resolve relative paths against the project root (parent of src/)
            if not os.path.isabs(db_path):
                project_root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
                db_path = os.path.join(project_root, db_path)
            os.makedirs(os.path.dirname(db_path), exist_ok=True)
        self._db_path = db_path
        self._conn: aiosqlite.Connection | None = None

    async def initialize(self):
        self._conn = await aiosqlite.connect(self._db_path)
        self._conn.row_factory = aiosqlite.Row
        await self._conn.executescript(_SCHEMA)
        await self._conn.commit()

    async def close(self):
        if self._conn:
            await self._conn.close()
            self._conn = None

    # ── Jobs ──────────────────────────────────────────────────────────

    async def upsert_job(self, job: Job) -> Job:
        await self._conn.execute(
            """INSERT INTO jobs (id, source, source_id, title, company, company_url,
                location, remote_type, description, requirements,
                salary_min, salary_max, salary_currency, seniority,
                employment_type, apply_url, posted_at, scraped_at, raw_data)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(source, source_id) DO UPDATE SET
                id=excluded.id, title=excluded.title, company=excluded.company,
                company_url=excluded.company_url, location=excluded.location,
                remote_type=excluded.remote_type, description=excluded.description,
                requirements=excluded.requirements, salary_min=excluded.salary_min,
                salary_max=excluded.salary_max, salary_currency=excluded.salary_currency,
                seniority=excluded.seniority, employment_type=excluded.employment_type,
                apply_url=excluded.apply_url, posted_at=excluded.posted_at,
                scraped_at=excluded.scraped_at, raw_data=excluded.raw_data
            """,
            (
                job.id, job.source, job.source_id, job.title, job.company,
                job.company_url, job.location, job.remote_type, job.description,
                json.dumps(job.requirements), job.salary_min, job.salary_max,
                job.salary_currency, job.seniority, job.employment_type,
                job.apply_url, _dt_to_str(job.posted_at), _dt_to_str(job.scraped_at),
                json.dumps(job.raw_data),
            ),
        )
        await self._conn.commit()
        return job

    def _row_to_job(self, row: aiosqlite.Row) -> Job:
        d = dict(row)
        d["requirements"] = json.loads(d.get("requirements") or "[]")
        d["raw_data"] = json.loads(d.get("raw_data") or "{}")
        d["posted_at"] = _str_to_dt(d.get("posted_at"))
        d["scraped_at"] = _str_to_dt(d.get("scraped_at"))
        return Job(**d)

    async def get_job(self, job_id: str) -> Job | None:
        cursor = await self._conn.execute("SELECT * FROM jobs WHERE id = ?", (job_id,))
        row = await cursor.fetchone()
        if row is None:
            return None
        return self._row_to_job(row)

    async def list_jobs(self, limit: int = 50) -> list[Job]:
        cursor = await self._conn.execute(
            "SELECT * FROM jobs ORDER BY scraped_at DESC LIMIT ?", (limit,)
        )
        rows = await cursor.fetchall()
        return [self._row_to_job(r) for r in rows]

    # ── Applications ──────────────────────────────────────────────────

    async def upsert_application(self, app: Application) -> Application:
        await self._conn.execute(
            """INSERT INTO applications (id, job_id, current_stage, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?)
            ON CONFLICT(job_id) DO UPDATE SET
                current_stage=excluded.current_stage,
                updated_at=excluded.updated_at
            """,
            (
                app.id, app.job_id, app.current_stage.value,
                _dt_to_str(app.created_at), _dt_to_str(app.updated_at),
            ),
        )
        await self._conn.commit()
        return app

    def _row_to_application(self, row: aiosqlite.Row) -> Application:
        d = dict(row)
        d["current_stage"] = ApplicationStage(d["current_stage"])
        d["created_at"] = _str_to_dt(d["created_at"])
        d["updated_at"] = _str_to_dt(d["updated_at"])
        d["stages"] = []
        return Application(**d)

    async def get_application_by_id(self, app_id: str) -> Application | None:
        cursor = await self._conn.execute(
            "SELECT * FROM applications WHERE id = ?", (app_id,)
        )
        row = await cursor.fetchone()
        if row is None:
            return None
        app = self._row_to_application(row)
        app.stages = await self.get_stage_history(app.id)
        return app

    async def get_application_by_job(self, job_id: str) -> Application | None:
        cursor = await self._conn.execute(
            "SELECT * FROM applications WHERE job_id = ?", (job_id,)
        )
        row = await cursor.fetchone()
        if row is None:
            return None
        app = self._row_to_application(row)
        app.stages = await self.get_stage_history(app.id)
        return app

    async def list_applications(
        self, stage_filter: str | None = None, limit: int = 50
    ) -> list[Application]:
        if stage_filter:
            cursor = await self._conn.execute(
                "SELECT * FROM applications WHERE current_stage = ? ORDER BY updated_at DESC LIMIT ?",
                (stage_filter, limit),
            )
        else:
            cursor = await self._conn.execute(
                "SELECT * FROM applications ORDER BY updated_at DESC LIMIT ?", (limit,)
            )
        rows = await cursor.fetchall()
        apps = []
        for r in rows:
            app = self._row_to_application(r)
            app.stages = await self.get_stage_history(app.id)
            apps.append(app)
        return apps

    # ── Stage History ─────────────────────────────────────────────────

    async def add_stage_entry(self, application_id: str, entry: StageEntry):
        await self._conn.execute(
            "INSERT INTO stage_history (application_id, stage, notes, timestamp) VALUES (?, ?, ?, ?)",
            (application_id, entry.stage.value, entry.notes, _dt_to_str(entry.timestamp)),
        )
        await self._conn.commit()

    async def get_stage_history(self, application_id: str) -> list[StageEntry]:
        cursor = await self._conn.execute(
            "SELECT stage, notes, timestamp FROM stage_history WHERE application_id = ? ORDER BY timestamp ASC",
            (application_id,),
        )
        rows = await cursor.fetchall()
        return [
            StageEntry(
                stage=ApplicationStage(r["stage"]),
                notes=r["notes"] or "",
                timestamp=_str_to_dt(r["timestamp"]),
            )
            for r in rows
        ]

    # ── Events ────────────────────────────────────────────────────────

    async def upsert_event(self, event: Event) -> Event:
        await self._conn.execute(
            """INSERT INTO events (id, name, event_type, url, date, location, description, source)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
                name=excluded.name, event_type=excluded.event_type,
                url=excluded.url, date=excluded.date, location=excluded.location,
                description=excluded.description, source=excluded.source
            """,
            (
                event.id, event.name, event.event_type, event.url,
                _dt_to_str(event.date), event.location, event.description, event.source,
            ),
        )
        await self._conn.commit()
        return event

    # ── Contacts ──────────────────────────────────────────────────────

    async def upsert_contact(self, contact: Contact) -> Contact:
        await self._conn.execute(
            """INSERT INTO contacts (id, name, title, company, linkedin_url, email, source)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
                name=excluded.name, title=excluded.title, company=excluded.company,
                linkedin_url=excluded.linkedin_url, email=excluded.email,
                source=excluded.source
            """,
            (
                contact.id, contact.name, contact.title, contact.company,
                contact.linkedin_url, contact.email, contact.source,
            ),
        )
        await self._conn.commit()
        return contact

    # ── Saved Searches ───────────────────────────────────────────────

    async def upsert_saved_search(self, search: SavedSearch) -> SavedSearch:
        await self._conn.execute(
            """INSERT INTO saved_searches (id, name, query, location, source, seniority,
                remote_type, days_posted, max_results, last_run_at, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
                name=excluded.name, query=excluded.query, location=excluded.location,
                source=excluded.source, seniority=excluded.seniority,
                remote_type=excluded.remote_type, days_posted=excluded.days_posted,
                max_results=excluded.max_results, last_run_at=excluded.last_run_at
            """,
            (
                search.id, search.name, search.query, search.location,
                search.source, search.seniority, search.remote_type,
                search.days_posted, search.max_results,
                _dt_to_str(search.last_run_at), _dt_to_str(search.created_at),
            ),
        )
        await self._conn.commit()
        return search

    def _row_to_saved_search(self, row: aiosqlite.Row) -> SavedSearch:
        d = dict(row)
        d["last_run_at"] = _str_to_dt(d.get("last_run_at"))
        d["created_at"] = _str_to_dt(d.get("created_at"))
        return SavedSearch(**d)

    async def get_saved_search(self, search_id: str) -> SavedSearch | None:
        cursor = await self._conn.execute(
            "SELECT * FROM saved_searches WHERE id = ?", (search_id,)
        )
        row = await cursor.fetchone()
        if row is None:
            return None
        return self._row_to_saved_search(row)

    async def list_saved_searches(self) -> list[SavedSearch]:
        cursor = await self._conn.execute(
            "SELECT * FROM saved_searches ORDER BY created_at DESC"
        )
        rows = await cursor.fetchall()
        return [self._row_to_saved_search(r) for r in rows]

    async def delete_saved_search(self, search_id: str):
        await self._conn.execute(
            "DELETE FROM saved_searches WHERE id = ?", (search_id,)
        )
        await self._conn.commit()

    async def update_saved_search_run_time(self, search_id: str, timestamp: datetime):
        await self._conn.execute(
            "UPDATE saved_searches SET last_run_at = ? WHERE id = ?",
            (_dt_to_str(timestamp), search_id),
        )
        await self._conn.commit()

    # ── Pipeline Stats ───────────────────────────────────────────────

    async def get_pipeline_stats(self) -> dict:
        """Get counts per stage, success/rejection rates, and timing stats."""
        # Counts per stage
        cursor = await self._conn.execute(
            "SELECT current_stage, COUNT(*) as cnt FROM applications GROUP BY current_stage"
        )
        rows = await cursor.fetchall()
        stage_counts = {r["current_stage"]: r["cnt"] for r in rows}

        # Total applications
        cursor = await self._conn.execute("SELECT COUNT(*) as total FROM applications")
        total = (await cursor.fetchone())["total"]

        # Total jobs discovered
        cursor = await self._conn.execute("SELECT COUNT(*) as total FROM jobs")
        total_jobs = (await cursor.fetchone())["total"]

        # Avg time between stages (from stage_history)
        cursor = await self._conn.execute("""
            SELECT sh1.application_id, sh1.stage as from_stage, sh2.stage as to_stage,
                   julianday(sh2.timestamp) - julianday(sh1.timestamp) as days_between
            FROM stage_history sh1
            JOIN stage_history sh2 ON sh1.application_id = sh2.application_id
              AND sh2.id = (SELECT MIN(id) FROM stage_history
                            WHERE application_id = sh1.application_id AND id > sh1.id)
        """)
        transitions = await cursor.fetchall()
        transition_times = {}
        for t in transitions:
            key = f"{t['from_stage']} -> {t['to_stage']}"
            transition_times.setdefault(key, []).append(t["days_between"])

        avg_transitions = {}
        for key, times in transition_times.items():
            avg_transitions[key] = round(sum(times) / len(times), 1)

        offers = stage_counts.get("offer", 0)
        rejections = stage_counts.get("rejected", 0)
        applied = stage_counts.get("applied", 0) + stage_counts.get("screen", 0) + \
                  stage_counts.get("interview", 0) + stage_counts.get("final", 0) + \
                  offers + rejections

        return {
            "total_jobs_discovered": total_jobs,
            "total_applications": total,
            "stage_counts": stage_counts,
            "success_rate": round(offers / applied * 100, 1) if applied else 0,
            "rejection_rate": round(rejections / applied * 100, 1) if applied else 0,
            "avg_days_between_stages": avg_transitions,
        }

    # ── Company Watchlist ────────────────────────────────────────────

    async def add_watched_company(self, company: dict) -> dict:
        from headhunter.models import _new_id
        company_id = company.get("id") or _new_id()
        now = _dt_to_str(datetime.utcnow())
        await self._conn.execute(
            """INSERT INTO watched_companies (id, name, domain, careers_url, notes, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
            ON CONFLICT(name) DO UPDATE SET
                domain=excluded.domain, careers_url=excluded.careers_url, notes=excluded.notes
            """,
            (company_id, company["name"], company.get("domain", ""),
             company.get("careers_url", ""), company.get("notes", ""), now),
        )
        await self._conn.commit()
        return {"id": company_id, "name": company["name"], "domain": company.get("domain", ""),
                "careers_url": company.get("careers_url", ""), "notes": company.get("notes", ""),
                "created_at": now}

    async def list_watched_companies(self) -> list[dict]:
        cursor = await self._conn.execute(
            "SELECT * FROM watched_companies ORDER BY created_at DESC"
        )
        rows = await cursor.fetchall()
        return [dict(r) for r in rows]

    async def remove_watched_company(self, company_id: str):
        await self._conn.execute(
            "DELETE FROM watched_companies WHERE id = ?", (company_id,)
        )
        await self._conn.commit()

    async def get_jobs_for_companies(self, company_names: list[str], limit: int = 50) -> list[Job]:
        """Get jobs matching any of the watched company names."""
        if not company_names:
            return []
        placeholders = ",".join(["?"] * len(company_names))
        # Case-insensitive match
        conditions = " OR ".join(["LOWER(company) LIKE LOWER(?)" for _ in company_names])
        params = [f"%{name}%" for name in company_names]
        cursor = await self._conn.execute(
            f"SELECT * FROM jobs WHERE {conditions} ORDER BY scraped_at DESC LIMIT ?",
            params + [limit],
        )
        rows = await cursor.fetchall()
        return [self._row_to_job(r) for r in rows]

    # ── Salary Insights ──────────────────────────────────────────────

    async def get_salary_insights(self, query: str = "", location: str = "") -> dict:
        """Aggregate salary data from cached jobs."""
        conditions = ["salary_min IS NOT NULL"]
        params = []
        if query:
            conditions.append("LOWER(title) LIKE LOWER(?)")
            params.append(f"%{query}%")
        if location:
            conditions.append("LOWER(location) LIKE LOWER(?)")
            params.append(f"%{location}%")
        where = " AND ".join(conditions)

        cursor = await self._conn.execute(f"""
            SELECT
                COUNT(*) as job_count,
                AVG(salary_min) as avg_min,
                AVG(salary_max) as avg_max,
                MIN(salary_min) as lowest,
                MAX(salary_max) as highest
            FROM jobs WHERE {where}
        """, params)
        row = await cursor.fetchone()
        overall = dict(row)

        # By company (top 10)
        cursor = await self._conn.execute(f"""
            SELECT company,
                COUNT(*) as job_count,
                ROUND(AVG(salary_min)) as avg_min,
                ROUND(AVG(salary_max)) as avg_max
            FROM jobs WHERE {where}
            GROUP BY company ORDER BY avg_max DESC LIMIT 10
        """, params)
        by_company = [dict(r) for r in await cursor.fetchall()]

        # By location (top 10)
        cursor = await self._conn.execute(f"""
            SELECT location,
                COUNT(*) as job_count,
                ROUND(AVG(salary_min)) as avg_min,
                ROUND(AVG(salary_max)) as avg_max
            FROM jobs WHERE {where} AND location IS NOT NULL AND location != ''
            GROUP BY location ORDER BY avg_max DESC LIMIT 10
        """, params)
        by_location = [dict(r) for r in await cursor.fetchall()]

        return {
            "jobs_with_salary_data": overall["job_count"],
            "avg_salary_min": round(overall["avg_min"]) if overall["avg_min"] else None,
            "avg_salary_max": round(overall["avg_max"]) if overall["avg_max"] else None,
            "lowest_salary": round(overall["lowest"]) if overall["lowest"] else None,
            "highest_salary": round(overall["highest"]) if overall["highest"] else None,
            "by_company": by_company,
            "by_location": by_location,
        }

    # ── Export ────────────────────────────────────────────────────────

    async def export_pipeline(self, format: str = "json") -> str | list[dict]:
        """Export full pipeline data."""
        apps = await self.list_applications(limit=1000)
        records = []
        for app in apps:
            job = await self.get_job(app.job_id)
            records.append({
                "application_id": app.id,
                "job_id": app.job_id,
                "job_title": job.title if job else "",
                "company": job.company if job else "",
                "location": job.location if job else "",
                "apply_url": job.apply_url if job else "",
                "salary_min": job.salary_min if job else None,
                "salary_max": job.salary_max if job else None,
                "current_stage": app.current_stage.value,
                "stages": [
                    {"stage": s.stage.value, "timestamp": _dt_to_str(s.timestamp), "notes": s.notes}
                    for s in app.stages
                ],
                "created_at": _dt_to_str(app.created_at),
                "updated_at": _dt_to_str(app.updated_at),
            })

        if format == "csv":
            import csv
            import io
            output = io.StringIO()
            if records:
                # Flatten for CSV (no nested stages)
                flat_fields = ["application_id", "job_id", "job_title", "company", "location",
                               "apply_url", "salary_min", "salary_max", "current_stage",
                               "created_at", "updated_at"]
                writer = csv.DictWriter(output, fieldnames=flat_fields, extrasaction="ignore")
                writer.writeheader()
                for r in records:
                    writer.writerow(r)
            return output.getvalue()

        return records
