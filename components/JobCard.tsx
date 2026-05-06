"use client";

import type { StoredJob } from "@/lib/types";
import { ScoreRing } from "./ScoreRing";

interface Props {
  job: StoredJob;
  onView: () => void;
  onSave: () => void;
  onOutreach: () => void;
  onApplied?: () => void;
  saving?: boolean;
  compact?: boolean;
}

function CompanyAvatar({ company }: { company: string }) {
  const letter = (company || "?").charAt(0).toUpperCase();
  const hue = (company || "").split("").reduce((a, c) => a + c.charCodeAt(0), 0) % 360;
  return (
    <div
      className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-white/10 text-sm font-semibold"
      style={{
        background: `linear-gradient(135deg, hsl(${hue} 80% 60% / 0.45), hsl(${(hue + 60) % 360} 80% 50% / 0.25))`,
      }}
    >
      {letter}
    </div>
  );
}

export default function JobCard({ job, onView, onSave, onOutreach, onApplied, saving, compact }: Props) {
  const r = job.ranking;
  const salary =
    job.salaryMin && job.salaryMax
      ? `$${(job.salaryMin / 1000).toFixed(0)}k–$${(job.salaryMax / 1000).toFixed(0)}k`
      : null;

  return (
    <div
      className="panel group cursor-pointer transition hover:border-accent/30"
      onClick={onView}
    >
      <div className={`flex items-start gap-4 ${compact ? "p-4" : "p-5"}`}>
        <ScoreRing score={r?.fitScore ?? 0} category={r?.fitCategory ?? "weak"} />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="flex min-w-0 items-start gap-3">
              <CompanyAvatar company={job.company} />
              <div className="min-w-0">
                <h3 className="truncate text-base font-semibold tracking-tight">{job.title}</h3>
                <div className="mt-0.5 text-sm text-white/65">
                  <span className="font-medium text-white/80">{job.company}</span>
                  <span className="mx-1.5 text-white/30">·</span>
                  <span>{job.location || "—"}</span>
                  {job.remoteType !== "unknown" && (
                    <>
                      <span className="mx-1.5 text-white/30">·</span>
                      <span className="capitalize">{job.remoteType}</span>
                    </>
                  )}
                </div>
              </div>
            </div>
            <span className="pill border border-white/[0.06] bg-white/[0.04] text-white/65">{job.source}</span>
          </div>

          {!compact && r?.matchReasons?.length ? (
            <ul className="mt-3 space-y-1 text-sm text-white/75">
              {r.matchReasons.slice(0, 2).map((reason, i) => (
                <li key={i} className="flex gap-2">
                  <span className="mt-1.5 inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
                  <span className="text-pretty">{reason}</span>
                </li>
              ))}
            </ul>
          ) : null}

          {!compact && r?.concerns && r.concerns.length > 0 && (
            <div className="mt-2 flex items-start gap-2 text-xs text-signal-amber">
              <span className="mt-0.5 inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-signal-amber" />
              <span>{r.concerns[0]}</span>
            </div>
          )}

          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            {salary && <span className="chip">{salary}</span>}
            {job.seniority && <span className="chip">{job.seniority}</span>}
            {r?.companySignal && r.companySignal !== "unknown" && <span className="chip">{r.companySignal}</span>}
            {!compact && job.skills.slice(0, 3).map((s) => (
              <span key={s} className="chip">{s}</span>
            ))}
            {job.applied && <span className="chip-mint">✓ Applied</span>}
            {job.outreach && !job.applied && <span className="chip-accent">✨ Drafts ready</span>}
            {job.saved && !job.applied && !job.outreach && <span className="chip-accent">★ Saved</span>}
          </div>
        </div>
      </div>

      <div
        onClick={(e) => e.stopPropagation()}
        className="flex items-center gap-1.5 border-t border-white/[0.05] px-5 py-2.5"
      >
        <button onClick={onView} className="btn-ghost text-xs">
          View
        </button>
        <button onClick={onSave} disabled={saving} className="btn-ghost text-xs">
          {job.saved ? "★ Saved" : "Save"}
        </button>
        {onApplied && (
          <button onClick={onApplied} className="btn-ghost text-xs">
            {job.applied ? "✓ Applied" : "Mark applied"}
          </button>
        )}
        <button onClick={onOutreach} className="btn-primary ml-auto text-xs">
          {job.outreach ? "Open outreach" : "Generate outreach"}
        </button>
      </div>
    </div>
  );
}
