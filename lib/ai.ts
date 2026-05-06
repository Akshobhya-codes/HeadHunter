import OpenAI from "openai";
import type { FitCategory, Job, JobRanking, OutreachDraft, UserProfile } from "./types";

const MODEL = process.env.LLM_MODEL || "gpt-4o-mini";

function getClient(): OpenAI | null {
  const key = process.env.LLM_API_KEY || process.env.OPENAI_API_KEY;
  if (!key) return null;
  return new OpenAI({ apiKey: key });
}

const RANKING_SCHEMA = {
  name: "ranked_jobs",
  strict: true,
  schema: {
    type: "object",
    additionalProperties: false,
    required: ["rankedJobs"],
    properties: {
      rankedJobs: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          required: [
            "jobId",
            "fitScore",
            "fitCategory",
            "matchReasons",
            "concerns",
            "missingSkills",
            "companySignal",
            "outreachAngle",
            "suggestedNextStep",
          ],
          properties: {
            jobId: { type: "string" },
            fitScore: { type: "integer", minimum: 0, maximum: 100 },
            fitCategory: {
              type: "string",
              enum: ["excellent", "strong", "possible", "weak"],
            },
            matchReasons: {
              type: "array",
              items: { type: "string" },
              description: "2-4 short, profile-specific reasons this role fits.",
            },
            concerns: {
              type: "array",
              items: { type: "string" },
              description: "0-3 honest flags. Prefer concrete over vague.",
            },
            missingSkills: {
              type: "array",
              items: { type: "string" },
              description: "Up to 4 skills the candidate lacks for this role.",
            },
            companySignal: {
              type: "string",
              description:
                "One short phrase about company stage / momentum, OR 'unknown' if not stated in inputs.",
            },
            outreachAngle: {
              type: "string",
              description: "One specific opening hook a recruiter could use.",
            },
            suggestedNextStep: {
              type: "string",
              description: "One tactical sentence telling the user what to do.",
            },
          },
        },
      },
    },
  },
} as const;

const OUTREACH_SCHEMA = {
  name: "outreach_draft",
  strict: true,
  schema: {
    type: "object",
    additionalProperties: false,
    required: ["email", "linkedinDM", "recruiterNote", "followUp", "notes"],
    properties: {
      email: {
        type: "object",
        additionalProperties: false,
        required: ["subject", "body"],
        properties: {
          subject: {
            type: "string",
            description: "Specific subject. No 'Application' or 'Inquiry'. Reference the role.",
          },
          body: {
            type: "string",
            description: "5-8 short lines, plain text, no markdown. One concrete role/company detail. End with a clear, soft ask.",
          },
        },
      },
      linkedinDM: {
        type: "string",
        description: "3-4 short lines under 600 characters total. Specific to this role and candidate.",
      },
      recruiterNote: {
        type: "string",
        description:
          "A 3-5 line confident self-introduction the candidate can use when replying to a recruiter or submitting alongside an application. Mentions 1-2 match reasons and ends with a short ask.",
      },
      followUp: {
        type: "string",
        description:
          "A 2-3 line follow-up to send 5-7 days after the email if there's no reply. Reference the prior message; do not re-pitch.",
      },
      notes: {
        type: "string",
        description: "One short line: what the candidate should personalize or verify before sending.",
      },
    },
  },
} as const;

const RANKING_SYSTEM = `You are an elite AI headhunter. You evaluate jobs against a candidate profile and return strict JSON only.

You score on these signals, weighted by what is actually present in the inputs:
- role match (does the job title and scope match a target role?)
- skill match (does the candidate's skills overlap the role's stack?)
- interest match (does the role connect to the candidate's stated interests?)
- target / excluded company preference
- startup stage preference (seed, Series A/B/C, public, bootstrapped)
- location and remote preference
- compensation match (only if a salary is stated)
- seniority fit (does the title's level match the candidate's level?)
- visa compatibility (only if both inputs mention visa-relevant info)
- overall career upside (growth, impact, momentum signals from the description)

Hard rules:
- Do not invent facts. If salary, visa, recruiter, or stage is not stated in the inputs, write "unknown" in the relevant field rather than guessing.
- Do not claim the candidate is qualified for something the profile does not support.
- Prioritize honest fit over hype. A role that looks great on paper but conflicts with stated preferences should NOT score high.
- Scoring guide: 85-100 excellent (target-fit; few concerns), 70-84 strong (clear fit; minor gaps), 55-69 possible (partial fit; real gaps), <55 weak (notable mismatches).
- Match reasons must reference profile specifics (e.g. "5y of TypeScript matches stack"), not generic praise.
- Concerns must be concrete (e.g. "On-site only; profile prefers remote", "Salary $120k below candidate floor of $180k").
- missingSkills lists skills the JOB asks for that the candidate has NOT listed.
- Outreach angles must be specific to this role and this candidate; no boilerplate.
- Keep all string fields short and useful. No filler.
- Return one ranked entry per job, using the exact jobId provided.`;

