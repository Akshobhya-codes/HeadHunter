"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { ResumeFields, UserProfile } from "@/lib/types";
import ResumeUploader from "./ResumeUploader";

const ARCHETYPES = [
  { key: "ic-engineer", label: "IC Engineer", desc: "Build the product directly" },
  { key: "founding", label: "Founding hire", desc: "Wear many hats, set direction" },
  { key: "manager", label: "Engineering Manager", desc: "Coach the team, ship together" },
  { key: "designer", label: "Designer", desc: "Define how things feel" },
  { key: "product", label: "Product Manager", desc: "Frame the why and the what" },
  { key: "data", label: "Data / ML", desc: "Models, pipelines, insights" },
  { key: "gtm", label: "Go-to-market", desc: "Sales, marketing, growth" },
  { key: "ops", label: "Ops / People", desc: "Run the company that runs the product" },
];

const SENIORITY = ["Junior", "Mid", "Senior", "Staff", "Principal", "Manager", "Director", "VP", "Founder"];

const STAGES = [
  { key: "pre-seed", label: "Pre-seed" },
  { key: "seed", label: "Seed" },
  { key: "series-a", label: "Series A" },
  { key: "series-b", label: "Series B" },
  { key: "series-c", label: "Series C+" },
  { key: "public", label: "Public" },
  { key: "bootstrapped", label: "Bootstrapped" },
];

const REMOTE = [
  { key: "remote", label: "Remote-first" },
  { key: "hybrid", label: "Hybrid" },
  { key: "onsite", label: "On-site" },
  { key: "any", label: "Open to anything" },
];

const INDUSTRIES = [
  "AI infra",
  "Dev tools",
  "Fintech",
  "Healthtech",
  "Climate",
  "Robotics",
  "Consumer",
  "Crypto",
  "Security",
  "Education",
  "Defense",
  "Bio",
];

const ROLE_SUGGESTIONS = [
  "Senior product engineer",
  "Founding engineer",
  "AI engineer",
  "Engineering manager",
  "Staff infra engineer",
  "Backend engineer",
  "Frontend engineer",
  "Product designer",
  "Product manager",
  "Data engineer",
  "ML engineer",
  "Developer advocate",
];

const STEPS = ["You", "Targets", "Where", "Companies", "Background"] as const;
type StepKey = (typeof STEPS)[number];

interface Props {
  initial?: UserProfile | null;
  defaultName?: string;
  defaultEmail?: string;
}

