"use client";

import { useEffect, useState } from "react";
import type { OutreachDraft, RecruiterContact, StoredJob } from "@/lib/types";
import RecruitersInline from "./RecruitersInline";

interface Props {
  job: StoredJob | null;
  onClose: () => void;
  onUpdate: (job: StoredJob) => void;
}

export default function OutreachModal({ job, onClose, onUpdate }: Props) {
  const [outreach, setOutreach] = useState<OutreachDraft | null>(job?.outreach || null);
  const [companyResearch, setCompanyResearch] = useState("");
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [recruiters, setRecruiters] = useState<RecruiterContact[] | null>(job?.recruiters ?? null);
  const [findingRecruiters, setFindingRecruiters] = useState(false);

  useEffect(() => {
    setOutreach(job?.outreach || null);
    setCompanyResearch("");
    setError(null);
    setRecruiters(job?.recruiters ?? null);
  }, [job?.id]);

  async function findRecruitersFor() {
    if (!job) return;
    setFindingRecruiters(true);
    try {
      const res = await fetch(`/api/recruiters/${job.id}`, { method: "POST" });
      const data = await res.json();
      setRecruiters(data.contacts || []);
    } catch {
      setRecruiters([]);
    } finally {
      setFindingRecruiters(false);
    }
  }

  useEffect(() => {
    if (!job) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [job, onClose]);

  if (!job) return null;

  async function generate() {
    setGenerating(true);
    setError(null);
    try {
      const res = await fetch(`/api/outreach/${job!.id}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ companyResearch: companyResearch.trim() || undefined }),
      });
      if (!res.ok) throw new Error("Outreach generation failed");
      const data = await res.json();
      setOutreach(data.outreach);
      onUpdate({ ...job!, outreach: data.outreach });
    } catch (e: any) {
      setError(e.message || "Could not generate outreach");
    } finally {
      setGenerating(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="panel relative max-h-[90vh] w-full max-w-2xl overflow-y-auto p-6"
      >
        <button
          onClick={onClose}
          aria-label="Close"
          className="absolute right-4 top-4 grid h-8 w-8 place-items-center rounded-md text-white/40 transition hover:bg-ink-700 hover:text-white"
        >
          ✕
        </button>

        <header className="mb-5 pr-10">
          <span className="chip-accent">Outreach drafts</span>
          <h2 className="mt-2 text-xl font-semibold tracking-tight">
            {job.title}{" "}
            <span className="text-white/45">·</span>{" "}
            <span className="text-white/75">{job.company}</span>
          </h2>
          <p className="mt-1 text-xs text-white/55">
            Drafted from your profile, the listing, and any research you paste below. The agent won't claim
            referrals or invent recruiters.
          </p>
        </header>

        {!outreach && (
          <div className="space-y-3">
            <div>
              <label className="label">Optional company research</label>
              <textarea
                value={companyResearch}
                onChange={(e) => setCompanyResearch(e.target.value)}
                placeholder="Paste anything you've learned about the company — recent fundraise, product launch, exec quote. The agent will work it in. Skip if you don't have anything."
                className="field mt-1 min-h-[100px] text-sm"
              />
            </div>
            <div className="flex items-center gap-3">
              <button onClick={generate} disabled={generating} className="btn-primary">
                {generating ? (
                  <>
                    <Spinner /> Drafting all 4 messages…
                  </>
                ) : (
                  "Generate all 4 messages"
                )}
              </button>
              <span className="text-xs text-white/40">Cold email · LinkedIn DM · Recruiter note · Follow-up</span>
            </div>
          </div>
        )}

        {error && <p className="mt-3 text-sm text-signal-red">{error}</p>}

        {outreach && (
          <div className="space-y-4">
            <Outreach label="Cold email" subject={outreach.email.subject} body={outreach.email.body} />
            <Outreach label="LinkedIn DM" body={outreach.linkedinDM} />
            <Outreach label="Recruiter note" body={outreach.recruiterNote} />
            <Outreach label="Follow-up (5–7 days later)" body={outreach.followUp} />
            {outreach.notes && (
              <div className="rounded-md bg-white/[0.04] p-3 text-xs text-white/60">{outreach.notes}</div>
            )}

            <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs uppercase tracking-[0.18em] text-accent-soft">Real contacts</div>
                  <div className="text-[11px] text-white/45">
                    Find recruiters and hiring managers at {job.company} via web search.
                  </div>
                </div>
                <button onClick={findRecruitersFor} disabled={findingRecruiters} className="btn-ghost text-xs">
                  {findingRecruiters ? "Searching…" : recruiters ? "Re-run" : "Find contacts"}
                </button>
              </div>
              {recruiters !== null && (
                <RecruitersInline company={job.company} contacts={recruiters} />
              )}
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-white/5 pt-4">
              <span className="text-[11px] text-white/35">
                Tip: personalize one line per message before you send.
              </span>
              <button onClick={generate} disabled={generating} className="btn-ghost text-xs">
                {generating ? "Regenerating…" : "Regenerate"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function Outreach({ label, subject, body }: { label: string; subject?: string; body: string }) {
  const [copied, setCopied] = useState(false);
  function copy() {
    const text = [subject, body].filter(Boolean).join("\n\n");
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  }
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <div className="text-xs font-semibold uppercase tracking-wider text-white/55">{label}</div>
        <button onClick={copy} className="text-xs text-accent-soft transition hover:text-white">
          {copied ? "Copied ✓" : "Copy"}
        </button>
      </div>
      {subject && (
        <div className="rounded-t-md border-b border-white/5 bg-ink-800 px-3 py-2 text-sm">
          <span className="text-white/45">Subject: </span>
          <span className="text-white/90">{subject}</span>
        </div>
      )}
      <pre
        className={`whitespace-pre-wrap break-words bg-ink-800 p-3 text-sm leading-relaxed text-white/85 ${
          subject ? "rounded-b-md" : "rounded-md"
        }`}
      >
{body}
      </pre>
    </div>
  );
}

function Spinner() {
  return (
    <span className="inline-block h-3 w-3 animate-spin rounded-full border-2 border-white/30 border-t-white" />
  );
}
