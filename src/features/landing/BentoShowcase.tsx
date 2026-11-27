"use client";

import React, { useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Compass,
  FileText,
  FolderKanban,
  Lock,
  MessageCircle,
  Sparkles,
  Users,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { UPCOMING_MODULES } from "@/config/brand";
import { GlassCard } from "@/components/ui/GlassCard";
import { PillButton, PillLink } from "@/components/ui/PillButton";
import type { UpcomingModule, UpcomingModuleId } from "@/types/workspace";

const STORY_SLIDES = [
  {
    id: "directory",
    eyebrow: "Available Now · Phase 1",
    title: "Your circle, organized in one Directory.",
    description:
      "Find friends, active project spaces, roles, timezones, and shared links in seconds—with zero login required to start.",
    accent: "#FF9F0A",
    highlights: ["People & friend roles", "Active space cards", "Saved resource links"],
  },
  {
    id: "conversation",
    eyebrow: "Coming in Phase 2",
    title: "Real-time rooms that keep threads focused.",
    description:
      "Direct messages, topic channels, reactions, and one-click conversion from any message into an actionable task.",
    accent: "#FF6B4A",
    highlights: ["Calm topic channels", "Focused reply threads", "Live presence"],
  },
  {
    id: "projects",
    eyebrow: "Coming in Phase 3",
    title: "Projects that adapt to how your group thinks.",
    description:
      "Switch cleanly between Kanban boards, structured lists, and shared milestones for startups, events, or creative sprints.",
    accent: "#FF375F",
    highlights: ["Drag-and-drop Kanban", "Milestones & deadlines", "Shared checklists"],
  },
  {
    id: "docs",
    eyebrow: "Available Now · Live",
    title: "Notes and handbooks right beside your work.",
    description:
      "Write meeting briefs, research pages, and launch plans with crisp Apple-grade typography, checklists, and nested pages.",
    accent: "#AF52DE",
    highlights: ["Nested pages & checklists", "Autosave drafts", "Scoped to Mango Pillars"],
  },
] as const;

interface BentoShowcaseProps {
  onSelectModule: (mod: UpcomingModule) => void;
}

export function BentoShowcase({ onSelectModule }: BentoShowcaseProps) {
  const [slideIndex, setSlideIndex] = useState(0);
  const currentSlide = STORY_SLIDES[slideIndex];

  const handleOpenModule = (id: UpcomingModuleId) => {
    const found = UPCOMING_MODULES.find((m) => m.id === id);
    if (found) onSelectModule(found);
  };

  return (
    <>
      {/* Section 1: Apple-style Interactive Gallery Carousel (Light Canvas) */}
      <section
        id="showcase"
        className="bg-[var(--bg-canvas)] py-20 sm:py-28"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold tracking-wider text-[#FF6B4A] uppercase">
                Designed for Momentum
              </p>
              <h2 className="mt-2 text-3xl font-semibold tracking-[-0.03em] text-[var(--text-primary)] sm:text-5xl">
                Built around people,{" "}
                <span className="mango-text-gradient">not noise.</span>
              </h2>
            </div>

            {/* Apple-style gallery pagination controls */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Previous feature slide"
                onClick={() =>
                  setSlideIndex((prev) =>
                    prev === 0 ? STORY_SLIDES.length - 1 : prev - 1
                  )
                }
                className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] transition hover:border-[var(--border-strong)]"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Next feature slide"
                onClick={() =>
                  setSlideIndex((prev) => (prev + 1) % STORY_SLIDES.length)
                }
                className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] transition hover:border-[var(--border-strong)]"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Interactive pill selector */}
          <div className="mt-6 flex flex-wrap gap-1.5 sm:mt-8 sm:gap-2">
            {STORY_SLIDES.map((slide, index) => (
              <button
                key={slide.id}
                type="button"
                onClick={() => setSlideIndex(index)}
                className={`min-h-[34px] rounded-full px-3 text-xs font-medium transition-all sm:min-h-[40px] sm:px-4 sm:text-sm ${
                  slideIndex === index
                    ? "bg-[#1D1D1F] text-[#F5F5F7] shadow-sm dark:bg-[#F5F5F7] dark:text-[#0B0B0F]"
                    : "border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {slide.id === "directory"
                  ? "Directory"
                  : slide.id === "conversation"
                  ? "Conversations"
                  : slide.id === "projects"
                  ? "Projects"
                  : "Notes"}
              </button>
            ))}
          </div>

          {/* Animated showcase card */}
          <div className="mt-4 sm:mt-6">
            <AnimatePresence mode="wait">
              <motion.div
                key={currentSlide.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.28 }}
              >
                <GlassCard
                  variant="elevated"
                  radius="xl"
                  padding="none"
                  className="grid grid-cols-1 items-center gap-5 p-4 sm:gap-8 sm:p-6 md:p-8 lg:grid-cols-12"
                >
                  <div className="lg:col-span-6">
                    <span
                      className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold sm:px-3 sm:py-1 sm:text-xs"
                      style={{
                        backgroundColor: `${currentSlide.accent}1A`,
                        color: currentSlide.accent,
                      }}
                    >
                      {currentSlide.eyebrow}
                    </span>
                    <h3 className="mt-3 text-xl font-semibold tracking-[-0.025em] text-[var(--text-primary)] sm:mt-4 sm:text-4xl">
                      {currentSlide.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)] sm:mt-3 sm:text-base">
                      {currentSlide.description}
                    </p>
                    <div className="mt-4 flex flex-wrap gap-3 sm:mt-6">
                      {currentSlide.id === "directory" ? (
                        <PillLink href="/workspace?section=directory" variant="mango" size="md">
                          Try Directory Now
                        </PillLink>
                      ) : currentSlide.id === "docs" ? (
                        <PillLink href="/workspace?section=notes" variant="mango" size="md">
                          Open Notes &amp; Docs
                        </PillLink>
                      ) : (
                        <PillButton
                          variant="outline"
                          size="md"
                          onClick={() =>
                            handleOpenModule(
                              currentSlide.id === "conversation"
                                ? "real-time-conversation"
                                : "projects-tasks"
                            )
                          }
                        >
                          Preview Roadmap Details
                        </PillButton>
                      )}
                    </div>
                  </div>

                  <div className="lg:col-span-6">
                    <div
                      className="rounded-[20px] border border-[var(--border-subtle)] p-4 sm:rounded-[24px] sm:p-6"
                      style={{
                        background: `radial-gradient(circle at top right, ${currentSlide.accent}22, transparent 65%), var(--bg-canvas)`,
                      }}
                    >
                      <p className="text-[11px] font-semibold tracking-wider text-[var(--text-secondary)] uppercase sm:text-xs">
                        Key Capabilities
                      </p>
                      <div className="mt-3 space-y-2 sm:mt-4 sm:space-y-3">
                        {currentSlide.highlights.map((item, idx) => (
                          <div
                            key={item}
                            className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5 shadow-xs sm:rounded-2xl sm:px-4 sm:py-3"
                          >
                            <span className="text-xs font-medium text-[var(--text-primary)] sm:text-sm">
                              {item}
                            </span>
                            <span
                              className="tabular-nums text-xs font-semibold"
                              style={{ color: currentSlide.accent }}
                            >
                              0{idx + 1}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </GlassCard>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </section>

      {/* Section 2: 12-Column Apple Bento Grid */}
      <section
        id="bento"
        className="bg-[var(--bg-surface)] py-14 sm:py-20 md:py-28"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-semibold tracking-wider text-[#FF9F0A] uppercase">
              Modular Architecture
            </p>
            <h2 className="mt-2 text-3xl font-semibold tracking-[-0.03em] text-[var(--text-primary)] sm:text-5xl">
              One workspace. Every rhythm.
            </h2>
            <p className="mt-3 text-base text-[var(--text-secondary)] sm:text-xl">
              Start in your Directory now, and grow into channels, boards, and docs.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-3.5 sm:mt-12 sm:gap-5 md:grid-cols-12">
            {/* Large Bento Card 1: Live Directory */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.45 }}
              className="md:col-span-7"
            >
              <GlassCard
                variant="iridescent"
                radius="xl"
                padding="none"
                interactive
                className="flex h-full flex-col justify-between bg-[var(--bg-canvas)] p-4 sm:p-6 md:p-8"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#FF9F0A]/15 text-[#FF9F0A] sm:h-11 sm:w-11 sm:rounded-2xl">
                      <Compass className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
                    </span>
                    <span className="rounded-full bg-[#30D158]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#248A3D] dark:text-[#30D158] sm:px-3 sm:py-1 sm:text-xs">
                      Live in Phase 1
                    </span>
                  </div>
                  <h3 className="mt-3.5 text-lg font-semibold tracking-tight text-[var(--text-primary)] sm:mt-5 sm:text-2xl">
                    Interactive Friend &amp; Space Directory
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)] sm:mt-2 sm:text-base">
                    Search people by role or availability, organize active
                    spaces, and pin essential links—available immediately
                    inside the left hamburger menu without logging in.
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-[var(--border-subtle)] pt-3 sm:mt-6 sm:pt-4">
                  <span className="text-xs font-medium text-[var(--text-secondary)]">
                    Saved automatically in your browser
                  </span>
                  <PillLink href="/workspace" variant="primary" size="sm">
                    Open Directory
                  </PillLink>
                </div>
              </GlassCard>
            </motion.div>

            {/* Bento Card 2: Real-Time Conversation */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.45, delay: 0.06 }}
              className="md:col-span-5"
            >
              <GlassCard
                variant="default"
                radius="xl"
                padding="none"
                interactive
                className="flex h-full flex-col justify-between bg-[var(--bg-canvas)] p-4 sm:p-6 md:p-8"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#FF6B4A]/15 text-[#FF6B4A] sm:h-11 sm:w-11 sm:rounded-2xl">
                      <MessageCircle className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
                    </span>
                    <span className="rounded-full bg-[var(--border-subtle)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--text-secondary)] sm:px-3 sm:py-1 sm:text-xs">
                      Phase 2 · Coming Soon
                    </span>
                  </div>
                  <h3 className="mt-3.5 text-lg font-semibold tracking-tight text-[var(--text-primary)] sm:mt-5 sm:text-xl">
                    Real-time Conversations
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)] sm:mt-2">
                    Clean channels, direct messages, reply threads, and instant
                    message-to-task handoffs.
                  </p>
                </div>
                <div className="mt-4 sm:mt-6">
                  <PillButton
                    variant="glass"
                    size="sm"
                    onClick={() => handleOpenModule("real-time-conversation")}
                  >
                    View Preview
                  </PillButton>
                </div>
              </GlassCard>
            </motion.div>

            {/* Bento Card 3: Collaboration */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.45, delay: 0.08 }}
              className="md:col-span-4"
            >
              <GlassCard
                variant="default"
                radius="xl"
                padding="none"
                interactive
                className="flex h-full flex-col justify-between bg-[var(--bg-canvas)] p-4 sm:p-6 md:p-8"
              >
                <div>
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFB340]/15 text-[#FF9F0A] sm:h-10 sm:w-10 sm:rounded-2xl">
                    <Users className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
                  </span>
                  <h3 className="mt-3 text-base font-semibold text-[var(--text-primary)] sm:mt-4 sm:text-lg">
                    Multiplayer Collaboration
                  </h3>
                  <p className="mt-1 text-sm text-[var(--text-secondary)] sm:mt-1.5">
                    Invite-only friend rooms, live presence, and quick polls.
                  </p>
                </div>
                <div className="mt-3.5 sm:mt-5">
                  <PillButton
                    variant="ghost"
                    size="sm"
                    onClick={() => handleOpenModule("collaboration")}
                  >
                    Coming Soon &rarr;
                  </PillButton>
                </div>
              </GlassCard>
            </motion.div>

            {/* Bento Card 4: Projects & Kanban */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.45, delay: 0.12 }}
              className="md:col-span-4"
            >
              <GlassCard
                variant="default"
                radius="xl"
                padding="none"
                interactive
                className="flex h-full flex-col justify-between bg-[var(--bg-canvas)] p-4 sm:p-6 md:p-8"
              >
                <div>
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#FF375F]/15 text-[#FF375F] sm:h-10 sm:w-10 sm:rounded-2xl">
                    <FolderKanban className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
                  </span>
                  <h3 className="mt-3 text-base font-semibold text-[var(--text-primary)] sm:mt-4 sm:text-lg">
                    Projects &amp; Kanban
                  </h3>
                  <p className="mt-1 text-sm text-[var(--text-secondary)] sm:mt-1.5">
                    Drag-and-drop boards, deadlines, milestones, and checklists.
                  </p>
                </div>
                <div className="mt-3.5 sm:mt-5">
                  <PillButton
                    variant="ghost"
                    size="sm"
                    onClick={() => handleOpenModule("projects-tasks")}
                  >
                    Coming Soon &rarr;
                  </PillButton>
                </div>
              </GlassCard>
            </motion.div>

            {/* Bento Card 5: Notes + Mango Intelligence */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.45, delay: 0.16 }}
              className="md:col-span-4"
            >
              <GlassCard
                variant="dark"
                radius="xl"
                padding="none"
                interactive
                className="flex h-full flex-col justify-between p-4 sm:p-6 md:p-8"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-[#FFB340] sm:h-10 sm:w-10 sm:rounded-2xl">
                      <FileText className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
                    </span>
                    <Lock className="h-4 w-4 text-white/40" aria-hidden="true" />
                  </div>
                  <h3 className="mt-3 text-base font-semibold text-white sm:mt-4 sm:text-lg">
                    Docs &amp; Opt-In Intelligence
                  </h3>
                  <p className="mt-1 text-sm text-white/65 sm:mt-1.5">
                    Rich nested notes plus optional BYOK summaries kept strictly
                    under your control.
                  </p>
                </div>
                <div className="mt-3.5 flex flex-wrap items-center gap-2 sm:mt-5">
                  <PillLink
                    href="/workspace?section=notes"
                    variant="mango"
                    size="sm"
                  >
                    Open Docs
                  </PillLink>
                  <button
                    type="button"
                    onClick={() => handleOpenModule("mango-intelligence")}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-white/20"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[#FFB340]" aria-hidden="true" />
                    <span>Roadmap</span>
                  </button>
                </div>
              </GlassCard>
            </motion.div>
          </div>
        </div>
      </section>
    </>
  );
}