export default function OnboardingFlow({ initial, defaultName, defaultEmail }: Props) {
  const router = useRouter();
  const [step, setStep] = useState<StepKey>("You");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState(initial?.name || defaultName || "");
  const [archetype, setArchetype] = useState<string>("");
  const [seniority, setSeniority] = useState<string>(initial?.seniority || "Senior");
  const [targetRoles, setTargetRoles] = useState<string[]>(initial?.targetRoles || []);
  const [industries, setIndustries] = useState<string[]>(initial?.industries || []);
  const [stages, setStages] = useState<string[]>(initial?.startupStages || []);
  const [locations, setLocations] = useState<string[]>(initial?.locations || []);
  const [remote, setRemote] = useState<string>(initial?.remotePreference || "any");
  const [targetCompanies, setTargetCompanies] = useState<string[]>(initial?.targetCompanies || []);
  const [excludedCompanies, setExcludedCompanies] = useState<string[]>(initial?.excludedCompanies || []);
  const [skills, setSkills] = useState<string[]>(initial?.skills || []);
  const [interests, setInterests] = useState<string[]>(initial?.interests || []);
  const [compensationMin, setCompensationMin] = useState<string>(
    initial?.compensationMin ? String(initial.compensationMin) : "",
  );
  const [resume, setResume] = useState<string>(initial?.resume || "");
  const [resumeFields, setResumeFields] = useState<ResumeFields | null>(initial?.resumeFields || null);
  const [resumeFileName, setResumeFileName] = useState<string | null>(initial?.resumeFileName || null);
  const [notes, setNotes] = useState<string>(initial?.notes || "");

  function applyParsedResume(fields: ResumeFields, fileName: string) {
    setResumeFields(fields);
    setResumeFileName(fileName);
    if (!name && fields.name) setName(fields.name);
    if ((!skills || skills.length === 0) && fields.skills.length) setSkills(fields.skills);
    if ((seniority === "Senior" || !seniority) && fields.seniorityGuess) setSeniority(fields.seniorityGuess);
    if ((!locations || locations.length === 0) && fields.location) setLocations([fields.location]);
    if ((!targetRoles || targetRoles.length === 0) && fields.currentRole) setTargetRoles([fields.currentRole]);
  }

  const stepIndex = STEPS.indexOf(step);
  const progress = ((stepIndex + 1) / STEPS.length) * 100;

  const canSubmit = useMemo(() => targetRoles.length > 0, [targetRoles]);

  function next() {
    const i = STEPS.indexOf(step);
    if (i < STEPS.length - 1) setStep(STEPS[i + 1]);
  }
  function back() {
    const i = STEPS.indexOf(step);
    if (i > 0) setStep(STEPS[i - 1]);
  }

  async function submit() {
    setSaving(true);
    setError(null);
    try {
      const payload = {
        name,
        targetRoles,
        targetCompanies,
        excludedCompanies,
        industries,
        startupStages: stages,
        locations,
        remotePreference: remote,
        seniority,
        skills,
        interests,
        compensationMin: compensationMin ? Number(compensationMin) : null,
        visaNeeds: "",
        values: [],
        notes,
        resume,
        resumeFields,
        resumeFileName,
      };
      const res = await fetch("/api/profile", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || "Could not save profile");
      }
      router.push("/chat");
      router.refresh();
    } catch (e: any) {
      setError(e.message || "Something went wrong");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-6 flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs text-white/55">
          {STEPS.map((s, i) => (
            <button
              key={s}
              onClick={() => setStep(s)}
              className={`rounded-md px-2 py-1 transition ${
                i === stepIndex
                  ? "bg-white/[0.06] text-white"
                  : i < stepIndex
                  ? "text-accent-soft"
                  : "text-white/40"
              }`}
            >
              <span className="mr-1 font-mono">{i + 1}</span>
              {s}
            </button>
          ))}
        </div>
        <div className="text-[11px] uppercase tracking-[0.2em] text-white/40">
          Step {stepIndex + 1} / {STEPS.length}
        </div>
      </div>
      <div className="mb-8 h-1 w-full overflow-hidden rounded-full bg-white/5">
        <div
          className="h-full rounded-full bg-gradient-to-r from-accent via-accent-soft to-accent-mint transition-all duration-500"
          style={{ width: `${progress}%` }}
        />
      </div>

      <div className="glass p-6 md:p-8">
        {step === "You" && (
          <Section
            title="Who are you?"
            subtitle={
              defaultEmail ? (
                <>
                  We'll personalize your headhunter for{" "}
                  <span className="text-white/85">{defaultEmail}</span>.
                </>
              ) : (
                "Pick the archetype that fits best — you can always refine later."
              )
            }
          >
            <div className="grid gap-4">
              <div>
                <label className="label">Your name</label>
                <input
                  className="field mt-1.5"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Founder"
                />
              </div>
              <div>
                <label className="label">Archetype</label>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {ARCHETYPES.map((a) => (
                    <button
                      key={a.key}
                      onClick={() => setArchetype(a.key)}
                      className={`rounded-md border p-3 text-left transition ${
                        archetype === a.key
                          ? "border-accent/50 bg-accent/10"
                          : "border-white/[0.08] bg-white/[0.02] hover:border-white/15"
                      }`}
                    >
                      <div className="text-sm font-semibold">{a.label}</div>
                      <div className="mt-0.5 text-xs text-white/55">{a.desc}</div>
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="label">Seniority</label>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {SENIORITY.map((s) => (
                    <button
                      key={s}
                      onClick={() => setSeniority(s)}
                      className={`chip ${seniority === s ? "chip-accent" : ""}`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </Section>
        )}

        {step === "Targets" && (
          <Section title="What do you want?" subtitle="Roles to target and industries you actually care about.">
            <div className="grid gap-4">
              <div>
                <label className="label">Target roles</label>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {ROLE_SUGGESTIONS.map((r) => {
                    const on = targetRoles.includes(r);
                    return (
                      <button
                        key={r}
                        onClick={() =>
                          setTargetRoles(on ? targetRoles.filter((x) => x !== r) : [...targetRoles, r])
                        }
                        className={`chip ${on ? "chip-accent" : ""}`}
                      >
                        {r}
                      </button>
                    );
                  })}
                </div>
                <ChipsInput
                  className="mt-2"
                  value={targetRoles}
                  onChange={setTargetRoles}
                  placeholder="Add a custom role and press Enter"
                />
              </div>
              <div>
                <label className="label">Industries</label>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {INDUSTRIES.map((ind) => {
                    const on = industries.includes(ind);
                    return (
                      <button
                        key={ind}
                        onClick={() =>
                          setIndustries(on ? industries.filter((x) => x !== ind) : [...industries, ind])
                        }
                        className={`chip ${on ? "chip-accent" : ""}`}
                      >
                        {ind}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div>
                <label className="label">Startup stages</label>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {STAGES.map((s) => {
                    const on = stages.includes(s.label);
                    return (
                      <button
                        key={s.key}
                        onClick={() => setStages(on ? stages.filter((x) => x !== s.label) : [...stages, s.label])}
                        className={`chip ${on ? "chip-accent" : ""}`}
                      >
                        {s.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </Section>
        )}

        {step === "Where" && (
          <Section title="Where are you looking?" subtitle="Locations + remote preference.">
            <div className="grid gap-4">
              <div>
                <label className="label">Locations</label>
                <ChipsInput
                  className="mt-2"
                  value={locations}
                  onChange={setLocations}
                  placeholder="San Francisco, New York, Remote (US)…"
                />
              </div>
              <div>
                <label className="label">Remote preference</label>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {REMOTE.map((r) => (
                    <button
                      key={r.key}
                      onClick={() => setRemote(r.key)}
                      className={`rounded-xl border p-3 text-left text-sm transition ${
                        remote === r.key
                          ? "border-accent/50 bg-accent/10"
                          : "border-white/[0.06] bg-white/[0.02] hover:border-white/10"
                      }`}
                    >
                      {r.label}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="label">Compensation floor (USD)</label>
                <input
                  className="field mt-1.5"
                  type="number"
                  value={compensationMin}
                  onChange={(e) => setCompensationMin(e.target.value)}
                  placeholder="180000"
                />
              </div>
            </div>
          </Section>
        )}

        {step === "Companies" && (
          <Section
            title="Which companies?"
            subtitle="Headhunter prioritizes target companies and finds their recruiters directly."
          >
            <div className="grid gap-4">
              <div>
                <label className="label">Target companies</label>
                <ChipsInput
                  className="mt-2"
                  value={targetCompanies}
                  onChange={setTargetCompanies}
                  placeholder="Anthropic, Linear, Vercel, Cursor…"
                />
                <div className="mt-1.5 text-[11px] text-white/40">
                  We hunt these specifically — career pages, recruiters, hiring managers.
                </div>
              </div>
              <div>
                <label className="label">Excluded companies</label>
                <ChipsInput
                  className="mt-2"
                  value={excludedCompanies}
                  onChange={setExcludedCompanies}
                  placeholder="Companies you would never join"
                />
              </div>
              <div>
                <label className="label">Interests (used for outreach hooks)</label>
                <ChipsInput
                  className="mt-2"
                  value={interests}
                  onChange={setInterests}
                  placeholder="dev tools, agents, design systems, climate…"
                />
              </div>
            </div>
          </Section>
        )}

        {step === "Background" && (
          <Section title="Background" subtitle="Skills + an optional resume so the agent ranks against your real experience.">
            <div className="grid gap-4">
              <div>
                <label className="label">Skills</label>
                <ChipsInput
                  className="mt-2"
                  value={skills}
                  onChange={setSkills}
                  placeholder="TypeScript, Next.js, Python, LLMs, Postgres…"
                />
              </div>
              <div>
                <label className="label">Resume (optional)</label>
                <p className="mt-1 text-[11px] text-white/40">
                  Drop a PDF, DOCX, or TXT. We extract the text, parse skills/experience/seniority, and auto-fill any
                  empty fields above. The agent uses it to validate claims, never to fabricate them.
                </p>
                <div className="mt-3">
                  <ResumeUploader
                    initialText={resume}
                    initialFileName={resumeFileName ?? undefined}
                    initialFields={resumeFields ?? undefined}
                    onText={setResume}
                    onFields={applyParsedResume}
                  />
                </div>
              </div>
              <div>
                <label className="label">Notes for the agent</label>
                <textarea
                  className="field mt-1.5 min-h-[80px]"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Anything else worth knowing — e.g. 'Optimize for impact and learning rate; no big-co PMs.'"
                />
              </div>
            </div>
          </Section>
        )}

        {error && <p className="mt-4 text-sm text-signal-red">{error}</p>}

        <div className="mt-8 flex items-center justify-between gap-3">
          <button onClick={back} disabled={stepIndex === 0} className="btn-ghost text-sm disabled:opacity-30">
            ← Back
          </button>
          {stepIndex < STEPS.length - 1 ? (
            <button onClick={next} className="btn-primary">
              Continue →
            </button>
          ) : (
            <button onClick={submit} disabled={!canSubmit || saving} className="btn-primary">
              {saving ? "Saving…" : "Open my Headhunter →"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function Section({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="animate-fade-up">
      <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
      <p className="mt-1 text-sm text-white/55">{subtitle}</p>
      <div className="mt-6">{children}</div>
    </div>
  );
}

function ChipsInput({
  value,
  onChange,
  placeholder,
  className,
}: {
  value: string[];
  onChange: (v: string[]) => void;
  placeholder?: string;
  className?: string;
}) {
  const [draft, setDraft] = useState("");
  function commit() {
    const parts = draft
      .split(/[,\n]/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length) onChange([...value, ...parts]);
    setDraft("");
  }
  return (
    <div className={`rounded-lg border border-white/[0.06] bg-white/[0.025] p-2 ${className || ""}`}>
      <div className="flex flex-wrap gap-1.5">
        {value.map((v, i) => (
          <span key={`${v}-${i}`} className="chip">
            {v}
            <button
              type="button"
              className="ml-1 text-white/40 hover:text-white"
              onClick={() => onChange(value.filter((_, j) => j !== i))}
            >
              ×
            </button>
          </span>
        ))}
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === ",") {
              e.preventDefault();
              commit();
            }
          }}
          onBlur={commit}
          className="min-w-[160px] flex-1 bg-transparent px-1 py-1 text-sm placeholder:text-white/30 focus:outline-none"
          placeholder={value.length ? "" : placeholder}
        />
      </div>
    </div>
  );
}
