# HeadHunter

HeadHunter is a Python MCP (Model Context Protocol) server that gives AI agents live access to job market data. It scrapes LinkedIn and Indeed via Apify, tracks your application pipeline in a local SQLite database, matches jobs to your resume, finds recruiters, discovers career events, and provides composite enrichment for any opportunity.

## Apify Account Setup

1. Sign up for a free account at [apify.com](https://apify.com)
2. Go to **Settings > Integrations** in the Apify console
3. Copy your **Personal API Token**

## Installation

```bash
# Clone the repo and install in dev mode
cd HeadHunter
pip install -e ".[dev]"

# Configure your environment
cp .env.example .env
# Edit .env and add your Apify API token
```

## Running

```bash
python -m headhunter.server
```

### Claude Desktop Configuration

Add this to your Claude Desktop `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "headhunter": {
      "command": "python",
      "args": ["-m", "headhunter.server"],
      "cwd": "/path/to/HeadHunter",
      "env": {
        "APIFY_API_TOKEN": "your_apify_token_here"
      }
    }
  }
}
```

### MCP Inspector

```bash
npx @modelcontextprotocol/inspector python -m headhunter.server
```

## Available Tools

| Tool | Description |
|---|---|
| `search_jobs` | Search for jobs across LinkedIn and Indeed with filters for location, seniority, remote type, and recency |
| `get_job_details` | Get full details for a specific job by its ID |
| `track_application` | Track a job application through your pipeline (discovered, saved, applied, screen, interview, final, offer, rejected, withdrawn) |
| `get_pipeline` | View your full application pipeline, optionally filtered by stage |
| `get_application` | Get details of a single application by application ID or job ID |
| `match_jobs_to_resume` | Score and rank jobs against your skills, experience, and preferred titles |
| `find_recruiters` | Find recruiters and hiring contacts at a specific company via LinkedIn |
| `search_events` | Search for career fairs, recruiting events, and industry meetups |
| `enrich_job` | Get comprehensive enrichment: job details, recruiter contacts, related events, and recommended next steps |

## Demo Flow

```
User: Search for senior Python engineer jobs in San Francisco

Agent: [calls search_jobs(query="senior python engineer", location="San Francisco")]
       Found 15 jobs. Here are the top results...

User: Show me the details for the first one

Agent: [calls get_job_details(job_id="abc123")]
       Title: Senior Python Engineer at Stripe...

User: That looks great. Match it against my resume — I know Python, Django, AWS, PostgreSQL and have 7 years of experience

Agent: [calls match_jobs_to_resume(skills=["python", "django", "aws", "postgresql"], experience_years=7, job_ids=["abc123"])]
       Match score: 12.0 — Strong match! Matching: python, django, aws. Missing: kubernetes.

User: Track it as applied

Agent: [calls track_application(job_id="abc123", stage="applied", notes="Applied via company website")]
       Application tracked. Stage: applied.

User: Find recruiters at Stripe

Agent: [calls find_recruiters(company="Stripe")]
       Found 5 recruiters. Top contact: Jane Smith, Senior Technical Recruiter...

User: Give me the full enrichment

Agent: [calls enrich_job(job_id="abc123")]
       Enrichment complete:
       - Job: Senior Python Engineer at Stripe
       - 5 recruiters found
       - 2 related events
       - Recommended: Reach out to Jane Smith, tailor resume, apply directly...
```

## Running Tests

```bash
pytest
```
