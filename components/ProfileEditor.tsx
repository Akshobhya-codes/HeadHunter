"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { ResumeFields, UserProfile } from "@/lib/types";
import ResumeUploader from "./ResumeUploader";

const SENIORITY = ["Junior", "Mid", "Senior", "Staff", "Principal", "Manager", "Director", "VP", "Founder"];
const STAGES = ["Pre-seed", "Seed", "Series A", "Series B", "Series C+", "Public", "Bootstrapped"];
const REMOTE = [
  { key: "remote", label: "Remote" },
  { key: "hybrid", label: "Hybrid" },
  { key: "onsite", label: "On-site" },
  { key: "any", label: "Any" },
];

interface Props {
  initial: UserProfile;
  email?: string;
}

export default function ProfileEditor({ initial, email }: Props) {
  const router = useRouter();
  const [name, setName] = useState(initial.name || "");
  const [seniority, setSeniority] = useState(initial.seniority || "Senior");
  const [targetRoles, setTargetRoles] = useState<string[]>(initial.targetRoles || []);
  const [industries, setIndustries] = useState<string[]>(initial.industries || []);
  const [stages, setStages] = useState<string[]>(initial.startupStages || []);
  const [locations, setLocations] = useState<string[]>(initial.locations || []);
  const [remote, setRemote] = useState(initial.remotePreference || "any");
  const [targetCompanies, setTargetCompanies] = useState<string[]>(initial.targetCompanies || []);
  const [excludedCompanies, setExcludedCompanies] = useState<string[]>(initial.excludedCompanies || []);
  const [skills, setSkills] = useState<string[]>(initial.skills || []);
  const [interests, setInterests] = useState<string[]>(initial.interests || []);
  const [compensationMin, setCompensationMin] = useState(initial.compensationMin ? String(initial.compensationMin) : "");
  const [resume, setResume] = useState(initial.resume || "");
  const [resumeFields, setResumeFields] = useState<ResumeFields | null>(initial.resumeFields ?? null);
  const [resumeFileName, setResumeFileName] = useState<string | null>(initial.resumeFileName ?? null);
  const [notes, setNotes] = useState(initial.notes || "");

  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function applyParsed(fields: ResumeFields, fileName: string) {
    setResumeFields(fields);
    setResumeFileName(fileName);
  }

  async function save() {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/profile", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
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
          visaNeeds: initial.visaNeeds || "",
          values: initial.values || [],
          notes,
          resume,
          resumeFields,
          resumeFileName,
        }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || "Could not save");
      }
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
      router.refresh();
    } catch (e: any) {
      setError(e.message || "Something went wrong");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-10">
      {/* Identity */}
      <Section title="Identity" subtitle="How the agent addresses you and grounds outreach.">
        <Field label="Name">
          <input className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder="Alex Founder" />
        </Field>
        <Field label="Email">
          <input className="field opacity-60" value={email ?? ""} disabled />
        </Field>
        <Field label="Seniority">
          <Select value={seniority} onChange={setSeniority} options={SENIORITY} />
        </Field>
      </Section>

      {/* Targets */}
      <Section title="Targets" subtitle="What you want to find.">
        <Field label="Target roles">
          <Tags value={targetRoles} onChange={setTargetRoles} placeholder="Senior product engineer, Founding AI engineer" />
        </Field>
        <Field label="Industries">
          <Tags value={industries} onChange={setIndustries} placeholder="AI infra, fintech, dev tools" />
        </Field>
        <Field label="Startup stages">
          <ChipSelect options={STAGES} value={stages} onChange={setStages} />
        </Field>
        <Field label="Target companies">
          <Tags value={targetCompanies} onChange={setTargetCompanies} placeholder="Anthropic, Linear, Vercel" />
        </Field>
        <Field label="Excluded">
          <Tags value={excludedCompanies} onChange={setExcludedCompanies} placeholder="Companies you'd never join" />
        </Field>
      </Section>

      {/* Preferences */}
      <Section title="Preferences" subtitle="Where, how, and what comp.">
        <Field label="Locations">
          <Tags value={locations} onChange={setLocations} placeholder="San Francisco, New York, Remote (US)" />
        </Field>
        <Field label="Remote">
          <ChipSelect
            options={REMOTE.map((r) => r.label)}
            value={[REMOTE.find((r) => r.key === remote)?.label || "Any"]}
            onChange={(v) => {
              const picked = v[v.length - 1];
              const found = REMOTE.find((r) => r.label === picked);
              setRemote((found?.key as any) || "any");
            }}
            mode="single"
          />
        </Field>
        <Field label="Comp floor (USD)">
          <input
            type="number"
            className="field"
            value={compensationMin}
            onChange={(e) => setCompensationMin(e.target.value)}
            placeholder="180000"
          />
        </Field>
        <Field label="Interests">
          <Tags value={interests} onChange={setInterests} placeholder="dev tools, agents, design systems" />
        </Field>
      </Section>

      {/* Background */}
      <Section title="Background" subtitle="Skills + resume. The agent ranks against your real experience.">
        <Field label="Skills">
          <Tags value={skills} onChange={setSkills} placeholder="TypeScript, Next.js, Python, LLMs" />
        </Field>
        <Field label="Resume">
          <ResumeUploader
            initialText={resume}
            initialFileName={resumeFileName ?? undefined}
            initialFields={resumeFields ?? undefined}
            onText={setResume}
            onFields={applyParsed}
          />
        </Field>
        <Field label="Notes for the agent">
          <textarea
            className="field min-h-[80px]"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Anything else worth knowing"
          />
        </Field>
      </Section>

      {/* Save bar */}
      <div className="sticky bottom-4 z-10 flex items-center justify-end gap-3 rounded-xl border border-white/[0.08] bg-ink-900/85 px-4 py-2.5 shadow-card backdrop-blur">
        {error && <span className="mr-auto text-xs text-signal-red">{error}</span>}
        {saved && <span className="text-xs text-accent-mint">Saved</span>}
        <button onClick={save} disabled={saving} className="btn-primary text-sm">
          {saving ? "Saving…" : "Save changes"}
        </button>
      </div>
    </div>
  );
}

