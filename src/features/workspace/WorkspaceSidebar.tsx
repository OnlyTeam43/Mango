"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Calendar,
  CalendarClock,
  CheckSquare,
  FileText,
  KeyRound,
  LayoutGrid,
  Lock,
  MessageCircle,
  Rocket,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { UPCOMING_MODULES } from "@/config/brand";
import { MangoLogo } from "@/components/ui/MangoLogo";
import type { UpcomingModule } from "@/types/workspace";

export type ActiveWorkspaceSection =
  | "home"
  | "mango-space"
  | "directory"
  | "notes"
  | "calendar-files";

interface WorkspaceSidebarProps {
  activeSection: ActiveWorkspaceSection;
  onSelectSection: (section: ActiveWorkspaceSection) => void;
  onSelectUpcoming: (mod: UpcomingModule) => void;
  onOpenSignIn: () => void;
  desktopOpen: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

function renderUpcomingIcon(icon: UpcomingModule["icon"]) {
  const cls = "h-4 w-4 shrink-0";
  switch (icon) {
    case "message-circle":
      return <MessageCircle className={cls} aria-hidden="true" />;
    case "users":
      return <Users className={cls} aria-hidden="true" />;
    case "check-square":
      return <CheckSquare className={cls} aria-hidden="true" />;
    case "file-text":
      return <FileText className={cls} aria-hidden="true" />;
    case "calendar-folder":
      return <CalendarClock className={cls} aria-hidden="true" />;
    case "sparkles":
      return <Sparkles className={cls} aria-hidden="true" />;
  }
}

export function WorkspaceSidebar({
  activeSection,
  onSelectSection,
  onSelectUpcoming,
  onOpenSignIn,
  desktopOpen,
  mobileOpen,
  onCloseMobile,
}: WorkspaceSidebarProps) {
  const sidebarContent = (isMobile: boolean) => (
    <div className="flex h-full flex-col justify-between p-4">
      <div>
        <div className="flex items-center justify-between px-1 pb-4">
          <Link href="/" className="rounded-full py-1">
            <MangoLogo size="sm" />
          </Link>
          {isMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Active Workspace Navigation — Home Bento Default */}
        <p className="px-2.5 text-[11px] font-semibold tracking-wider text-[var(--text-secondary)] uppercase">
          Workspace
        </p>

        <nav aria-label="Workspace navigation" className="mt-2 space-y-1.5">
          <button
            type="button"
            onClick={() => {
              onSelectSection("home");
              if (isMobile) onCloseMobile();
            }}
            className={`flex min-h-[44px] w-full items-center justify-between rounded-2xl px-3.5 text-sm font-medium transition ${
              activeSection === "home"
                ? "bg-gradient-to-r from-[#FF9F0A]/18 via-[#FF6B4A]/14 to-transparent text-[var(--text-primary)] ring-1 ring-[#FF9F0A]/40"
                : "text-[var(--text-secondary)] hover:bg-[var(--border-subtle)] hover:text-[var(--text-primary)]"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <LayoutGrid
                className={`h-4 w-4 ${
                  activeSection === "home" ? "text-[#FF6B4A]" : ""
                }`}
                aria-hidden="true"
              />
              <span>Home Bento</span>
            </span>
            <span className="rounded-full bg-[#FF6B4A]/15 px-2 py-0.5 text-[10px] font-semibold text-[#FF6B4A]">
              Home
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              onSelectSection("mango-space");
              if (isMobile) onCloseMobile();
            }}
            className={`flex min-h-[44px] w-full items-center justify-between rounded-2xl px-3.5 text-sm font-medium transition ${
              activeSection === "mango-space"
                ? "bg-gradient-to-r from-[#FF9F0A]/18 via-[#FF6B4A]/14 to-transparent text-[var(--text-primary)] ring-1 ring-[#FF9F0A]/40"
                : "text-[var(--text-secondary)] hover:bg-[var(--border-subtle)] hover:text-[var(--text-primary)]"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Rocket
                className={`h-4 w-4 ${
                  activeSection === "mango-space" ? "text-[#FF9F0A]" : ""
                }`}
                aria-hidden="true"
              />
              <span>Mango Space</span>
            </span>
            <span className="rounded-full bg-[#FF9F0A]/15 px-2 py-0.5 text-[10px] font-semibold text-[#FF9F0A]">
              CRM
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              onSelectSection("directory");
              if (isMobile) onCloseMobile();
            }}
            className={`flex min-h-[44px] w-full items-center justify-between rounded-2xl px-3.5 text-sm font-medium transition ${
              activeSection === "directory"
                ? "bg-gradient-to-r from-[#FF9F0A]/18 via-[#FF6B4A]/14 to-transparent text-[var(--text-primary)] ring-1 ring-[#FF9F0A]/40"
                : "text-[var(--text-secondary)] hover:bg-[var(--border-subtle)] hover:text-[var(--text-primary)]"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Users
                className={`h-4 w-4 ${
                  activeSection === "directory" ? "text-[#FF9F0A]" : ""
                }`}
                aria-hidden="true"
              />
              <span>Directory</span>
            </span>
            <span className="rounded-full bg-[#30D158]/15 px-2 py-0.5 text-[10px] font-semibold text-[#248A3D] dark:text-[#30D158]">
              Live
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              onSelectSection("notes");
              if (isMobile) onCloseMobile();
            }}
            className={`flex min-h-[44px] w-full items-center justify-between rounded-2xl px-3.5 text-sm font-medium transition ${
              activeSection === "notes"
                ? "bg-gradient-to-r from-[#FF9F0A]/18 via-[#FF6B4A]/14 to-transparent text-[var(--text-primary)] ring-1 ring-[#FF9F0A]/40"
                : "text-[var(--text-secondary)] hover:bg-[var(--border-subtle)] hover:text-[var(--text-primary)]"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <FileText
                className={`h-4 w-4 ${
                  activeSection === "notes" ? "text-[#AF52DE]" : ""
                }`}
                aria-hidden="true"
              />
              <span>Notes &amp; Docs</span>
            </span>
            <span className="rounded-full bg-[#30D158]/15 px-2 py-0.5 text-[10px] font-semibold text-[#248A3D] dark:text-[#30D158]">
              Live
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              onSelectSection("calendar-files");
              if (isMobile) onCloseMobile();
            }}
            className={`flex min-h-[44px] w-full items-center justify-between rounded-2xl px-3.5 text-sm font-medium transition ${
              activeSection === "calendar-files"
                ? "bg-gradient-to-r from-[#FF9F0A]/18 via-[#FF6B4A]/14 to-transparent text-[var(--text-primary)] ring-1 ring-[#FF9F0A]/40"
                : "text-[var(--text-secondary)] hover:bg-[var(--border-subtle)] hover:text-[var(--text-primary)]"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Calendar
                className={`h-4 w-4 ${
                  activeSection === "calendar-files" ? "text-[#FF375F]" : ""
                }`}
                aria-hidden="true"
              />
              <span>Calendar &amp; Files</span>
            </span>
            <span className="rounded-full bg-[#30D158]/15 px-2 py-0.5 text-[10px] font-semibold text-[#248A3D] dark:text-[#30D158]">
              Live
            </span>
          </button>
        </nav>

        {/* Upcoming Non-Navigable Modules (Trigger Coming Soon Modal) */}
        <div className="mt-6 border-t border-[var(--border-subtle)] pt-4">
          <div className="flex items-center justify-between px-2.5">
            <p className="text-[11px] font-semibold tracking-wider text-[var(--text-secondary)] uppercase">
              All Features
            </p>
            <span className="text-[10px] font-medium text-[var(--text-secondary)]">
              Coming Soon
            </span>
          </div>

          <div className="mt-2 space-y-1">
            {UPCOMING_MODULES.map((mod) => (
              <button
                key={mod.id}
                type="button"
                aria-label={`${mod.title} — Coming soon`}
                onClick={() => {
                  onSelectUpcoming(mod);
                  if (isMobile) onCloseMobile();
                }}
                className="group flex min-h-[42px] w-full items-center justify-between gap-2 rounded-2xl px-3 text-left text-[13px] text-[var(--text-secondary)]/85 opacity-80 transition hover:bg-[var(--border-subtle)] hover:opacity-100"
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <span style={{ color: mod.accentColor }}>
                    {renderUpcomingIcon(mod.icon)}
                  </span>
                  <span className="truncate">{mod.title}</span>
                </span>
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-0.5 text-[10px] font-medium text-[var(--text-secondary)]">
                  <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                  Soon
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom local workspace card */}
      <div className="mt-6 space-y-2 border-t border-[var(--border-subtle)] pt-4">
        <button
          type="button"
          onClick={() => {
            onOpenSignIn();
            if (isMobile) onCloseMobile();
          }}
          className="flex min-h-[44px] w-full items-center gap-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-left transition hover:border-[var(--border-strong)]"
        >
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#FF9F0A]/15 text-[#FF9F0A]">
            <KeyRound className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
              Sign In &amp; Invite
            </p>
            <p className="truncate text-[11px] text-[var(--text-secondary)]">
              Sync across devices (Phase 2)
            </p>
          </div>
        </button>

        <Link
          href="/"
          className="flex min-h-[40px] items-center gap-2 rounded-xl px-3 text-xs font-medium text-[var(--text-secondary)] transition hover:bg-[var(--border-subtle)] hover:text-[var(--text-primary)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to Landing Page</span>
        </Link>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop collapsible frosted rail */}
      <AnimatePresence initial={false}>
        {desktopOpen && (
          <motion.aside
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 304, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ type: "spring", stiffness: 360, damping: 32 }}
            className="hidden shrink-0 overflow-hidden border-r border-[var(--border-subtle)] bg-[var(--bg-glass)] backdrop-blur-2xl lg:block"
          >
            <div className="h-full w-[304px]">{sidebarContent(false)}</div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Mobile slide-over hamburger drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={onCloseMobile}
              className="fixed inset-0 bg-black/45 backdrop-blur-sm"
            />
            <motion.aside
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", stiffness: 360, damping: 32 }}
              className="relative z-10 h-full w-[84vw] max-w-[300px] overflow-y-auto border-r border-[var(--border-glass)] bg-[var(--bg-surface)] shadow-[var(--shadow-glass)]"
            >
              {sidebarContent(true)}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
