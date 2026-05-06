import OpenAI from "openai";
import type {
  ChatAttachment,
  Job,
  RecruiterContact,
  StoredJob,
  UserProfile,
} from "../types";
import { ApifyClient, runSearchAcrossActors } from "../apify";
import { rankJobs, generateOutreach } from "../ai";
import { jobStore, profileStore } from "../storage";
import { findRecruiters, enrichWithGuessedEmails } from "../recruiters";

export type ToolDef = OpenAI.Chat.Completions.ChatCompletionTool;

export const TOOL_DEFS: ToolDef[] = [
  {
    type: "function",
    function: {
      name: "search_jobs",
      description:
        "Search live job sources for opportunities that match the candidate. Uses the candidate's profile by default; arguments override or focus the search. Returns ranked jobs.",
      parameters: {
        type: "object",
        additionalProperties: false,
        properties: {
          roles: { type: "array", items: { type: "string" }, description: "Specific role titles to search for." },
          locations: { type: "array", items: { type: "string" }, description: "Locations to target." },
          remote: { type: "string", enum: ["remote", "hybrid", "onsite", "any"] },
          companies: { type: "array", items: { type: "string" }, description: "Specific companies to target." },
          keywords: { type: "array", items: { type: "string" } },
          limit: { type: "integer", minimum: 5, maximum: 50 },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "find_recruiters",
      description:
        "Find recruiter, talent, or hiring-manager contacts at a company. Returns names, titles, LinkedIn URLs, and best-guess email addresses where a domain is known. Useful when the candidate wants to reach out directly.",
      parameters: {
        type: "object",
        additionalProperties: false,
        required: ["company"],
        properties: {
          company: { type: "string" },
          role: { type: "string", description: "Optional role context to bias hiring-manager discovery." },
          jobId: { type: "string", description: "If provided, contacts are attached to that job for later use." },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "generate_outreach",
      description:
        "Generate four outreach drafts (cold email, LinkedIn DM, recruiter note, follow-up) for a specific previously surfaced job.",
      parameters: {
        type: "object",
        additionalProperties: false,
        required: ["jobId"],
        properties: {
          jobId: { type: "string" },
          companyResearch: { type: "string", description: "Optional notes about the company to weave in." },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "save_job",
      description: "Add a job to the candidate's shortlist (or unsave it).",
      parameters: {
        type: "object",
        additionalProperties: false,
        required: ["jobId"],
        properties: {
          jobId: { type: "string" },
          saved: { type: "boolean", description: "True to save, false to unsave. Defaults to true." },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "mark_applied",
      description: "Mark that the candidate has applied to (or rescinded application from) a job.",
      parameters: {
        type: "object",
        additionalProperties: false,
        required: ["jobId"],
        properties: {
          jobId: { type: "string" },
          applied: { type: "boolean" },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_shortlist",
      description: "Read the candidate's saved jobs and applied jobs back into context.",
      parameters: { type: "object", additionalProperties: false, properties: {} },
    },
  },
];

export interface ToolContext {
  userId: string;
  profile: UserProfile;
}

export interface ToolResult {
  text: string;
  attachment?: ChatAttachment;
}

export async function executeTool(
  name: string,
  args: any,
  ctx: ToolContext,
): Promise<ToolResult> {
  switch (name) {
    case "search_jobs":
      return runSearchJobs(ctx, args);
    case "find_recruiters":
      return runFindRecruiters(ctx, args);
    case "generate_outreach":
      return runGenerateOutreach(ctx, args);
    case "save_job":
      return runSaveJob(ctx, args);
    case "mark_applied":
      return runMarkApplied(ctx, args);
    case "get_shortlist":
      return runGetShortlist(ctx);
    default:
      return { text: `unknown tool ${name}` };
  }
}

async function runSearchJobs(ctx: ToolContext, args: any): Promise<ToolResult> {
  const profile = ctx.profile;
  const overrides: Partial<UserProfile> = {};
  if (Array.isArray(args?.roles) && args.roles.length) overrides.targetRoles = args.roles;
  if (Array.isArray(args?.locations) && args.locations.length) overrides.locations = args.locations;
  if (Array.isArray(args?.companies) && args.companies.length) overrides.targetCompanies = args.companies;
  if (typeof args?.remote === "string") overrides.remotePreference = args.remote as any;
  const merged: UserProfile = { ...profile, ...overrides };

  const token = process.env.APIFY_TOKEN;
  if (!token) {
    return {
      text: "Apify is not configured on the server (APIFY_TOKEN missing). Tell the candidate that live scraping needs to be enabled before search results can come back.",
    };
  }

  const client = new ApifyClient(token);
  const limit = typeof args?.limit === "number" ? args.limit : 25;
  const { jobs: liveJobs, results } = await runSearchAcrossActors(client, merged, {
    maxQueriesPerActor: 2,
    baseParams: { roles: merged.targetRoles, locations: merged.locations, limit } as any,
  });

  if (liveJobs.length === 0) {
    const errs = results
      .map((r) => (r.error ? `${r.source}: ${r.error}` : null))
      .filter(Boolean)
      .slice(0, 3)
      .join("; ");
    return {
      text: `Live search returned 0 jobs. Errors: ${errs || "none reported"}.`,
    };
  }

  const rankings = await rankJobs(merged, liveJobs, { resume: profile.resume });
  const ranked: StoredJob[] = liveJobs.map((j: Job, i: number) => ({ ...j, ranking: rankings[i] }));
  ranked.sort((a, b) => (b.ranking?.fitScore ?? 0) - (a.ranking?.fitScore ?? 0));

  await jobStore.upsert(ctx.userId, ranked);

  const top = ranked.slice(0, 8);
  const summary = top.map((j, i) => {
    const r = j.ranking;
    return `${i + 1}. [${j.id}] ${j.title} @ ${j.company} — ${r?.fitScore ?? "?"}/100 ${r?.fitCategory ?? ""}. Top reason: ${r?.matchReasons?.[0] || "—"}.`;
  }).join("\n");

  return {
    text: `Found ${ranked.length} ranked jobs across ${Object.keys(results.reduce((acc: any, r) => ((acc[r.source] = true), acc), {} as any)).length} sources.\n\nTop ${top.length}:\n${summary}\n\nThe job cards have been attached for the user to interact with.`,
    attachment: { kind: "jobs", payload: { jobs: top } },
  };
}

async function runFindRecruiters(ctx: ToolContext, args: any): Promise<ToolResult> {
  const company: string = String(args?.company || "").trim();
  if (!company) return { text: "company is required" };
  const role: string | undefined = args?.role ? String(args.role) : undefined;

  const contacts = await findRecruiters(company, role, { limit: 8 });

  let job: StoredJob | null = null;
  let companyDomain: string | null = null;
  if (args?.jobId) {
    job = await jobStore.getOne(ctx.userId, String(args.jobId));
    companyDomain = job?.companyWebsite ?? null;
  }
  const enriched = enrichWithGuessedEmails(contacts, companyDomain);

  if (job) {
    await jobStore.update(ctx.userId, job.id, { recruiters: enriched });
  }

  if (enriched.length === 0) {
    return {
      text: `No public recruiter or hiring-manager contacts surfaced for ${company}. Either Serper isn't configured (SERPER_API_KEY) or the company doesn't surface public LinkedIn profiles for these titles.`,
      attachment: { kind: "recruiters", payload: { company, contacts: [] } },
    };
  }

  return {
    text: `Surfaced ${enriched.length} contacts at ${company}. Email addresses are pattern-guessed when a company domain is known — verify before sending.`,
    attachment: { kind: "recruiters", payload: { company, contacts: enriched } },
  };
}

async function runGenerateOutreach(ctx: ToolContext, args: any): Promise<ToolResult> {
  const jobId = String(args?.jobId || "");
  const job = await jobStore.getOne(ctx.userId, jobId);
  if (!job) return { text: `No job found for id ${jobId}.` };
  const profile = ctx.profile;
  const outreach = await generateOutreach(profile, job, job.ranking, {
    companyResearch: args?.companyResearch ? String(args.companyResearch) : undefined,
  });
  await jobStore.update(ctx.userId, job.id, { outreach });
  return {
    text: `Drafted four messages for ${job.title} @ ${job.company}: cold email, LinkedIn DM, recruiter note, follow-up.`,
    attachment: { kind: "outreach", payload: { jobId: job.id, outreach } },
  };
}

async function runSaveJob(ctx: ToolContext, args: any): Promise<ToolResult> {
  const jobId = String(args?.jobId || "");
  const saved = args?.saved !== false;
  const job = await jobStore.getOne(ctx.userId, jobId);
  if (!job) return { text: `No job found for id ${jobId}.` };
  await jobStore.update(ctx.userId, jobId, { saved });
  return { text: saved ? `Saved ${job.title} @ ${job.company} to shortlist.` : `Removed ${job.title} from shortlist.` };
}

async function runMarkApplied(ctx: ToolContext, args: any): Promise<ToolResult> {
  const jobId = String(args?.jobId || "");
  const applied = args?.applied !== false;
  const job = await jobStore.getOne(ctx.userId, jobId);
  if (!job) return { text: `No job found for id ${jobId}.` };
  await jobStore.update(ctx.userId, jobId, {
    applied,
    appliedAt: applied ? new Date().toISOString() : undefined,
  });
  return { text: applied ? `Marked ${job.title} @ ${job.company} as applied.` : `Removed applied flag for ${job.title}.` };
}

async function runGetShortlist(ctx: ToolContext): Promise<ToolResult> {
  const all = await jobStore.getAll(ctx.userId);
  const saved = all.filter((j) => j.saved);
  const applied = all.filter((j) => j.applied);
  if (saved.length === 0 && applied.length === 0) {
    return { text: "Candidate has no saved or applied jobs yet." };
  }
  const summary = [
    `Saved (${saved.length}):`,
    ...saved.slice(0, 10).map((j) => `- [${j.id}] ${j.title} @ ${j.company} (${j.ranking?.fitScore ?? "?"}/100)`),
    "",
    `Applied (${applied.length}):`,
    ...applied.slice(0, 10).map((j) => `- [${j.id}] ${j.title} @ ${j.company}${j.appliedAt ? ` on ${new Date(j.appliedAt).toLocaleDateString()}` : ""}`),
  ].join("\n");
  return {
    text: summary,
    attachment: { kind: "jobs", payload: { jobs: [...saved, ...applied].slice(0, 16) } },
  };
}

export async function loadToolContext(userId: string): Promise<ToolContext | null> {
  const profile = await profileStore.get(userId);
  if (!profile) return null;
  return { userId, profile };
}