function Section({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-x-12 gap-y-5 md:grid-cols-[200px_1fr]">
      <div>
        <h3 className="text-sm font-semibold tracking-tight">{title}</h3>
        <p className="mt-1 text-xs text-white/45">{subtitle}</p>
      </div>
      <div className="grid gap-4">{children}</div>
    </section>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <div className="mb-1.5 text-[11px] uppercase tracking-[0.18em] text-white/45">{label}</div>
      {children}
    </label>
  );
}

function Select({ value, onChange, options }: { value: string; onChange: (v: string) => void; options: string[] }) {
  return (
    <select className="field" value={value} onChange={(e) => onChange(e.target.value)}>
      {options.map((o) => (
        <option key={o} value={o}>{o}</option>
      ))}
    </select>
  );
}

function ChipSelect({
  options,
  value,
  onChange,
  mode = "multi",
}: {
  options: string[];
  value: string[];
  onChange: (v: string[]) => void;
  mode?: "multi" | "single";
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((o) => {
        const on = value.includes(o);
        return (
          <button
            key={o}
            type="button"
            onClick={() => {
              if (mode === "single") onChange(on ? [] : [o]);
              else onChange(on ? value.filter((x) => x !== o) : [...value, o]);
            }}
            className={`chip ${on ? "chip-accent" : ""}`}
          >
            {o}
          </button>
        );
      })}
    </div>
  );
}

function Tags({ value, onChange, placeholder }: { value: string[]; onChange: (v: string[]) => void; placeholder?: string }) {
  const [draft, setDraft] = useState("");
  function commit() {
    const parts = draft.split(/[,\n]/).map((s) => s.trim()).filter(Boolean);
    if (parts.length) onChange([...value, ...parts]);
    setDraft("");
  }
  return (
    <div className="rounded-lg border border-white/[0.06] bg-white/[0.025] p-2">
      <div className="flex flex-wrap gap-1.5">
        {value.map((v, i) => (
          <span key={`${v}-${i}`} className="chip">
            {v}
            <button type="button" className="ml-1 text-white/40 hover:text-white" onClick={() => onChange(value.filter((_, j) => j !== i))}>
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
