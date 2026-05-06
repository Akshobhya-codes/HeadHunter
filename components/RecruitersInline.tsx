"use client";

import { useState } from "react";
import type { RecruiterContact } from "@/lib/types";

export default function RecruitersInline({
  company,
  contacts,
}: {
  company: string;
  contacts: RecruiterContact[];
}) {
  const [copied, setCopied] = useState<string | null>(null);
  function copy(value: string, key: string) {
    navigator.clipboard.writeText(value).then(() => {
      setCopied(key);
      setTimeout(() => setCopied(null), 1500);
    });
  }

  if (!contacts.length) {
    return (
      <div className="panel p-4">
        <div className="text-xs uppercase tracking-[0.18em] text-white/45">No contacts found at {company}</div>
        <p className="mt-1 text-sm text-white/55">
          Either no public LinkedIn profiles match recruiter / hiring-manager titles, or Serper isn't configured
          (<code className="rounded bg-white/[0.05] px-1.5 py-0.5 text-[11px]">SERPER_API_KEY</code>).
        </p>
      </div>
    );
  }

  return (
    <div className="panel p-4">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <div className="text-xs uppercase tracking-[0.18em] text-white/45">Contacts at {company}</div>
          <div className="text-[11px] text-white/40">
            Email addresses are pattern-guessed when a domain is known — verify before sending.
          </div>
        </div>
        <span className="chip">{contacts.length}</span>
      </div>
      <div className="grid gap-2">
        {contacts.map((c, i) => (
          <div key={i} className="flex items-start gap-3 rounded-lg border border-white/[0.05] bg-white/[0.02] p-3">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-accent/40 to-accent-mint/30 text-xs font-semibold">
              {c.name.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <div className="truncate text-sm font-medium">{c.name}</div>
                <span
                  className={`pill ${
                    c.emailConfidence === "verified"
                      ? "border border-accent-mint/30 bg-accent-mint/10 text-accent-mint"
                      : c.emailConfidence === "guessed"
                      ? "border border-signal-amber/30 bg-signal-amber/10 text-signal-amber"
                      : "border border-white/10 bg-white/[0.04] text-white/45"
                  }`}
                >
                  {c.emailConfidence ?? "unknown"}
                </span>
              </div>
              <div className="truncate text-xs text-white/55">{c.title}</div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {c.linkedinUrl && (
                  <a
                    href={c.linkedinUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs text-accent-soft hover:text-white"
                  >
                    LinkedIn ↗
                  </a>
                )}
                {c.email && (
                  <button
                    onClick={() => copy(c.email!, `email-${i}`)}
                    className="text-xs text-accent-soft hover:text-white"
                    title={c.email}
                  >
                    {copied === `email-${i}` ? "Copied ✓" : c.email}
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