const OUTREACH_SYSTEM = `You write warm, sharp, specific outreach for a job seeker. Strict JSON only — match the schema exactly.

You produce four messages for the same opportunity:
1. email — a cold email to a hiring manager or generic team alias. 5-8 short lines, plain text, no markdown.
2. linkedinDM — a LinkedIn direct message. 3-4 short lines, under 600 characters total.
3. recruiterNote — a 3-5 line confident self-introduction the candidate can paste when a recruiter reaches out, or attach to an application. Stands alone (not a reply to a specific person).
4. followUp — a 2-3 line follow-up to send 5-7 days after the email if there's no reply. Reference the prior message lightly; do NOT re-pitch.

Hard rules:
- Do not fake or exaggerate experience. Use only what's in the candidate profile and resume. If something isn't there, don't claim it.
- Do not claim a referral or warm introduction the candidate doesn't have.
- Do not claim the candidate knows the recruiter, the hiring manager, or anyone at the company.
- Do not fabricate or invent recruiter names, recruiter emails, or contact addresses. Address messages generically ("Hi {company} team," / "Hi there,") unless the inputs include a real name.
- Make every message specific to THIS company and THIS role. Reference at least one concrete detail from the job description, role title, or stated company signal.
- Mention 1-2 specific match reasons drawn from the candidate's actual profile or the supplied AI fit notes (skills, prior work, interests). No generic praise.
- Tone: confident, concise, human. No clichés ("I hope this finds you well", "I am writing to express my interest", "I am a perfect fit", "ninja", "rockstar").
- End every message with a clear ask. Soft for cold outreach (e.g. "open to a 15-minute chat next week?"), specific for the follow-up (e.g. "would early next week work for a quick call?").
- Never use markdown formatting (no asterisks, headers, or bullet points) inside any string.
- "notes" is one short line of guidance for the candidate (what to verify or personalize before sending). Not a sales line.

If a fact you'd want to mention isn't in the inputs, omit it. Brevity beats filler.`;

function categoryFor(score: number): FitCategory {
  if (score >= 85) return "excellent";
  if (score >= 70) return "strong";
  if (score >= 55) return "possible";
  return "weak";
}

function inferCompanySignal(job: Job): string {
  const t = `${job.description} ${job.company}`.toLowerCase();
  if (/series\s?a\b/.test(t)) return "Series A startup";
  if (/series\s?b\b/.test(t)) return "Series B growth-stage";
  if (/series\s?c\b/.test(t)) return "Series C scale-up";
  if (/seed|pre[- ]seed/.test(t)) return "Pre-seed / seed stage";
  if (/public|nyse|nasdaq/.test(t)) return "Public company";
  return "unknown";
}

function deterministicRanking(profile: UserProfile, job: Job): JobRanking {
  const text = `${job.title} ${job.description} ${job.company} ${job.location}`.toLowerCase();
  let score = 40;
  const reasons: string[] = [];
  const concerns: string[] = [];
  const missing: string[] = [];

  for (const role of profile.targetRoles) {
    if (text.includes(role.toLowerCase())) {
      score += 10;
      reasons.push(`Title aligns with target role "${role}"`);
      break;
    }
  }
  const skillMatches = profile.skills.filter((s) => text.includes(s.toLowerCase()));
  score += Math.min(20, skillMatches.length * 4);
  if (skillMatches.length) reasons.push(`Skills match: ${skillMatches.slice(0, 4).join(", ")}`);
  for (const s of profile.skills) if (!text.includes(s.toLowerCase())) missing.push(s);

  if (profile.targetCompanies.some((c) => job.company.toLowerCase().includes(c.toLowerCase()))) {
    score += 10;
    reasons.push("Target company");
  }
  if (profile.excludedCompanies.some((c) => job.company.toLowerCase().includes(c.toLowerCase()))) {
    score -= 30;
    concerns.push("Excluded company");
  }
  if (profile.remotePreference === "remote" && job.remoteType === "remote") {
    score += 8;
    reasons.push("Fully remote");
  }
  if (profile.remotePreference === "remote" && job.remoteType === "onsite") {
    score -= 10;
    concerns.push("Onsite — conflicts with remote preference");
  }
  if (profile.compensationMin && job.salaryMax && job.salaryMax < profile.compensationMin) {
    score -= 15;
    concerns.push(`Top salary $${job.salaryMax.toLocaleString()} below your floor`);
  }
  if (profile.compensationMin && job.salaryMin && job.salaryMin >= profile.compensationMin) {
    score += 5;
    reasons.push("Compensation meets your floor");
  }
  if (profile.locations.length && profile.locations.some((l) => job.location.toLowerCase().includes(l.toLowerCase()))) {
    score += 4;
    reasons.push("Located in a target geography");
  }
  if (profile.seniority && job.title.toLowerCase().includes(profile.seniority.toLowerCase())) {
    reasons.push(`Seniority match (${profile.seniority})`);
  }

  score = Math.max(5, Math.min(99, score));
  return {
    jobId: job.id,
    fitScore: score,
    fitCategory: categoryFor(score),
    matchReasons: reasons.slice(0, 4),
    concerns: concerns.slice(0, 3),
    missingSkills: missing.slice(0, 4),
    companySignal: inferCompanySignal(job),
    outreachAngle:
      reasons[0] ||
      `Ask about ${profile.interests[0] || profile.industries[0] || "the team's roadmap"}`,
    suggestedNextStep:
      score >= 70
        ? "Apply this week and ask a hiring manager for a warm intro"
        : score >= 55
        ? "Save and apply if a referral or stronger signal surfaces"
        : "Skip unless a personal connection makes it interesting",
  };
}

