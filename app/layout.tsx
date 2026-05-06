import "./globals.css";
import type { Metadata } from "next";
import { ReactNode } from "react";
import { StackProvider, StackTheme } from "@stackframe/stack";
import { stackServerApp } from "@/stack";

export const metadata: Metadata = {
  title: "Headhunter — your AI headhunter for hidden-fit jobs",
  description:
    "Headhunter scans live job sources, ranks opportunities around your goals, and drafts personalized outreach so you can apply smarter.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">
        <StackProvider app={stackServerApp}>
          <StackTheme>{children}</StackTheme>
        </StackProvider>
      </body>
    </html>
  );
}
