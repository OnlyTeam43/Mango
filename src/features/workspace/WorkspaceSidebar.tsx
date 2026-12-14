"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Bot,
  Calendar,
  Crown,
  FileText,
  KeyRound,
  LayoutGrid,
  Lock,
  Rocket,
  Users,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { MangoLogo } from "@/components/ui/MangoLogo";

export type ActiveWorkspaceSection =
  | "mango-space"
  | "notes"
  | "crm"
  | "bot"
  | "home"
  | "directory"
  | "calendar-files";

interface WorkspaceSidebarProps {
  activeSection: ActiveWorkspaceSection;
  onSelectSection: (section: ActiveWorkspaceSection) => void;
  isPro: boolean;
  userEmail: string | null;
  onOpenUpgrade: () => void;
  onOpenSignIn: () => void;
  desktopOpen: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function WorkspaceSidebar({
  activeSection,
  onSelectSection,
  isPro,
  userEmail,
  onOpenUpgrade,
  onOpenSignIn,
  desktopOpen,
  mobileOpen,
  onCloseMobile,
}: WorkspaceSidebarProps) {
  const proPages: {
    id: ActiveWorkspaceSection;
    label: string;
    Icon: React.ElementType;
    accentClass: string;
  }[] = [
    {
      id: "home",
      label: "Home Bento",
      Icon: LayoutGrid,
      accentClass: "text-[#FF6B4A]",
    },
    {
      id: "directory",
      label: "Directory",
      Icon: Users,
      accentClass: "text-[#FF9F0A]",
    },
    {
      id: "calendar-files",
      label: "Calendar & Files",
      Icon: Calendar,
      accentClass: "text-[#FF375F]",
    },
  ];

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

        {/* Unlocked Free Tier Navigation */}
        <p className="px-2.5 text-[11px] font-semibold tracking-wider text-[var(--text-secondary)] uppercase">
          Workspace
        </p>

        <nav aria-label="Workspace navigation" className="mt-2 space-y-1.5">
          <button
            type="button"
            onClick={() => {
              onSelectSection("mango-space");
              if (isMobile) onCloseMobile();
            }}
            className={`flex min-h-[44px] w-full items-center gap-2.5 rounded-2xl px-3.5 text-sm font-medium transition ${
              activeSection === "mango-space"
                ? "bg-gradient-to-r from-[#FF9F0A]/18 via-[#FF6B4A]/14 to-transparent text-[var(--text-primary)] ring-1 ring-[#FF9F0A]/40"
                : "text-[var(--text-secondary)] hover:bg-[var(--border-subtle)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Rocket
              className={`h-4 w-4 ${
                activeSection === "mango-space" ? "text-[#FF9F0A]" : ""
              }`}
              aria-hidden="true"
            />
            <span>Mango Space</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onSelectSection("notes");
              if (isMobile) onCloseMobile();
            }}
            className={`flex min-h-[44px] w-full items-center gap-2.5 rounded-2xl px-3.5 text-sm font-medium transition ${
              activeSection === "notes"
                ? "bg-gradient-to-r from-[#FF9F0A]/18 via-[#FF6B4A]/14 to-transparent text-[var(--text-primary)] ring-1 ring-[#FF9F0A]/40"
                : "text-[var(--text-secondary)] hover:bg-[var(--border-subtle)] hover:text-[var(--text-primary)]"
            }`}
          >
            <FileText
              className={`h-4 w-4 ${
                activeSection === "notes" ? "text-[#AF52DE]" : ""
              }`}
              aria-hidden="true"
            />
            <span>Notes &amp; Docs</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onSelectSection("crm");
              if (isMobile) onCloseMobile();
            }}
            className={`flex min-h-[44px] w-full items-center gap-2.5 rounded-2xl px-3.5 text-sm font-medium transition ${
              activeSection === "crm"
                ? "bg-gradient-to-r from-[#FF9F0A]/18 via-[#FF6B4A]/14 to-transparent text-[var(--text-primary)] ring-1 ring-[#FF9F0A]/40"
                : "text-[var(--text-secondary)] hover:bg-[var(--border-subtle)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Bot
              className={`h-4 w-4 ${
                activeSection === "crm" ? "text-[#FF6B4A]" : ""
              }`}
              aria-hidden="true"
            />
            <span>CRM</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onSelectSection("bot");
              if (isMobile) onCloseMobile();
            }}
            className={`flex min-h-[44px] w-full items-center gap-2.5 rounded-2xl px-3.5 text-sm font-medium transition ${
              activeSection === "bot"
                ? "bg-gradient-to-r from-[#FF9F0A]/18 via-[#FF6B4A]/14 to-transparent text-[var(--text-primary)] ring-1 ring-[#FF9F0A]/40"
                : "text-[var(--text-secondary)] hover:bg-[var(--border-subtle)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Rocket
              className={`h-4 w-4 ${
                activeSection === "bot" ? "text-[#FF9F0A]" : ""
              }`}
              aria-hidden="true"
            />
            <span>Bot</span>
          </button>

          {/* Pro Pages: visible directly when subscribed; hidden/locked behind ₹199 Pro upgrade when free */}
          {isPro &&
            proPages.map(({ id, label, Icon, accentClass }) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  onSelectSection(id);
                  if (isMobile) onCloseMobile();
                }}
                className={`flex min-h-[44px] w-full items-center gap-2.5 rounded-2xl px-3.5 text-sm font-medium transition ${
                  activeSection === id
                    ? "bg-gradient-to-r from-[#FF9F0A]/18 via-[#FF6B4A]/14 to-transparent text-[var(--text-primary)] ring-1 ring-[#FF9F0A]/40"
                    : "text-[var(--text-secondary)] hover:bg-[var(--border-subtle)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Icon
                  className={`h-4 w-4 ${
                    activeSection === id ? accentClass : ""
                  }`}
                  aria-hidden="true"
                />
                <span>{label}</span>
              </button>
            ))}
        </nav>

