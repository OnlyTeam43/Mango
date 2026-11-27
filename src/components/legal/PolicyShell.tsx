import React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { MangoLogo } from "@/components/ui/MangoLogo";
import { ThemeToggle } from "@/components/ui/ThemeToggle";

interface PolicyShellProps {
  title: string;
  updatedAt: string;
  children: React.ReactNode;
}

const POLICY_LINKS = [
  { href: "/privacy", label: "Privacy Policy" },
  { href: "/terms", label: "Terms & Conditions" },
  { href: "/refund", label: "Refund & Cancellation" },
  { href: "/shipping", label: "Digital Delivery" },
  { href: "/contact", label: "Contact Us" },
] as const;

export function PolicyShell({ title, updatedAt, children }: PolicyShellProps) {
  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-glass)] backdrop-blur-2xl">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Link href="/" className="rounded-full py-1">
              <MangoLogo size="sm" />
            </Link>
            <Link
              href="/workspace"
              className="hidden items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] sm:inline-flex"
            >
              <ArrowLeft className="h-3 w-3" aria-hidden="true" />
              <span>Workspace</span>
            </Link>
          </div>
          <ThemeToggle variant="compact" />
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
        <div className="rounded-[28px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-bento)] sm:p-10">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#FF9F0A]">
            Mango People · Legal &amp; Policies
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-[-0.03em] text-[var(--text-primary)] sm:text-4xl">
            {title}
          </h1>
          <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
            Last updated: {updatedAt}
          </p>

          <div className="mt-8 space-y-6 text-sm leading-relaxed text-[var(--text-secondary)]">
            {children}
          </div>
        </div>
      </main>

      <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-8">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-4 px-4 text-xs text-[var(--text-secondary)] sm:px-6">
          <span>Mango People Workspace</span>
          <div className="flex flex-wrap gap-4">
            {POLICY_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="font-medium transition hover:text-[var(--text-primary)]"
              >
                {item.label}
              </Link>
            ))}
          </div>
        </div>
      </footer>
    </div>
  );
}
