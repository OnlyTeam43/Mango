"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, KeyRound, ShieldCheck, Users } from "lucide-react";
import { motion } from "motion/react";
import { BRAND, UPCOMING_MODULES } from "@/config/brand";
import { MangoLogo } from "@/components/ui/MangoLogo";
import { PillLink } from "@/components/ui/PillButton";
import type { UpcomingModule } from "@/types/workspace";

interface PrivacyAndFooterProps {
  onSelectModule: (mod: UpcomingModule) => void;
  onOpenSignIn: () => void;
}

export function PrivacyAndFooter({
  onSelectModule,
  onOpenSignIn,
}: PrivacyAndFooterProps) {
  return (
    <>
      {/* Obsidian Dark Privacy & SaaS-Ready Section */}
      <section
        id="privacy"
        className="relative overflow-hidden bg-[#0B0B0F] py-24 text-[#F5F5F7] sm:py-32"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-1/2 h-[420px] w-[760px] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-20 blur-[120px]"
          style={{
            background:
              "radial-gradient(circle, #FF9F0A 0%, #FF6B4A 45%, #AF52DE 85%, transparent 100%)",
          }}
        />

        <div className="relative mx-auto max-w-6xl px-4 sm:px-6">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.5 }}
            className="mx-auto max-w-3xl text-center"
          >
            <p className="text-sm font-semibold tracking-wider text-[#FFB340] uppercase">
              Privacy First
            </p>
            <h2 className="mt-3 text-3xl font-semibold tracking-[-0.03em] text-white sm:text-5xl">
              Private to your circle.{" "}
              <span className="mango-text-gradient">Ready for scale.</span>
            </h2>
            <p className="mt-4 text-lg leading-relaxed text-[#A1A1A6] sm:text-xl">
              Built for close friends today, backed by multi-workspace Row Level Security.
            </p>
          </motion.div>

          <div className="mt-14 grid grid-cols-1 gap-5 md:grid-cols-3">
            {[
              {
                icon: ShieldCheck,
                title: "Strict Row Level Security",
                body: "Every workspace, channel, project, and document is isolated at the database level so private circles stay strictly private.",
                color: "#FF9F0A",
              },
              {
                icon: Users,
                title: "Invite-Only Circles",
                body: "Expiring, revocable invite links and clean role permissions (owner, admin, member, guest) keep shared spaces intentional.",
                color: "#FF6B4A",
              },
              {
                icon: KeyRound,
                title: "Zero Forced Cloud Lock-In",
                body: "Try the Workspace & Directory right in your browser today—connect Supabase only when you are ready to sync with friends.",
                color: "#FF375F",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-[24px] border border-white/10 bg-[#15151A]/90 p-6 backdrop-blur-xl"
                >
                  <span
                    className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-white/8"
                    style={{ color: item.color }}
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h3 className="mt-4 text-lg font-semibold text-white">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#A1A1A6]">
                    {item.body}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Roadmap anchor strip */}
          <div
            id="roadmap"
            className="mt-14 rounded-[28px] border border-white/10 bg-white/[0.04] p-6 backdrop-blur-xl sm:p-8"
          >
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <h3 className="text-xl font-semibold text-white">
                  Explore what arrives next
                </h3>
                <p className="mt-1 text-sm text-[#A1A1A6]">
                  Click any upcoming module to inspect its planned workflow.
                </p>
              </div>
              <PillLink href="/workspace" variant="mango" size="md">
                <span>Launch Workspace</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </PillLink>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {UPCOMING_MODULES.map((mod) => (
                <button
                  key={mod.id}
                  type="button"
                  onClick={() => onSelectModule(mod)}
                  className="group flex items-center justify-between rounded-2xl border border-white/10 bg-[#15151A]/80 px-4 py-3.5 text-left transition hover:border-white/25 hover:bg-white/10"
                >
                  <div>
                    <p className="text-sm font-medium text-white">
                      {mod.title}
                    </p>
                    <p className="mt-0.5 text-xs text-[#A1A1A6]">
                      {mod.eta} &middot; {mod.badge}
                    </p>
                  </div>
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full transition-transform group-hover:scale-125"
                    style={{ backgroundColor: mod.accentColor }}
                  />
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Minimal Apple-Style Footer */}
      <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-12">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-8 px-4 sm:flex-row sm:items-center sm:px-6">
          <div>
            <MangoLogo size="sm" />
            <p className="mt-2 text-xs text-[var(--text-secondary)]">
              {BRAND.tagline} &middot; Private workspace &amp; directory platform.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-[var(--text-secondary)]">
            <Link
              href="/workspace"
              className="transition-colors hover:text-[var(--text-primary)]"
            >
              Open Workspace
            </Link>
            <Link
              href="/privacy"
              className="transition-colors hover:text-[var(--text-primary)]"
            >
              Privacy
            </Link>
            <Link
              href="/terms"
              className="transition-colors hover:text-[var(--text-primary)]"
            >
              Terms
            </Link>
            <Link
              href="/refund"
              className="transition-colors hover:text-[var(--text-primary)]"
            >
              Refunds
            </Link>
            <Link
              href="/shipping"
              className="transition-colors hover:text-[var(--text-primary)]"
            >
              Delivery
            </Link>
            <Link
              href="/contact"
              className="transition-colors hover:text-[var(--text-primary)]"
            >
              Contact
            </Link>
            <button
              type="button"
              onClick={onOpenSignIn}
              className="transition-colors hover:text-[var(--text-primary)]"
            >
              Sign In
            </button>
          </div>
        </div>
      </footer>
    </>
  );
}