        {/* Locked Pro Upgrade Card (₹199/mo Razorpay) */}
        {!isPro && (
          <div className="mt-6 border-t border-[var(--border-subtle)] pt-4">
            <button
              type="button"
              onClick={() => {
                onOpenUpgrade();
                if (isMobile) onCloseMobile();
              }}
              className="w-full rounded-2xl border border-[#FF9F0A]/35 bg-gradient-to-br from-[#FF9F0A]/12 via-[#FF6B4A]/8 to-transparent p-3.5 text-left transition hover:border-[#FF9F0A]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FF9F0A]">
                  <Crown className="h-3.5 w-3.5" aria-hidden="true" />
                  Mango Pro
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#FF9F0A]/20 px-2 py-0.5 text-[10px] font-bold text-[#FF9F0A]">
                  <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                  ₹199/mo
                </span>
              </div>
              <p className="mt-1.5 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                Unlock Home Bento, Directory, Calendar &amp; Shared Files Vault via Razorpay.
              </p>
            </button>
          </div>
        )}
      </div>

      {/* Bottom Account Card */}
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
              {userEmail ?? "Sign In & MCP"}
            </p>
            <p className="truncate text-[11px] text-[var(--text-secondary)]">
              {userEmail
                ? isPro
                  ? "Pro Active · Cloud Sync"
                  : "Free Plan · Cloud Sync"
                : "Sign in for Mango Space & Notes"}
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
      <AnimatePresence initial={false}>
        {desktopOpen && (
          <motion.aside
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 280, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ type: "spring", stiffness: 360, damping: 32 }}
            className="hidden shrink-0 overflow-hidden border-r border-[var(--border-subtle)] bg-[var(--bg-glass)] backdrop-blur-2xl lg:block"
          >
            <div className="h-full w-[280px]">{sidebarContent(false)}</div>
          </motion.aside>
        )}
      </AnimatePresence>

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
              className="relative z-10 h-full w-[84vw] max-w-[290px] overflow-y-auto border-r border-[var(--border-glass)] bg-[var(--bg-surface)] shadow-[var(--shadow-glass)]"
            >
              {sidebarContent(true)}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
