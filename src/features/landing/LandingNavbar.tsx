"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Menu, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { MangoLogo } from "@/components/ui/MangoLogo";
import { PillButton, PillLink } from "@/components/ui/PillButton";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { cn } from "@/lib/utils";

const NAV_PILLS = [
  { id: "overview", label: "Overview", href: "#overview" },
  { id: "directory", label: "Directory", href: "#showcase" },
  { id: "collaborate", label: "Collaborate", href: "#bento" },
  { id: "privacy", label: "Privacy", href: "#privacy" },
  { id: "roadmap", label: "Roadmap", href: "#roadmap" },
] as const;

interface LandingNavbarProps {
  onOpenSignIn: () => void;
}

export function LandingNavbar({ onOpenSignIn }: LandingNavbarProps) {
  const [activePill, setActivePill] = useState<string>("overview");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 w-full">
      {/* Primary frosted glass bar */}
      <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-glass)] backdrop-blur-2xl supports-[backdrop-filter]:bg-[var(--bg-glass)]">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link
            href="/"
            className="rounded-full py-1 pr-2 transition-opacity hover:opacity-85"
            aria-label="Mango People home"
          >
            <MangoLogo size="sm" />
          </Link>

          {/* Desktop centered Apple-style pill strip */}
          <nav
            aria-label="Primary sections"
            className="hidden items-center gap-1.5 md:flex"
          >
            {NAV_PILLS.map((pill) => {
              const isActive = activePill === pill.id;
              return (
                <a
                  key={pill.id}
                  href={pill.href}
                  onClick={() => setActivePill(pill.id)}
                  className={cn(
                    "relative rounded-full px-3.5 py-1.5 text-xs font-medium tracking-[-0.01em] transition-colors",
                    isActive
                      ? "bg-[#1D1D1F] text-[#F5F5F7] shadow-sm dark:bg-[#F5F5F7] dark:text-[#0B0B0F]"
                      : "border border-[var(--border-subtle)] bg-[var(--bg-surface)]/75 text-[var(--text-primary)] hover:border-[var(--border-strong)]"
                  )}
                >
                  {pill.label}
                </a>
              );
            })}
          </nav>

          {/* Right actions */}
          <div className="flex items-center gap-2">
            <div className="hidden sm:block">
              <ThemeToggle variant="compact" />
            </div>

            <PillButton
              variant="ghost"
              size="sm"
              onClick={onOpenSignIn}
              className="hidden sm:inline-flex"
            >
              Sign In
            </PillButton>

            <PillLink
              href="/workspace"
              variant="mango"
              size="sm"
              className="h-9 px-4 text-xs sm:text-[13px]"
            >
              <span>Workspace</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </PillLink>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
              aria-expanded={mobileMenuOpen}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)]/80 text-[var(--text-primary)] md:hidden"
            >
              {mobileMenuOpen ? (
                <X className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Menu className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile pill scroll bar + expandable sheet */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 px-4 py-4 backdrop-blur-2xl md:hidden"
          >
            <div className="flex flex-wrap gap-2">
              {NAV_PILLS.map((pill) => (
                <a
                  key={pill.id}
                  href={pill.href}
                  onClick={() => {
                    setActivePill(pill.id);
                    setMobileMenuOpen(false);
                  }}
                  className={cn(
                    "inline-flex min-h-[40px] items-center rounded-full px-4 text-sm font-medium",
                    activePill === pill.id
                      ? "bg-[#1D1D1F] text-[#F5F5F7] dark:bg-[#F5F5F7] dark:text-[#0B0B0F]"
                      : "border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                  )}
                >
                  {pill.label}
                </a>
              ))}
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-[var(--border-subtle)] pt-3">
              <ThemeToggle variant="segmented" showLabels />
              <PillButton
                variant="outline"
                size="sm"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenSignIn();
                }}
              >
                Sign In
              </PillButton>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
