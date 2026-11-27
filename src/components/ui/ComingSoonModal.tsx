"use client";

import React, { useEffect } from "react";
import {
  CalendarClock,
  CheckCircle2,
  CheckSquare,
  FileText,
  MessageCircle,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { BRAND, UPCOMING_MODULES } from "@/config/brand";
import type { UpcomingModule } from "@/types/workspace";
import { PillButton } from "./PillButton";

interface ComingSoonModalProps {
  module: UpcomingModule | null;
  open: boolean;
  onClose: () => void;
  onSelectModule?: (mod: UpcomingModule) => void;
}

function renderModuleIcon(icon: UpcomingModule["icon"], color: string) {
  const props = {
    className: "h-6 w-6",
    style: { color },
    "aria-hidden": true as const,
  };

  switch (icon) {
    case "message-circle":
      return <MessageCircle {...props} />;
    case "users":
      return <Users {...props} />;
    case "check-square":
      return <CheckSquare {...props} />;
    case "file-text":
      return <FileText {...props} />;
    case "calendar-folder":
      return <CalendarClock {...props} />;
    case "sparkles":
      return <Sparkles {...props} />;
  }
}

export function ComingSoonModal({
  module,
  open,
  onClose,
  onSelectModule,
}: ComingSoonModalProps) {
  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && module && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="coming-soon-modal-title"
        >
          {/* Frosted backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/45 backdrop-blur-md"
          />

          {/* Apple-style frosted modal sheet */}
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.97 }}
            transition={{ type: "spring", stiffness: 360, damping: 30 }}
            className="relative z-10 w-full max-w-lg overflow-hidden rounded-[28px] border border-[var(--border-glass)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-glass)] sm:p-8"
          >
            {/* Subtle Mango iridescent top aura */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-24 right-0 h-48 w-64 rounded-full opacity-25 blur-3xl"
              style={{ background: BRAND.colors.gradients.iridescent }}
            />

            <div className="relative flex items-start justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div
                  className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
                  style={{
                    boxShadow: `0 8px 24px -10px ${module.accentColor}66`,
                  }}
                >
                  {renderModuleIcon(module.icon, module.accentColor)}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span
                      className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold tracking-wide uppercase"
                      style={{
                        backgroundColor: `${module.accentColor}1A`,
                        color: module.accentColor,
                      }}
                    >
                      {module.badge}
                    </span>
                    <span className="tabular-nums text-xs font-medium text-[var(--text-secondary)]">
                      {module.eta}
                    </span>
                  </div>
                  <h2
                    id="coming-soon-modal-title"
                    className="mt-1 text-xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-2xl"
                  >
                    {module.title}
                  </h2>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close modal"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <p className="relative mt-4 text-base font-medium text-[var(--text-primary)]">
              {module.tagline}
            </p>
            <p className="relative mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
              {module.description}
            </p>

            <div className="relative mt-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
              <p className="text-xs font-semibold tracking-wide text-[var(--text-secondary)] uppercase">
                What&apos;s arriving in {module.shortTitle}
              </p>
              <ul className="mt-3 space-y-2.5">
                {module.highlights.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2.5 text-sm text-[var(--text-primary)]"
                  >
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0"
                      style={{ color: module.accentColor }}
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            {onSelectModule && (
              <div className="relative mt-5 flex flex-wrap gap-1.5">
                {UPCOMING_MODULES.map((item) => {
                  const selected = item.id === module.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectModule(item)}
                      className={`rounded-full px-2.5 py-1 text-xs font-medium transition-colors ${
                        selected
                          ? "bg-[var(--text-primary)] text-[var(--bg-surface)]"
                          : "bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      {item.shortTitle}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="relative mt-6 flex items-center justify-between gap-3">
              <span className="text-xs text-[var(--text-secondary)]">
                {BRAND.name} &middot; Roadmap Preview
              </span>
              <PillButton variant="mango" size="md" onClick={onClose}>
                Got it
              </PillButton>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
