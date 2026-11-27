"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  FolderKanban,
  Hash,
  Menu,
  Search,
  Sparkles,
  Users,
} from "lucide-react";
import { motion } from "motion/react";
import { PillButton, PillLink } from "@/components/ui/PillButton";

interface HeroSectionProps {
  onSelectComingSoon: (id: "real-time-conversation" | "projects-tasks") => void;
}

export function HeroSection({ onSelectComingSoon }: HeroSectionProps) {
  return (
    <section
      id="overview"
      className="relative overflow-hidden bg-[var(--bg-surface)] pt-12 pb-16 sm:pt-20 sm:pb-24"
    >
      {/* Warm Mango ambient radial aura */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-1/2 h-[420px] w-[820px] -translate-x-1/2 rounded-full opacity-30 blur-[110px] dark:opacity-25"
        style={{
          background:
            "radial-gradient(circle, rgba(255,159,10,0.42) 0%, rgba(255,107,74,0.28) 45%, rgba(255,55,95,0.18) 75%, transparent 100%)",
        }}
      />

      {/* Centered Apple-style typographic stack */}
      <div className="relative mx-auto max-w-4xl px-4 text-center sm:px-6">
        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="text-base font-semibold tracking-[-0.01em] text-[var(--text-primary)] sm:text-lg"
        >
          Mango People
        </motion.p>

        <motion.h1
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.06 }}
          className="mt-3 text-4xl font-semibold tracking-[-0.035em] leading-[1.04] text-[var(--text-primary)] sm:text-6xl lg:text-[68px]"
        >
          Everything you plan.{" "}
          <span className="block mango-text-gradient pb-1">
            Everyone you build with.
          </span>
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.12 }}
          className="mx-auto mt-5 max-w-2xl text-lg leading-snug font-medium text-[var(--text-secondary)] sm:text-2xl"
        >
          Plan projects, share directories, and connect with your circle.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.18 }}
          className="mt-8 flex flex-wrap items-center justify-center gap-3"
        >
          <PillLink href="/workspace" variant="mango" size="lg">
            <span>Open Workspace</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </PillLink>

          <a
            href="#showcase"
            className="inline-flex h-12 items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-7 text-base font-medium tracking-[-0.01em] text-[var(--text-primary)] transition-colors hover:bg-[var(--border-subtle)]"
          >
            Explore
          </a>
        </motion.div>
      </div>

      {/* Apple Intelligence-style layered horizontal collage + central workspace frame */}
      <div className="relative mx-auto mt-12 max-w-[1220px] px-4 sm:mt-16 sm:px-6">
        <div className="relative flex items-center justify-center gap-4 lg:gap-6">
          {/* Left flanking cards (hidden on narrow phones, shown cleanly on md+) */}
          <motion.div
            initial={{ opacity: 0, x: -24 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.7, delay: 0.22 }}
            className="hidden w-[250px] shrink-0 space-y-4 md:block lg:w-[280px]"
          >
            <div className="rounded-[24px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-5 shadow-[var(--shadow-bento)]">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FF9F0A]">
                  <Hash className="h-3.5 w-3.5" aria-hidden="true" />
                  weekend-launch
                </span>
                <span className="rounded-full bg-[#FF9F0A]/15 px-2 py-0.5 text-[10px] font-semibold text-[#FF9F0A]">
                  Phase 2
                </span>
              </div>
              <p className="mt-3 text-sm font-medium text-[var(--text-primary)]">
                &ldquo;Design tokens locked for Friday.&rdquo;
              </p>
              <div className="mt-3 flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                <span className="h-5 w-5 rounded-full bg-gradient-to-br from-[#FF9F0A] to-[#FF375F]" />
                <span>Aarav &middot; 3 replies</span>
              </div>
            </div>

            <div className="rounded-[24px] border border-[var(--border-subtle)] bg-gradient-to-br from-[#FF9F0A]/15 via-[#FF6B4A]/10 to-[#FF375F]/15 p-5 shadow-[var(--shadow-bento)]">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
                <CalendarDays className="h-4 w-4 text-[#FF6B4A]" aria-hidden="true" />
                <span>Next Milestone</span>
              </div>
              <p className="mt-2 text-lg font-semibold tracking-tight text-[var(--text-primary)]">
                Mango People v1.0
              </p>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                4 friends collaborating across 3 spaces
              </p>
            </div>
          </motion.div>

          {/* Central Hero Frame — Live Workspace Preview */}
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: "spring", stiffness: 260, damping: 28, delay: 0.14 }}
            className="mango-iridescent-ring relative w-full max-w-[560px] overflow-hidden rounded-[28px] border border-transparent bg-[#0B0B0F] p-5 text-[#F5F5F7] shadow-[0_32px_90px_-24px_rgba(255,107,74,0.35)] sm:p-6"
          >
            {/* Subtle internal Mango mesh glow */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-24 left-1/2 h-52 w-80 -translate-x-1/2 rounded-full opacity-35 blur-3xl"
              style={{
                background:
                  "linear-gradient(135deg, #FF9F0A, #FF6B4A, #FF375F, #AF52DE)",
              }}
            />

            {/* Top chrome */}
            <div className="relative flex items-center justify-between gap-3 border-b border-white/10 pb-4">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-white/10">
                  <Menu className="h-4 w-4 text-[#FFB340]" aria-hidden="true" />
                </span>
                <div className="text-left">
                  <p className="text-xs font-semibold text-white">
                    Mango People Workspace
                  </p>
                  <p className="text-[11px] text-white/60">
                    Left Hamburger &middot; Directory First
                  </p>
                </div>
              </div>

              <Link
                href="/workspace"
                className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-md transition hover:bg-white/20"
              >
                <span>Enter Live</span>
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </Link>
            </div>

            {/* Inside workspace preview: Hamburger Menu + Directory */}
            <div className="relative mt-4 grid grid-cols-1 gap-3 sm:grid-cols-12">
              {/* Mini Left Hamburger Drawer preview */}
              <div className="rounded-2xl border border-white/10 bg-white/5 p-3 text-left sm:col-span-5">
                <p className="px-2 text-[10px] font-semibold tracking-wider text-white/45 uppercase">
                  Menu
                </p>
                <div className="mt-2 space-y-1">
                  <div className="flex items-center justify-between rounded-xl bg-gradient-to-r from-[#FF9F0A]/25 to-[#FF6B4A]/20 px-2.5 py-2 text-xs font-medium text-white ring-1 ring-[#FF9F0A]/40">
                    <span className="flex items-center gap-2">
                      <Users className="h-3.5 w-3.5 text-[#FFB340]" aria-hidden="true" />
                      Directory
                    </span>
                    <span className="rounded-full bg-[#FF9F0A] px-1.5 py-0.5 text-[9px] font-bold text-black">
                      LIVE
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectComingSoon("real-time-conversation")}
                    className="flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-left text-xs text-white/55 transition hover:bg-white/5 hover:text-white/85"
                  >
                    <span>Conversation</span>
                    <span className="text-[9px] text-white/40">Soon</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectComingSoon("projects-tasks")}
                    className="flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-left text-xs text-white/55 transition hover:bg-white/5 hover:text-white/85"
                  >
                    <span>Projects</span>
                    <span className="text-[9px] text-white/40">Soon</span>
                  </button>
                </div>
              </div>

              {/* Frosted Directory Cards preview */}
              <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-3 text-left backdrop-blur-xl sm:col-span-7">
                <div className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/30 px-2.5 py-1.5 text-[11px] text-white/60">
                  <span className="flex items-center gap-1.5">
                    <Search className="h-3 w-3" aria-hidden="true" />
                    Search people &amp; spaces...
                  </span>
                  <span className="tabular-nums text-[10px] text-white/40">
                    ⌘K
                  </span>
                </div>

                <div className="mt-2.5 space-y-2">
                  {[
                    {
                      name: "Maya Lin",
                      role: "Product & Visuals",
                      status: "Building",
                      dot: "#FF9F0A",
                    },
                    {
                      name: "Rohan Verma",
                      role: "Systems & Backend",
                      status: "Online",
                      dot: "#30D158",
                    },
                    {
                      name: "Mango Launch HQ",
                      role: "Active Space · 5 links",
                      status: "Pinned",
                      dot: "#FF6B4A",
                    },
                  ].map((item) => (
                    <div
                      key={item.name}
                      className="flex items-center justify-between rounded-xl bg-white/[0.04] px-2.5 py-2"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-white">
                          {item.name}
                        </p>
                        <p className="truncate text-[10px] text-white/55">
                          {item.role}
                        </p>
                      </div>
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[10px] text-white/80">
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{ backgroundColor: item.dot }}
                        />
                        {item.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>

          {/* Right flanking cards (hidden on narrow phones, shown cleanly on md+) */}
          <motion.div
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.7, delay: 0.24 }}
            className="hidden w-[250px] shrink-0 space-y-4 md:block lg:w-[280px]"
          >
            <div className="rounded-[24px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-5 shadow-[var(--shadow-bento)]">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FF375F]">
                  <FolderKanban className="h-3.5 w-3.5" aria-hidden="true" />
                  Sprint Focus
                </span>
                <span className="tabular-nums text-[11px] text-[var(--text-secondary)]">
                  3 / 4
                </span>
              </div>
              <ul className="mt-3 space-y-2 text-xs text-[var(--text-primary)]">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#FF9F0A]" aria-hidden="true" />
                  <span>Finalize friend directory</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#FF6B4A]" aria-hidden="true" />
                  <span>Share prototype links</span>
                </li>
              </ul>
            </div>

            <div className="rounded-[24px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-5 shadow-[var(--shadow-bento)]">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#AF52DE]">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Calm by Design</span>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                Built for clarity first—zero noise.
              </p>
              <div className="mt-3">
                <PillButton
                  variant="glass"
                  size="sm"
                  onClick={() => onSelectComingSoon("projects-tasks")}
                >
                  Preview Roadmap
                </PillButton>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
