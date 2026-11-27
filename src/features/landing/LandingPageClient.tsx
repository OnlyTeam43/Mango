"use client";

import React, { useState } from "react";
import { ComingSoonModal } from "@/components/ui/ComingSoonModal";
import { PillButton, PillLink } from "@/components/ui/PillButton";
import { BRAND, getUpcomingModuleById } from "@/config/brand";
import type { UpcomingModule, UpcomingModuleId } from "@/types/workspace";
import { BentoShowcase } from "./BentoShowcase";
import { HeroSection } from "./HeroSection";
import { LandingNavbar } from "./LandingNavbar";
import { PrivacyAndFooter } from "./PrivacyAndFooter";
import { AnimatePresence, motion } from "motion/react";
import { KeyRound, X } from "lucide-react";

export function LandingPageClient() {
  const [selectedModule, setSelectedModule] = useState<UpcomingModule | null>(
    null
  );
  const [signInOpen, setSignInOpen] = useState(false);

  const openModuleById = (id: UpcomingModuleId) => {
    const mod = getUpcomingModuleById(id);
    if (mod) setSelectedModule(mod);
  };

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <LandingNavbar onOpenSignIn={() => setSignInOpen(true)} />

      <main>
        <HeroSection onSelectComingSoon={openModuleById} />
        <BentoShowcase onSelectModule={setSelectedModule} />
        <PrivacyAndFooter
          onSelectModule={setSelectedModule}
          onOpenSignIn={() => setSignInOpen(true)}
        />
      </main>

      <ComingSoonModal
        module={selectedModule}
        open={Boolean(selectedModule)}
        onClose={() => setSelectedModule(null)}
        onSelectModule={setSelectedModule}
      />

      {/* Honest Phase 1 Sign-In Preview Modal */}
      <AnimatePresence>
        {signInOpen && (
          <div
            className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center sm:p-6"
            role="dialog"
            aria-modal="true"
            aria-labelledby="signin-preview-title"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSignInOpen(false)}
              className="fixed inset-0 bg-black/45 backdrop-blur-md"
            />
            <motion.div
              initial={{ opacity: 0, y: 20, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.97 }}
              transition={{ type: "spring", stiffness: 360, damping: 30 }}
              className="relative z-10 w-full max-w-md rounded-[28px] border border-[var(--border-glass)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-glass)] sm:p-8"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[#FF9F0A]/15 text-[#FF9F0A]">
                    <KeyRound className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <span className="rounded-full bg-[#FF9F0A]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#FF9F0A] uppercase">
                      Phase 2 · Cloud Sync
                    </span>
                    <h2
                      id="signin-preview-title"
                      className="mt-1 text-xl font-semibold text-[var(--text-primary)]"
                    >
                      Accounts &amp; Friend Invites
                    </h2>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSignInOpen(false)}
                  aria-label="Close sign-in preview"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <p className="mt-4 text-sm leading-relaxed text-[var(--text-secondary)]">
                In Phase 1, you can jump directly into{" "}
                <strong className="text-[var(--text-primary)]">
                  {BRAND.name} Workspace
                </strong>{" "}
                with zero login—your Directory and Home Bento notes save
                automatically in your browser.
              </p>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                Supabase Email, Google Sign-In, and private friend invite links
                unlock in Phase 2 using the schema already prepared in{" "}
                <code className="rounded bg-[var(--bg-canvas)] px-1.5 py-0.5 text-xs">
                  supabase/migrations/0001_initial_schema.sql
                </code>
                .
              </p>

              <div className="mt-6 flex flex-wrap items-center justify-end gap-2.5">
                <PillButton
                  variant="ghost"
                  size="md"
                  onClick={() => setSignInOpen(false)}
                >
                  Close
                </PillButton>
                <PillLink
                  href="/workspace"
                  variant="mango"
                  size="md"
                  onClick={() => setSignInOpen(false)}
                >
                  Enter Workspace Now
                </PillLink>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