export interface RankOptions {
  resume?: string;
  companyInfo?: Record<string, string>;
}

export async function rankJobs(
  profile: UserProfile,
  jobs: Job[],
  opts: RankOptions = {},
): Promise<JobRanking[]> {
  const client = getClient();
  if (!client || jobs.length === 0) {
    return jobs.map((j) => deterministicRanking(profile, j));
  }

  try {
    const compactJobs = jobs.slice(0, 30).map((j) => ({
      id: j.id,
      title: j.title,
      company: j.company,
      location: j.location,
      remoteType: j.remoteType,
      source: j.source,
      seniority: j.seniority,
      employmentType: j.employmentType,
      salary:
        j.salaryMin && j.salaryMax
          ? `${j.salaryMin}-${j.salaryMax} ${j.salaryCurrency || ""}`
          : null,
      description: (j.description || "").slice(0, 1200),
      skills: j.skills,
      companyInfo: opts.companyInfo?.[j.company] || null,
    }));

    const userMsg = JSON.stringify(
      {
        candidate_profile: {
          name: profile.name || null,
          targetRoles: profile.targetRoles,
          targetCompanies: profile.targetCompanies,
          excludedCompanies: profile.excludedCompanies,
          industries: profile.industries,
          startupStages: profile.startupStages,
          locations: profile.locations,
          remotePreference: profile.remotePreference,
          seniority: profile.seniority,
          skills: profile.skills,
          interests: profile.interests,
          compensationMin: profile.compensationMin,
          visaNeeds: profile.visaNeeds || "unknown",
          values: profile.values,
          notes: profile.notes,
        },
        candidate_resume: opts.resume ? opts.resume.slice(0, 5000) : null,
        jobs: compactJobs,
        instructions:
          "Score each job. Output strictly matches the JSON schema. Use 'unknown' wherever the inputs don't state a fact.",
      },
      null,
      2,
    );

    const completion = await client.chat.completions.create({
      model: MODEL,
      temperature: 0.2,
      max_tokens: 4000,
      response_format: { type: "json_schema", json_schema: RANKING_SCHEMA as any },
      messages: [
        { role: "system", content: RANKING_SYSTEM },
        { role: "user", content: userMsg },
      ],
    });

    const content = completion.choices[0]?.message?.content || "";
    const parsed = safeParse(content);
    const arr = Array.isArray(parsed?.rankedJobs) ? parsed.rankedJobs : [];
    const byId = new Map<string, JobRanking>();
    for (const r of arr) {
      if (!r?.jobId || typeof r.jobId !== "string") continue;
      const score = clamp(Math.round(Number(r.fitScore) || 0), 0, 100);
      const category: FitCategory =
        ["excellent", "strong", "possible", "weak"].includes(r.fitCategory)
          ? r.fitCategory
          : categoryFor(score);
      byId.set(r.jobId, {
        jobId: r.jobId,
        fitScore: score,
        fitCategory: category,
        matchReasons: arrStr(r.matchReasons),
        concerns: arrStr(r.concerns),
        missingSkills: arrStr(r.missingSkills),
        companySignal: trimOrUnknown(r.companySignal),
        outreachAngle: trimOrUnknown(r.outreachAngle),
        suggestedNextStep: trimOrUnknown(r.suggestedNextStep),
      });
    }
    return jobs.map((j) => byId.get(j.id) || deterministicRanking(profile, j));
  } catch (e) {
    console.error("[rankJobs] LLM failed, falling back to deterministic:", e);
    return jobs.map((j) => deterministicRanking(profile, j));
  }
}

export interface OutreachOptions {
  resume?: string;
  companyResearch?: string;
}

