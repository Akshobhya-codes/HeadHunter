# Headhunter

Your AI headhunter for hidden-fit jobs. Built as a chat-first product: pick your context once, then talk to a tool-using agent that scans live job sources, ranks fit, finds recruiters, and drafts outreach.

## Stack

- **Next.js 14** (App Router, TypeScript, Tailwind)
- **Stack Auth** for sign-in / sign-up / sessions
- **OpenAI** (default `gpt-4o-mini`) — ranking, outreach, and the chat agent (function calling)
- **Apify** — pluggable Actor adapters for LinkedIn, Indeed, Glassdoor, Google Jobs, multi-source aggregators, and company careers crawlers, with TTL'd cache
- **Serper.dev** — recruiter / hiring-manager discovery via Google search
- File-backed JSON storage (`./data`) — no database needed for the MVP

## What it does

1. **Onboarding picker** — 5 steps, visual chips: archetype, target roles, industries, stages, locations, comp floor, target companies, skills, optional resume.
2. **Chat surface** — talk to your headhunter. The agent decides which tools to use based on what you ask.
3. **Tools the agent can call**:
   - `search_jobs` — runs Apify Actors in parallel, normalizes output, ranks with strict-JSON OpenAI ranker
   - `find_recruiters` — Serper-powered LinkedIn search for recruiters / hiring managers, with pattern-guessed emails when a domain is known
   - `generate_outreach` — drafts cold email + LinkedIn DM + recruiter note + follow-up (no fake referrals, no invented contacts)
   - `save_job`, `mark_applied`, `get_shortlist`
4. **Inline UI** — job cards, recruiter contact lists, and outreach previews render inline in the chat thread. Each job card has View / Save / Generate Outreach / Mark Applied.
5. **Saved page** — your shortlist + applied jobs.

## Setup

1. **Install**

   ```bash
   npm install
   ```

2. **Configure environment**

   Copy `.env.example` to `.env.local` and fill in:

   - **Stack Auth** — create a project at <https://app.stack-auth.com> and copy the three keys.
   - **OpenAI** — `LLM_API_KEY` from <https://platform.openai.com/api-keys>. `OPENAI_API_KEY` is also accepted.
   - **Apify** — `APIFY_TOKEN` from <https://console.apify.com/account/integrations>. Without it, `search_jobs` will return a server-error message in chat.
   - **Serper** — `SERPER_API_KEY` from <https://serper.dev>. Without it, `find_recruiters` returns empty contacts (the rest of the app keeps working).

3. **Run**

   ```bash
   npm run dev
   ```

   Open <http://localhost:3000>. Sign up via Stack Auth → land in onboarding → finish picker → arrive in `/chat`.

## Architecture

```
app/
  page.tsx                  Landing
  handler/[...stack]/       Stack Auth UI (sign-in, sign-up, account, etc.)
  signin, signup            Redirects to /handler/...
  onboarding/               5-step picker (server-rendered + client form)
  chat/                     Main app surface (sidebar + chat thread)
  saved/                    Shortlist / applied
  jobs/[id]/                Permalinked job detail
  api/
    chat/route.ts           POST = run agent turn; GET = list/load conversations
    search/route.ts         Direct Apify search (used by the agent's search_jobs tool internally)
    profile/route.ts        GET / PUT user profile
    jobs/[id]/route.ts      GET, PATCH (saved, applied)
    outreach/[id]/route.ts  POST = generate four messages
    recruiters/[jobId]/     POST = Serper-powered discovery
    actors/route.ts         List configured Actors / search Apify Store

lib/
  agent/
    runner.ts               OpenAI function-calling loop
    tools.ts                Tool definitions + executors (search_jobs, find_recruiters, ...)
  apify.ts                  ApifyClient (sync + async + retry/backoff) + cross-actor runner
  apify-cache.ts            TTL'd file cache keyed by actor + stable-stringified input
  adapters/                 Per-source adapters with defensive normalization
  ai.ts                     Strict-JSON ranking + outreach (OpenAI structured outputs)
  recruiters.ts             Serper-powered LinkedIn discovery + email pattern guesser
  queries.ts                Profile → search query generator (role × loc, role × industry, company × role, …)
  storage.ts                File-backed stores: profiles, jobs, conversations, searches
  session.ts                Wraps stackServerApp.getUser() into the {userId, email, name} shape

components/
  Sidebar, Chat, ChatInput (in Chat), JobCard, JobDrawer, OutreachModal, RecruitersInline,
  OnboardingFlow, ScoreRing, JobDetailClient, SavedList

middleware.ts               Protects /chat /saved /onboarding /jobs /settings; redirects auth pages when signed in
stack.ts                    StackServerApp config (cookie token store)
```

## The agent

The chat agent is a single-prompt loop using OpenAI's `tools` parameter. The system prompt always includes the user's profile snapshot. The agent decides when to call a tool; tools return short text summaries plus structured `attachments` (jobs, recruiters, outreach) that the UI renders inline.

Hard rules in the agent prompt:
- Never fabricate jobs, recruiters, salaries, or contacts
- If a tool returns nothing, say so honestly; if a key is missing, name the env var
- Use the profile as ground truth; never claim experience the candidate doesn't have

## Apify adapter system

Each Actor is wired through an `ActorSpec` ([lib/adapters/index.ts](lib/adapters/index.ts)) with `runMode: "sync" | "async"`, `buildInput(SearchParams)`, and `adapter(item) => Partial<Job>`. New scrapers can be added by writing a single normalize function. The runner runs adapters in parallel, dedupes by Job ID, retries 408/429/5xx with backoff, and caches per-actor inputs to disk for an hour.

## Recruiter discovery

`lib/recruiters.ts` queries Serper for `site:linkedin.com/in "{company}" recruiter|talent|"head of people"` and `site:linkedin.com/in "{company}" {role} manager|director`. Results are deduped, parsed for name + title, and (when a company domain is known) enriched with a guessed `firstname.lastname@domain` email tagged `confidence: guessed`. The UI surfaces confidence so users know what to verify before sending.

## What was removed

Everything demo-mode (mock job dataset, demo banner, "force demo" toggle) is gone. The product expects real keys. If a key is missing, the agent tells you in plain language what to add.
