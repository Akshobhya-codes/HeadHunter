import Link from "next/link";
import { stackServerApp } from "@/stack";
import { profileStore } from "@/lib/storage";

export default async function LandingPage() {
  const user = await stackServerApp.getUser();
  const profile = user ? await profileStore.get(user.id) : null;
  const cta =
    user
      ? profile && profile.targetRoles.length > 0
        ? "/chat"
        : "/onboarding"
      : "/handler/sign-up";
  const ctaLabel = user ? "Open my Headhunter →" : "Get started →";

  return (
    <main className="relative overflow-hidden">

      {/* Top nav */}
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <div className="flex items-center gap-2">
          <Logo />
          <span className="font-display text-sm font-semibold tracking-wide">Headhunter</span>
        </div>
        <nav className="hidden gap-7 text-sm text-white/65 md:flex">
          <a href="#how" className="transition hover:text-white">How it works</a>
          <a href="#sources" className="transition hover:text-white">Live data</a>
          <a href="#agent" className="transition hover:text-white">The agent</a>
          <a href="#outreach" className="transition hover:text-white">Outreach</a>
        </nav>
        <div className="flex items-center gap-2">
          {!user && (
            <Link href="/handler/sign-in" className="text-sm text-white/65 transition hover:text-white">
              Sign in
            </Link>
          )}
          <Link href={cta} className="btn-primary text-sm">
            {ctaLabel}
          </Link>
        </div>
      </header>

      {/* Hero */}
      <section className="mx-auto max-w-6xl px-6 pb-20 pt-12 md:pt-20">
        <div className="flex flex-col items-start gap-6">
          <span className="chip-accent">Your private AI recruiter</span>
          <h1 className="display-h1 text-white">
            Your AI headhunter for
            <br />
            <span className="text-accent-soft">hidden-fit jobs.</span>
          </h1>
          <p className="max-w-2xl text-pretty text-base text-white/70 md:text-lg">
            Headhunter scans live job sources, ranks opportunities around your goals, and drafts personalized
            outreach so you can apply smarter.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Link href={cta} className="btn-primary text-base">
              {ctaLabel}
            </Link>
            <a href="#how" className="btn-outline text-base">See how it works</a>
          </div>
          <div className="flex items-center gap-4 text-xs text-white/40">
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-accent-mint" />
              Live Apify scraping
            </span>
            <span>·</span>
            <span>OpenAI ranking</span>
            <span>·</span>
            <span>Recruiter discovery</span>
          </div>
        </div>

        {/* Hero preview card */}
        <div className="mt-14 animate-fade-up">
          <ChatPreview />
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="mx-auto max-w-6xl px-6 py-20">
        <div className="mb-10 flex items-end justify-between gap-6">
          <div>
            <span className="eyebrow">How it works</span>
            <h2 className="display-h2 mt-2">A recruiter that actually knows you.</h2>
          </div>
          <p className="hidden max-w-md text-sm text-white/55 md:block">
            Tell Headhunter who you are once. Then chat with it like a senior recruiter on your team — find roles,
            surface contacts, draft outreach, ask follow-ups.
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-4">
          <Step n="01" title="Pick your context" body="Archetype, target roles, industries, stages, locations, comp floor — quick visual picker." />
          <Step n="02" title="Chat with your agent" body="Tell it what you want. It uses your profile + tools to do real work, not just chat." />
          <Step n="03" title="Live ranked results" body="Fit scores, match reasons, and concerns from a strict-JSON ranking agent. No hype." />
          <Step n="04" title="Outreach that lands" body="Find recruiters, draft cold email + DM + recruiter note + follow-up. Mark applied." />
        </div>
      </section>

      {/* Live sources */}
      <section id="sources" className="mx-auto max-w-6xl px-6 py-20">
        <div className="glass p-8 md:p-10">
          <span className="eyebrow">Live data</span>
          <h3 className="mt-2 font-display text-2xl font-semibold tracking-tight">
            Pluggable Apify Actor system
          </h3>
          <p className="mt-2 max-w-2xl text-white/65">
            Headhunter ships with adapters for the most common job-scraping Actors and normalizes every output into
            one Job schema. Adding a new Actor is one adapter function.
          </p>
          <div className="mt-6 grid gap-2 md:grid-cols-3">
            {[
              { name: "LinkedIn Jobs", note: "Active" },
              { name: "Indeed", note: "Active" },
              { name: "Glassdoor", note: "Active" },
              { name: "Google Jobs", note: "Active" },
              { name: "Multi-source aggregator", note: "Pluggable" },
              { name: "Company careers crawler", note: "Pluggable" },
            ].map((s) => (
              <div
                key={s.name}
                className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-3"
              >
                <span className="text-sm">{s.name}</span>
                <span className="text-[11px] uppercase tracking-[0.18em] text-white/45">{s.note}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* The agent */}
      <section id="agent" className="mx-auto max-w-6xl px-6 py-20">
        <div className="grid gap-6 md:grid-cols-2">
          <div className="glass p-8">
            <span className="chip-accent">AI ranking</span>
            <h3 className="mt-3 font-display text-xl font-semibold">Honest fit scores, with reasoning</h3>
            <ul className="mt-4 space-y-2 text-sm text-white/75">
              <li>• Score 0–100 with category: weak, possible, strong, excellent.</li>
              <li>• 2–4 specific match reasons referencing your profile.</li>
              <li>• Real concerns and missing skills, no hype.</li>
              <li>• Suggested next step per opportunity.</li>
              <li>• Never invents salary, visa, or recruiter facts — says "unknown" when unstated.</li>
            </ul>
          </div>
          <div className="glass p-8">
            <span className="chip-mint">Tool-using agent</span>
            <h3 className="mt-3 font-display text-xl font-semibold">A real assistant, not a wrapper</h3>
            <ul className="mt-4 space-y-2 text-sm text-white/75">
              <li>• Calls tools to search jobs, find recruiters, draft outreach, save and apply.</li>
              <li>• Takes follow-up questions about anything you've seen.</li>
              <li>• Uses your profile + resume as ground truth.</li>
              <li>• Strict-JSON tool contracts — no malformed output.</li>
              <li>• Can be redirected mid-conversation (e.g. "actually focus on Series A only").</li>
            </ul>
          </div>
        </div>
      </section>

      {/* Outreach */}
      <section id="outreach" className="mx-auto max-w-6xl px-6 py-20">
        <div className="grid gap-6 md:grid-cols-[1.1fr_0.9fr]">
          <div className="glass p-8">
            <span className="eyebrow">Outreach</span>
            <h3 className="mt-2 font-display text-2xl font-semibold tracking-tight">
              Four messages, drafted from real context.
            </h3>
            <p className="mt-2 text-sm text-white/65">
              Headhunter can find a real recruiter or hiring manager at the company, then draft outreach that
              references the role, your skills, and (optionally) any company research you paste in.
            </p>
            <ul className="mt-5 grid gap-2 text-sm text-white/75">
              <li className="flex items-center gap-2">
                <Tick /> Cold email — 5–8 short lines, soft ask
              </li>
              <li className="flex items-center gap-2">
                <Tick /> LinkedIn DM — under 600 characters
              </li>
              <li className="flex items-center gap-2">
                <Tick /> Recruiter note — for replies and applications
              </li>
              <li className="flex items-center gap-2">
                <Tick /> Follow-up — 5–7 days later, no re-pitch
              </li>
            </ul>
            <p className="mt-5 text-xs text-white/45">
              No fake referrals. No invented recruiter emails. Generic salutations unless a real name is found.
            </p>
          </div>
          <div className="glass p-6">
            <div className="mb-3 flex items-center gap-2">
              <div className="grid h-7 w-7 place-items-center rounded-full bg-gradient-to-br from-accent to-accent-glow text-[11px] font-bold">
                H
              </div>
              <div className="text-xs uppercase tracking-[0.2em] text-accent-soft">Cold email · preview</div>
            </div>
            <div className="rounded-lg border border-white/[0.06] bg-ink-900/60 px-3 py-2 text-sm">
              <span className="text-white/45">Subject: </span>
              <span className="text-white/90">Senior product engineer — interested in Linear's editor team</span>
            </div>
            <pre className="mt-2 whitespace-pre-wrap rounded-lg border border-white/[0.06] bg-ink-900/60 p-3 text-sm leading-relaxed text-white/85">
{`Hi Linear team,

Saw the senior product engineer opening on the editor team — the rich-text
infra problem space is exactly what I want to spend the next two years on.
I've shipped three production CRDT editors (TypeScript, Yjs, Postgres) and
my last team's collab latency is on the docs you linked.

Would you be open to a 15-minute chat next week?

Thanks,
Alex`}
            </pre>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-6xl px-6 pb-24 pt-12">
        <div className="glass-strong p-10 text-center md:p-14">
          <span className="eyebrow">Stop scrolling. Start hunting.</span>
          <h2 className="display-h2 mx-auto mt-2 max-w-2xl">
            Your private recruiter is one prompt away.
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-white/65">
            5-step picker. Then talk to it like a person. It uses tools to do real work — not just suggest.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link href={cta} className="btn-primary text-base">
              {ctaLabel}
            </Link>
            {!user && (
              <Link href="/handler/sign-in" className="btn-outline text-base">
                Sign in
              </Link>
            )}
          </div>
        </div>
      </section>

      <footer className="mx-auto max-w-6xl px-6 pb-12 pt-4 text-sm text-white/40">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Logo />
            <span>Headhunter</span>
          </div>
          <div>Apify · OpenAI · Stack Auth · Serper.dev</div>
        </div>
      </footer>
    </main>
  );
}

function Step({ n, title, body }: { n: string; title: string; body: string }) {
  return (
    <div className="glass p-6 transition hover:border-accent/30">
      <div className="font-mono text-[11px] uppercase tracking-[0.2em] text-accent-soft">{n}</div>
      <div className="mt-2 text-base font-semibold tracking-tight">{title}</div>
      <p className="mt-2 text-sm text-white/65">{body}</p>
    </div>
  );
}

function Tick() {
  return (
    <span className="grid h-4 w-4 place-items-center rounded-full bg-accent-mint/20 text-[10px] text-accent-mint">
      ✓
    </span>
  );
}

function Logo() {
  return (
    <div className="grid h-7 w-7 place-items-center rounded-md bg-gradient-to-br from-accent to-accent-glow">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="11" cy="11" r="7" />
        <path d="M21 21l-5-5" />
      </svg>
    </div>
  );
}

function ChatPreview() {
  return (
    <div className="glass-strong relative overflow-hidden p-3 md:p-4">
      <div className="flex items-center gap-2 px-3 py-2">
        <div className="flex gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-white/20" />
          <span className="h-2.5 w-2.5 rounded-full bg-white/20" />
          <span className="h-2.5 w-2.5 rounded-full bg-white/20" />
        </div>
        <div className="ml-3 text-xs text-white/40">headhunter / chat</div>
        <div className="ml-auto flex items-center gap-1.5 text-[11px] text-white/45">
          <span className="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-accent-mint" />
          live
        </div>
      </div>
      <div className="grid gap-3 rounded-xl border border-white/[0.06] bg-ink-925/60 p-5 md:p-6">
        <div className="flex justify-end">
          <div className="max-w-[80%] rounded-2xl rounded-tr-sm border border-white/[0.06] bg-white/[0.05] px-4 py-2.5 text-sm">
            Find me senior product engineering roles at Series A AI startups, remote.
          </div>
        </div>
        <div className="flex items-start gap-3">
          <div className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-gradient-to-br from-accent to-accent-glow text-[11px] font-bold">
            H
          </div>
          <div className="flex-1">
            <div className="mb-1.5 text-[11px] uppercase tracking-[0.2em] text-accent-soft">
              Used tool · scanning live job sources
            </div>
            <div className="text-sm text-white/85">
              Found 12 ranked roles across LinkedIn, Indeed, and Google Jobs. Top 3:
            </div>
            <div className="mt-3 grid gap-2">
              {[
                { score: 92, cat: "excellent", title: "Founding AI Engineer", co: "Lattice Labs", chip: "Series A" },
                { score: 87, cat: "excellent", title: "Senior Product Engineer", co: "Norther", chip: "Remote" },
                { score: 78, cat: "strong", title: "Staff ML Engineer, Search", co: "Helix Health", chip: "Hybrid" },
              ].map((j) => (
                <div
                  key={j.title}
                  className="flex items-center gap-3 rounded-lg border border-white/[0.06] bg-white/[0.02] p-3"
                >
                  <div className="grid h-10 w-10 place-items-center rounded-full bg-white/[0.05]">
                    <span className="text-sm font-semibold">{j.score}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold">{j.title}</div>
                    <div className="truncate text-xs text-white/55">{j.co}</div>
                  </div>
                  <span className="chip">{j.chip}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
