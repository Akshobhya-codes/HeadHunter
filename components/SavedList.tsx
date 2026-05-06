"use client";

import { useState } from "react";
import type { StoredJob } from "@/lib/types";
import JobCard from "./JobCard";
import JobDrawer from "./JobDrawer";
import OutreachModal from "./OutreachModal";

export default function SavedList({ initialJobs }: { initialJobs: StoredJob[] }) {
  const [jobs, setJobs] = useState<StoredJob[]>(initialJobs);
  const [active, setActive] = useState<StoredJob | null>(null);
  const [outreachJob, setOutreachJob] = useState<StoredJob | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);

  function update(j: StoredJob) {
    setJobs((all) => {
      const next = all.map((x) => (x.id === j.id ? j : x));
      return j.saved ? next : next.filter((x) => x.id !== j.id);
    });
    setActive((cur) => (cur && cur.id === j.id ? (j.saved ? j : null) : cur));
    setOutreachJob((cur) => (cur && cur.id === j.id ? j : cur));
  }

  async function patch(job: StoredJob, body: Record<string, unknown>) {
    setSavingId(job.id);
    try {
      const res = await fetch(`/api/jobs/${job.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (data.job) update(data.job);
    } finally {
      setSavingId(null);
    }
  }

  if (jobs.length === 0) {
    return (
      <div className="panel grid place-items-center p-12 text-center">
        <div className="text-3xl">★</div>
        <h3 className="mt-3 text-base font-semibold">No saved roles yet</h3>
        <p className="mt-1 max-w-md text-sm text-white/55">
          Open any role in chat and save it to add it to your shortlist.
        </p>
      </div>
    );
  }

  return (
    <>
      <div className="grid gap-3">
        {jobs.map((job) => (
          <JobCard
            key={job.id}
            job={job}
            onView={() => setActive(job)}
            onSave={() => patch(job, { saved: !job.saved })}
            onApplied={() => patch(job, { applied: !job.applied })}
            onOutreach={() => setOutreachJob(job)}
            saving={savingId === job.id}
          />
        ))}
      </div>
      <JobDrawer
        job={active}
        onClose={() => setActive(null)}
        onUpdate={update}
        onOpenOutreach={(j) => {
          setActive(null);
          setOutreachJob(j);
        }}
      />
      <OutreachModal job={outreachJob} onClose={() => setOutreachJob(null)} onUpdate={update} />
    </>
  );
}
