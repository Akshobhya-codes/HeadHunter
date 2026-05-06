"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useUser } from "@stackframe/stack";

export default function Sidebar({ email, name }: { email?: string; name?: string }) {
  const pathname = usePathname();
  const user = useUser();

  const items = [
    { href: "/chat", label: "Chat", icon: <IconChat /> },
    { href: "/saved", label: "Shortlist", icon: <IconStar /> },
    { href: "/profile", label: "Profile", icon: <IconUser /> },
  ];

  function isActive(href: string) {
    return pathname === href || pathname.startsWith(href + "/");
  }

  return (
    <aside className="flex h-screen w-[240px] shrink-0 flex-col border-r border-white/[0.06] bg-ink-950">
      <Link href="/chat" className="flex items-center gap-2.5 px-5 py-5">
        <div className="grid h-7 w-7 place-items-center rounded-md bg-accent">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="7" />
            <path d="M21 21l-5-5" />
          </svg>
        </div>
        <span className="text-sm font-semibold tracking-tight">Headhunter</span>
      </Link>

      <nav className="flex-1 px-2.5">
        <ul className="space-y-0.5">
          {items.map((it) => (
            <li key={it.href}>
              <Link
                href={it.href}
                className={`flex items-center gap-3 rounded-md px-3 py-2 text-sm transition ${
                  isActive(it.href)
                    ? "bg-white/[0.06] text-white"
                    : "text-white/60 hover:bg-white/[0.03] hover:text-white"
                }`}
              >
                <span className={isActive(it.href) ? "text-white" : "text-white/40"}>{it.icon}</span>
                {it.label}
              </Link>
            </li>
          ))}
        </ul>

        <div className="mt-6 px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-white/30">
          Account
        </div>
        <Link
          href="/handler/account-settings"
          className="flex items-center gap-3 rounded-md px-3 py-2 text-sm text-white/60 transition hover:bg-white/[0.03] hover:text-white"
        >
          <span className="text-white/40"><IconCog /></span>
          Settings
        </Link>
      </nav>

      <div className="border-t border-white/[0.06] p-3">
        <button
          onClick={() => user?.signOut()}
          className="flex w-full items-center gap-3 rounded-md p-2 text-left transition hover:bg-white/[0.03]"
          title="Sign out"
        >
          <div className="grid h-7 w-7 place-items-center rounded-full bg-white/[0.06] text-[11px] font-semibold">
            {(name || email || "?").charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs font-medium">{name || email?.split("@")[0] || "You"}</div>
            <div className="truncate text-[10px] text-white/40">{email}</div>
          </div>
          <span className="text-[11px] text-white/30">↗</span>
        </button>
      </div>
    </aside>
  );
}

function IconChat() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
    </svg>
  );
}
function IconStar() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 2v20M2 12h20" />
    </svg>
  );
}
function IconUser() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </svg>
  );
}
function IconCog() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  );
}
