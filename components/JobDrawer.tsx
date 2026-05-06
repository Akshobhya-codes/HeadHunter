"use client";

import { useEffect } from "react";
import type { StoredJob } from "@/lib/types";
import { ScoreRing } from "./ScoreRing";

interface Props {
  job: StoredJob | null;
  onClose: () => void;
  onUpdate: (job: StoredJob) => void;
  onOpenOutreach: (job: StoredJob) => void;
}

export default function JobDrawer({ job, onClose, onUpdate, onOpenOutreach }: Props) {
  useEffect(() => {
    if (!job) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [job, onClose]);

  if (!job) return null;
  const r = job.ranking;

  async function patch(body: Record<string, unknown>) {
    const res = await fetch(`/api/jobs/${job!.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (data.job) onUpdate(data.job);
  }
  const toggleSave = () => patch({ saved: !job!.saved });
  const toggleApplied = () => patch({ applied: !job!.applied });

  return (
    <div className="fixed inset-0 z-40 flex">
      <div className="flex-1 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <aside className="w-full max-w-xl overflow-y-auto border-l border-white/5 bg-ink-900 p-6 shadow-2xl">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <ScoreRing score={r?.fitScore ?? 0} category={r?.fitCategory ?? "weak"} size={64} />
            <div>
              <span className="pill bg-ink-700 text-white/65">{job.source}</span>
              <h2 className="mt-1 text-xl font-semibold tracking-tight">{job.title}</h2>
              <p className="text-sm text-white/65">
                {job.company} · {job.location || "—"} · <span className="capitalize">{job.remoteType}</span>
              </p>
            </div>
          </div>
          <button onClick={onClose} className="btn-ghost text-xs">Close ✕</button>
        </div>

        <div className="mb-4 flex flex-wrap gap-2">
          {job.salaryMin && job.salaryMax && (
            <span className="chip">
              ${(job.salaryMin / 1000).toFixed(0)}k–${(job.salaryMax / 1000).toFixed(0)}k {job.salaryCurrency}
            </span>
          )}
          {job.seniority && <span className="chip">{job.seniority}</span>}
          {job.employmentType && <span className="chip">{job.employmentType}</span>}
          {job.datePosted && (
            <span className="chip">Posted {new Date(job.datePosted).toLocaleDateString()}</span>
          )}
        </div>

        <div className="mb-5 flex flex-wrap items-center gap-2">
          <button onClick={() => onOpenOutreach(job!)} className="btn-primary text-xs">
            ✨ Generate outreach drafts
          </button>
          <a href={job.jobUrl} target="_blank" rel="noreferrer" className="btn-outline text-xs">
            Open original ↗
          </a>
          <button onClick={toggleSave} className="btn-ghost text-xs">
            {job.saved ? "★ Saved" : "Save"}
          </button>
          <button onClick={toggleApplied} className="btn-ghost text-xs">
            {job.applied ? "✓ Applied" : "Mark applied"}
          </button>
        </div>

        {r && (
          <div className="panel mb-5 p-4">
            <div className="text-xs uppercase tracking-wider text-white/45">AI fit analysis</div>
            <div className="mt-3 space-y-3 text-sm">
              {r.matchReasons.length > 0 && (
                <Group label="Why it fits" items={r.matchReasons} bullet="bg-accent" />
              )}
              {r.concerns.length > 0 && <Group label="Concerns" items={r.concerns} bullet="bg-signal-amber" />}
              {r.missingSkills.length > 0 && (
                <div>
                  <div className="text-xs uppercase tracking-wider text-white/45">Missing skills</div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {r.missingSkills.map((s) => (
                      <span key={s} className="chip">{s}</span>
                    ))}
                  </div>
                </div>
              )}
              {r.companySignal && (
                <div>
                  <div className="text-xs uppercase tracking-wider text-white/45">Company signal</div>
                  <p className="mt-1 text-white/80">{r.companySignal}</p>
                </div>
              )}
              {r.outreachAngle && (
                <div>
                  <div className="text-xs uppercase tracking-wider text-white/45">Outreach angle</div>
                  <p className="mt-1 text-white/80">{r.outreachAngle}</p>
                </div>
              )}
              {r.suggestedNextStep && (
                <div className="rounded-md border border-accent/20 bg-accent/10 p-3 text-accent-soft">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-accent">Next step</div>
                  <div className="mt-0.5 text-sm">{r.suggestedNextStep}</div>
                </div>
              )}
            </div>
          </div>
        )}

        <div className="panel p-4">
          <div className="mb-2 text-xs uppercase tracking-wider text-white/45">Job description</div>
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-white/80">
            {(job.description || "No description.").slice(0, 2400)}
          </p>
        </div>
      </aside>
    </div>
  );
}

function Group({ label, items, bullet }: { label: string; items: string[]; bullet: string }) {
  return (
    <div>
      <div className="text-xs uppercase tracking-wider text-white/45">{label}</div>
      <ul className="mt-2 space-y-1.5">
        {items.map((it, i) => (
          <li key={i} className="flex gap-2 text-white/85">
            <span className={`mt-1.5 inline-block h-1.5 w-1.5 shrink-0 rounded-full ${bullet}`} />
            <span className="text-pretty">{it}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