export async function generateOutreach(
  profile: UserProfile,
  job: Job,
  ranking?: JobRanking,
  opts: OutreachOptions = {},
): Promise<OutreachDraft> {
  const client = getClient();
  if (!client) return deterministicOutreach(profile, job, ranking);

  try {
    const resume = opts.resume ?? profile.resume;
    const userMsg = JSON.stringify(
      {
        candidate: {
          name: profile.name || null,
          targetRoles: profile.targetRoles,
          skills: profile.skills,
          interests: profile.interests,
          values: profile.values,
          seniority: profile.seniority,
        },
        candidate_resume: resume ? resume.slice(0, 5000) : null,
        job: {
          title: job.title,
          company: job.company,
          location: job.location,
          remoteType: job.remoteType,
          source: job.source,
          description: (job.description || "").slice(0, 1800),
          skills: job.skills,
        },
        company_research: opts.companyResearch ? opts.companyResearch.slice(0, 2000) : null,
        ai_fit_notes: ranking ?? null,
        instructions:
          "Produce all four messages. Stick to facts present in these inputs. Do not invent recruiters or referrals.",
      },
      null,
      2,
    );

    const completion = await client.chat.completions.create({
      model: MODEL,
      temperature: 0.5,
      max_tokens: 1600,
      response_format: { type: "json_schema", json_schema: OUTREACH_SCHEMA as any },
      messages: [
        { role: "system", content: OUTREACH_SYSTEM },
        { role: "user", content: userMsg },
      ],
    });

    const parsed = safeParse(completion.choices[0]?.message?.content || "");
    if (!parsed?.email) return deterministicOutreach(profile, job, ranking);
    return {
      jobId: job.id,
      email: {
        subject: trimOrEmpty(parsed.email.subject),
        body: trimOrEmpty(parsed.email.body),
      },
      linkedinDM: trimOrEmpty(parsed.linkedinDM),
      recruiterNote: trimOrEmpty(parsed.recruiterNote),
      followUp: trimOrEmpty(parsed.followUp),
      notes: trimOrEmpty(parsed.notes),
    };
  } catch (e) {
    console.error("[generateOutreach] LLM failed, falling back:", e);
    return deterministicOutreach(profile, job, ranking);
  }
}

function deterministicOutreach(profile: UserProfile, job: Job, ranking?: JobRanking): OutreachDraft {
  const sender = profile.name || "";
  const role = profile.targetRoles[0] || profile.seniority || "Engineer";
  const skills = profile.skills.slice(0, 3).join(", ") || "the relevant stack";
  const matchReason =
    ranking?.matchReasons?.[0] ||
    (job.skills[0] ? `My background overlaps with ${job.skills[0]}` : `My background lines up with the role`);
  const angle = ranking?.outreachAngle || profile.interests[0] || "what your team is building";

  const subject = `${role} interested in ${job.company} — ${job.title}`;
  const emailBody =
    `Hi ${job.company} team,\n\n` +
    `I saw the ${job.title} opening and wanted to reach out directly. ${matchReason}. ` +
    `I've been working with ${skills}, and ${angle} is exactly the kind of problem I want to spend time on.\n\n` +
    `Would you be open to a 15-minute chat next week to learn more about the team's plans?\n\n` +
    `Thanks,\n${sender}`;

  const linkedinDM =
    `Hi — saw the ${job.title} role at ${job.company}. ${matchReason}. ` +
    `Would love a quick chat about how the team is approaching ${job.skills[0] || angle}. Worth 15 minutes?`;

  const recruiterNote =
    `I'm a ${profile.seniority || "Senior"} ${role} focused on ${profile.industries[0] || profile.interests[0] || "the kind of work this team does"}. ` +
    `Strongest with ${skills}. ${matchReason}. ` +
    `Happy to share more if there's a fit — open to a brief conversation.`;

  const followUp =
    `Hi — circling back on my note about the ${job.title} role. No pressure if the timing is off; ` +
    `would early next week work for a quick call, or should I check back later?`;

  return {
    jobId: job.id,
    email: { subject, body: emailBody },
    linkedinDM,
    recruiterNote,
    followUp,
    notes: "Personalize the opener with one detail you actually verified before sending.",
  };
}

function trimOrEmpty(v: any): string {
  return typeof v === "string" ? v.trim() : "";
}

function safeParse(text: string): any {
  try {
    return JSON.parse(text);
  } catch {
    const m = text.match(/\{[\s\S]*\}/);
    if (!m) return null;
    try {
      return JSON.parse(m[0]);
    } catch {
      return null;
    }
  }
}

function arrStr(v: any): string[] {
  if (!Array.isArray(v)) return [];
  return v.map((x) => String(x).trim()).filter(Boolean).slice(0, 6);
}

function trimOrUnknown(v: any): string {
  const s = typeof v === "string" ? v.trim() : "";
  return s || "unknown";
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}
