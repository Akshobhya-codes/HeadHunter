"use client";

import { useState } from "react";
import type { StoredJob } from "@/lib/types";
import JobDrawer from "./JobDrawer";
import JobCard from "./JobCard";
import OutreachModal from "./OutreachModal";

export default function JobDetailClient({ initial }: { initial: StoredJob }) {
  const [job, setJob] = useState<StoredJob>(initial);
  const [drawerOpen, setDrawerOpen] = useState(true);
  const [outreachOpen, setOutreachOpen] = useState(false);
  const [savingId, setSavingId] = useState<string | null>(null);

  async function patch(body: Record<string, unknown>) {
    setSavingId(job.id);
    try {
      const res = await fetch(`/api/jobs/${job.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (data.job) setJob(data.job);
    } finally {
      setSavingId(null);
    }
  }

  return (
    <div>
      <JobCard
        job={job}
        onView={() => setDrawerOpen(true)}
        onSave={() => patch({ saved: !job.saved })}
        onApplied={() => patch({ applied: !job.applied })}
        onOutreach={() => setOutreachOpen(true)}
        saving={savingId === job.id}
      />
      <JobDrawer
        job={drawerOpen ? job : null}
        onClose={() => setDrawerOpen(false)}
        onUpdate={setJob}
        onOpenOutreach={() => {
          setDrawerOpen(false);
          setOutreachOpen(true);
        }}
      />
      <OutreachModal
        job={outreachOpen ? job : null}
        onClose={() => setOutreachOpen(false)}
        onUpdate={setJob}
      />
    </div>
  );
}
