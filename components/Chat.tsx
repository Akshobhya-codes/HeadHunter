"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { ChatAttachment, ChatMessage, Conversation, StoredJob, UserProfile } from "@/lib/types";
import JobCard from "./JobCard";
import JobDrawer from "./JobDrawer";
import OutreachModal from "./OutreachModal";
import RecruitersInline from "./RecruitersInline";

const SUGGESTIONS = [
  "Find me senior product engineering roles at Series A AI startups",
  "Show fully remote staff infra roles, comp at least $220k",
  "Find recruiters at Anthropic and draft a cold email",
  "Compare the top 2 jobs you've shown me",
  "What companies are hiring right now in dev tools?",
];

interface Props {
  profile: UserProfile;
  initialConversation?: Conversation | null;
}

export default function Chat({ profile, initialConversation }: Props) {
  const [conv, setConv] = useState<Conversation | null>(initialConversation ?? null);
  const [pendingUser, setPendingUser] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeJob, setActiveJob] = useState<StoredJob | null>(null);
  const [outreachJob, setOutreachJob] = useState<StoredJob | null>(null);
  const scroller = useRef<HTMLDivElement>(null);

  const messages: ChatMessage[] = useMemo(() => conv?.messages ?? [], [conv]);

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  }, [messages.length, sending]);

  async function send(text: string) {
    if (!text.trim() || sending) return;
    setSending(true);
    setError(null);
    setPendingUser(text);
    setInput("");
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ conversationId: conv?.id, message: text }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || "Chat failed");
      }
      const data = await res.json();
      setConv(data.conversation);
    } catch (e: any) {
      setError(e.message || "Could not send message");
    } finally {
      setSending(false);
      setPendingUser(null);
    }
  }

  function handleJobUpdate(job: StoredJob) {
    setConv((c) => {
      if (!c) return c;
      const next = { ...c, messages: c.messages.map((m) => ({ ...m, attachments: replaceJobInAttachments(m.attachments, job) })) };
      return next;
    });
    setActiveJob((cur) => (cur && cur.id === job.id ? job : cur));
    setOutreachJob((cur) => (cur && cur.id === job.id ? job : cur));
  }

  async function toggleSave(job: StoredJob) {
    const res = await fetch(`/api/jobs/${job.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ saved: !job.saved }),
    });
    const data = await res.json();
    if (data.job) handleJobUpdate(data.job);
  }
  async function toggleApplied(job: StoredJob) {
    const res = await fetch(`/api/jobs/${job.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ applied: !job.applied }),
    });
    const data = await res.json();
    if (data.job) handleJobUpdate(data.job);
  }

  return (
    <div className="flex h-full flex-col">
      <div ref={scroller} className="scrollbar-none flex-1 overflow-y-auto px-6 py-10 md:px-10">
        <div className="mx-auto max-w-3xl space-y-6">
          {messages.length === 0 && !pendingUser ? (
            <Welcome profile={profile} onPick={send} />
          ) : (
            <>
              {messages.map((m) => (
                <MessageBubble
                  key={m.id}
                  message={m}
                  onView={(j) => setActiveJob(j)}
                  onSave={toggleSave}
                  onOutreach={(j) => setOutreachJob(j)}
                  onApplied={toggleApplied}
                />
              ))}
              {pendingUser && (
                <UserMessage content={pendingUser} pending />
              )}
              {sending && <AgentThinking />}
            </>
          )}
          {error && (
            <div className="rounded-lg border border-signal-red/30 bg-signal-red/10 px-3 py-2 text-sm text-signal-red">
              {error}
            </div>
          )}
        </div>
      </div>

      <div className="border-t border-white/[0.05] bg-ink-950/70 px-6 py-4 backdrop-blur-xl md:px-10">
        <div className="mx-auto max-w-3xl">
          <ChatInput
            value={input}
            onChange={setInput}
            onSend={() => send(input)}
            disabled={sending}
          />
          {messages.length === 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {SUGGESTIONS.slice(0, 3).map((s) => (
                <button
                  key={s}
                  onClick={() => send(s)}
                  disabled={sending}
                  className="chip text-[11px] hover:border-accent/30 hover:text-white"
                >
                  {s}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <JobDrawer
        job={activeJob}
        onClose={() => setActiveJob(null)}
        onUpdate={handleJobUpdate}
        onOpenOutreach={(j) => {
          setActiveJob(null);
          setOutreachJob(j);
        }}
      />
      <OutreachModal job={outreachJob} onClose={() => setOutreachJob(null)} onUpdate={handleJobUpdate} />
    </div>
  );
}

function Welcome({ profile, onPick }: { profile: UserProfile; onPick: (s: string) => void }) {
  return (
    <div className="animate-fade-up py-12 text-center">
      <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-gradient-to-br from-accent to-accent-glow">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="11" cy="11" r="7" />
          <path d="M21 21l-5-5" />
        </svg>
      </div>
      <h1 className="mt-5 font-display text-3xl font-semibold tracking-tightest md:text-4xl">
        Hey {profile.name?.split(" ")[0] || "there"} — what should we hunt today?
      </h1>
      <p className="mt-2 text-sm text-white/55">
        Ask in plain English. I can search live job sources, surface recruiters, draft outreach, and answer
        questions about anything you've seen.
      </p>
      <div className="mx-auto mt-7 grid max-w-xl gap-2">
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            onClick={() => onPick(s)}
            className="group flex items-center justify-between gap-3 rounded-xl border border-white/[0.05] bg-white/[0.02] px-4 py-3 text-left text-sm text-white/75 transition hover:border-accent/30 hover:bg-white/[0.04] hover:text-white"
          >
            <span>{s}</span>
            <span className="text-white/30 transition group-hover:translate-x-0.5 group-hover:text-accent-soft">
              →
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

function MessageBubble({
  message,
  onView,
  onSave,
  onOutreach,
  onApplied,
}: {
  message: ChatMessage;
  onView: (job: StoredJob) => void;
  onSave: (job: StoredJob) => void;
  onOutreach: (job: StoredJob) => void;
  onApplied: (job: StoredJob) => void;
}) {
  if (message.role === "user") return <UserMessage content={message.content} />;
  return (
    <div className="animate-fade-up flex items-start gap-3">
      <div className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-gradient-to-br from-accent to-accent-glow text-[11px] font-bold">
        H
      </div>
      <div className="min-w-0 flex-1">
        {message.toolName && (
          <div className="mb-2 flex items-center gap-2 text-[11px] uppercase tracking-[0.2em] text-accent-soft">
            <span className="inline-block h-1 w-1 rounded-full bg-accent-soft" />
            Used tool · {prettyTool(message.toolName)}
          </div>
        )}
        <div className="prose-invert text-sm leading-relaxed text-white/85">
          <Markdownish text={message.content} />
        </div>
        {(message.attachments ?? []).map((a, i) => (
          <div key={i} className="mt-4">
            <AttachmentRenderer attachment={a} onView={onView} onSave={onSave} onOutreach={onOutreach} onApplied={onApplied} />
          </div>
        ))}
      </div>
    </div>
  );
}

function UserMessage({ content, pending }: { content: string; pending?: boolean }) {
  return (
    <div className="flex justify-end">
      <div className={`max-w-[80%] rounded-2xl rounded-tr-sm border border-white/[0.06] bg-white/[0.05] px-4 py-2.5 text-sm ${pending ? "opacity-60" : ""}`}>
        {content}
      </div>
    </div>
  );
}

function AgentThinking() {
  return (
    <div className="flex items-center gap-3">
      <div className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-gradient-to-br from-accent to-accent-glow text-[11px] font-bold">
        H
      </div>
      <div className="flex items-center gap-1.5 text-sm text-white/55">
        <span className="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-accent" />
        <span className="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-accent [animation-delay:0.15s]" />
        <span className="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-accent [animation-delay:0.3s]" />
        <span className="ml-2 text-xs">working…</span>
      </div>
    </div>
  );
}

function AttachmentRenderer({
  attachment,
  onView,
  onSave,
  onOutreach,
  onApplied,
}: {
  attachment: ChatAttachment;
  onView: (job: StoredJob) => void;
  onSave: (job: StoredJob) => void;
  onOutreach: (job: StoredJob) => void;
  onApplied: (job: StoredJob) => void;
}) {
  if (attachment.kind === "jobs") {
    const jobs: StoredJob[] = attachment.payload?.jobs ?? [];
    if (!jobs.length) return null;
    return (
      <div className="grid gap-2.5">
        {jobs.map((job) => (
          <JobCard
            key={job.id}
            job={job}
            compact
            onView={() => onView(job)}
            onSave={() => onSave(job)}
            onOutreach={() => onOutreach(job)}
            onApplied={() => onApplied(job)}
          />
        ))}
      </div>
    );
  }
  if (attachment.kind === "recruiters") {
    return (
      <RecruitersInline
        company={attachment.payload?.company || ""}
        contacts={attachment.payload?.contacts || []}
      />
    );
  }
  if (attachment.kind === "outreach") {
    const o = attachment.payload?.outreach;
    if (!o) return null;
    return (
      <div className="panel p-4 text-sm">
        <div className="mb-1 text-xs uppercase tracking-[0.18em] text-accent-soft">Drafts ready</div>
        <div className="text-white/85">
          Cold email · LinkedIn DM · Recruiter note · Follow-up — open the job to review and send.
        </div>
      </div>
    );
  }
  return null;
}

function ChatInput({
  value,
  onChange,
  onSend,
  disabled,
}: {
  value: string;
  onChange: (v: string) => void;
  onSend: () => void;
  disabled?: boolean;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const ta = ref.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = Math.min(180, ta.scrollHeight) + "px";
  }, [value]);
  return (
    <div className="glass relative flex items-end gap-2 p-2">
      <textarea
        ref={ref}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            onSend();
          }
        }}
        rows={1}
        placeholder="Ask Headhunter to find roles, surface recruiters, draft outreach…"
        className="max-h-[180px] flex-1 resize-none bg-transparent px-3 py-2 text-sm placeholder:text-white/30 focus:outline-none"
      />
      <button
        onClick={onSend}
        disabled={disabled || !value.trim()}
        className="btn-primary h-9 px-4 text-xs disabled:opacity-40"
      >
        {disabled ? "…" : "Send"}
      </button>
    </div>
  );
}

function Markdownish({ text }: { text: string }) {
  // Lightweight rendering: paragraphs, line breaks, **bold**, `code`, lists.
  const lines = text.split("\n");
  return (
    <div className="space-y-2">
      {lines.map((line, i) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={i} className="h-1" />;
        if (/^[-*]\s+/.test(trimmed)) {
          return (
            <div key={i} className="flex gap-2 pl-2">
              <span className="mt-1.5 inline-block h-1 w-1 shrink-0 rounded-full bg-white/40" />
              <span dangerouslySetInnerHTML={{ __html: inline(trimmed.replace(/^[-*]\s+/, "")) }} />
            </div>
          );
        }
        if (/^\d+\.\s+/.test(trimmed)) {
          return (
            <div key={i} className="flex gap-2 pl-2">
              <span className="text-white/40">{trimmed.match(/^\d+/)?.[0]}.</span>
              <span dangerouslySetInnerHTML={{ __html: inline(trimmed.replace(/^\d+\.\s+/, "")) }} />
            </div>
          );
        }
        return <p key={i} dangerouslySetInnerHTML={{ __html: inline(trimmed) }} />;
      })}
    </div>
  );
}

function inline(s: string): string {
  return escapeHtml(s)
    .replace(/`([^`]+)`/g, '<code class="rounded bg-white/[0.06] px-1.5 py-0.5 text-[12px]">$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong class="text-white">$1</strong>');
}
function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function prettyTool(name: string): string {
  switch (name) {
    case "search_jobs":
      return "scanning live job sources";
    case "find_recruiters":
      return "finding recruiters";
    case "generate_outreach":
      return "drafting outreach";
    case "save_job":
      return "saving to shortlist";
    case "mark_applied":
      return "marking applied";
    case "get_shortlist":
      return "reading your shortlist";
    default:
      return name;
  }
}

function replaceJobInAttachments(atts: ChatAttachment[] | undefined, job: StoredJob): ChatAttachment[] | undefined {
  if (!atts) return atts;
  return atts.map((a) => {
    if (a.kind !== "jobs") return a;
    const jobs: StoredJob[] = a.payload?.jobs ?? [];
    return {
      ...a,
      payload: { ...a.payload, jobs: jobs.map((j) => (j.id === job.id ? { ...j, ...job } : j)) },
    };
  });
}
