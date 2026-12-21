import React from "react";
import { ArrowLeft, Mail, MessageSquare, ShieldCheck } from "lucide-react";
import { MangoLogo } from "./MangoLogo";
import { Link } from "./RouterLink";
import { ThemeProvider } from "./ThemeProvider";
import { ThemeToggle } from "./ThemeToggle";
import "./landing.css";

const POLICY_LINKS = [
  { href: "/privacy", label: "Privacy Policy" },
  { href: "/terms", label: "Terms & Conditions" },
  { href: "/refund", label: "Refund & Cancellation" },
  { href: "/shipping", label: "Digital Delivery" },
  { href: "/contact", label: "Contact Us" },
];

function PolicyShell({ title, updatedAt, children }) {
  return (
    <ThemeProvider>
      <div className="mango-landing min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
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
    </ThemeProvider>
  );
}

export function PolicyPage({ pathname }) {
  if (pathname === "/privacy") {
    return (
      <PolicyShell title="Privacy Policy" updatedAt="November 27, 2026">
        <section className="space-y-2">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            1. Information We Collect
          </h2>
          <p>
            When you sign in to Mango People using Google OAuth or email, we
            collect your email address, display name, and workspace records you
            choose to create (such as leads, contacts, tasks, and notes).
          </p>
        </section>
        <section className="space-y-2">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            2. Data Isolation &amp; Storage
          </h2>
          <p>
            Workspace data is stored in Supabase Postgres or private Supabase
            Storage scoped to your authenticated user ID, and optional Gemini
            API keys are encrypted on the server.
          </p>
        </section>
        <section className="space-y-2">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            3. Data Deletion &amp; Contact
          </h2>
          <p>
            You may export or request deletion of your account and all workspace
            data at any time by contacting{" "}
            <a
              href="mailto:support@mangopeople.app"
              className="font-medium text-[#FF9F0A] underline"
            >
              support@mangopeople.app
            </a>
            .
          </p>
        </section>
      </PolicyShell>
    );
  }

  if (pathname === "/terms") {
    return (
      <PolicyShell title="Terms & Conditions" updatedAt="November 27, 2026">
        <section className="space-y-2">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            1. Acceptance of Terms
          </h2>
          <p>
            By creating an account or accessing Mango People, you agree to be
            bound by these Terms &amp; Conditions and our Privacy and Refund
            policies.
          </p>
        </section>
        <section className="space-y-2">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            2. Ownership of Your Data
          </h2>
          <p>
            You retain 100% ownership of all leads, contacts, notes, and files
            stored in your Mango workspace.
          </p>
        </section>
      </PolicyShell>
    );
  }

  if (pathname === "/refund") {
    return (
      <PolicyShell
        title="Cancellation & Refund Policy"
        updatedAt="November 27, 2026"
      >
        <section className="space-y-2">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            1. Subscription Cancellations &amp; Refunds
          </h2>
          <p>
            For any billing or cancellation questions, contact{" "}
            <a
              href="mailto:support@mangopeople.app"
              className="font-medium text-[#FF9F0A] underline"
            >
              support@mangopeople.app
            </a>{" "}
            with your account email and payment ID.
          </p>
        </section>
      </PolicyShell>
    );
  }

  if (pathname === "/shipping") {
    return (
      <PolicyShell
        title="Digital Delivery & Service Policy"
        updatedAt="November 27, 2026"
      >
        <section className="space-y-2">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            1. Instant Digital Provisioning
          </h2>
          <p>
            Mango People is a 100% digital cloud Software-as-a-Service (SaaS)
            workspace. No physical goods are shipped or couriered.
          </p>
        </section>
      </PolicyShell>
    );
  }

  return (
    <PolicyShell title="Contact Us" updatedAt="November 27, 2026">
      <p>
        Need help with your Mango People workspace? Reach out using any channel
        below.
      </p>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-5">
          <Mail className="h-5 w-5 text-[#FF9F0A]" aria-hidden="true" />
          <h2 className="mt-3 text-base font-semibold text-[var(--text-primary)]">
            Support Email
          </h2>
          <a
            href="mailto:support@mangopeople.app"
            className="mt-2 inline-block text-sm font-semibold text-[#FF9F0A] underline"
          >
            support@mangopeople.app
          </a>
        </div>
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-5">
          <MessageSquare className="h-5 w-5 text-[#FF6B4A]" aria-hidden="true" />
          <h2 className="mt-3 text-base font-semibold text-[var(--text-primary)]">
            Support Hours
          </h2>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Monday – Saturday, 10:00 AM – 7:00 PM IST.
          </p>
        </div>
      </div>
      <div className="flex items-start gap-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 text-xs">
        <ShieldCheck
          className="mt-0.5 h-4 w-4 shrink-0 text-[#30D158]"
          aria-hidden="true"
        />
        <span>
          Operating Entity: <strong>Mango People Workspace</strong> · Hosted at{" "}
          <span className="font-mono text-[var(--text-primary)]">
            https://mangoleads.vercel.app
          </span>
          .
        </span>
      </div>
    </PolicyShell>
  );
}
