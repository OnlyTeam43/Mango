"use client";

import React, { useState } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  Globe,
  Layers,
  Pencil,
  Pin,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { PillButton } from "@/components/ui/PillButton";
import type { DirectoryEntry } from "@/types/workspace";

interface DirectoryDetailPanelProps {
  entry: DirectoryEntry | null;
  onClose: () => void;
  onEdit: (entry: DirectoryEntry) => void;
  onDelete: (id: string) => void;
  onTogglePin: (id: string) => void;
}

const STATUS_META = {
  online: { label: "Online", color: "#30D158" },
  focus: { label: "Focusing", color: "#FF9F0A" },
  away: { label: "Away", color: "#FFD60A" },
  offline: { label: "Offline", color: "#8E8E93" },
} as const;

export function DirectoryDetailPanel({
  entry,
  onClose,
  onEdit,
  onDelete,
  onTogglePin,
}: DirectoryDetailPanelProps) {
  const [copied, setCopied] = useState(false);

  if (!entry) return null;

  const isPinned = entry.type === "person" ? entry.isFavorite : entry.pinned;

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  };

  const panelBody = (
    <div className="flex h-full flex-col justify-between gap-6">
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            {entry.type === "person" ? (
              <div
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-base font-semibold text-white shadow-sm"
                style={{ backgroundColor: entry.avatarColor }}
              >
                {entry.name
                  .split(" ")
                  .map((p) => p[0])
                  .join("")
                  .slice(0, 2)
                  .toUpperCase()}
              </div>
            ) : entry.type === "space" ? (
              <div
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white shadow-sm"
                style={{ backgroundColor: entry.color }}
              >
                <Layers className="h-5 w-5" aria-hidden="true" />
              </div>
            ) : (
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[#FF6B4A]">
                <Globe className="h-5 w-5" aria-hidden="true" />
              </div>
            )}

            <div className="min-w-0">
              <span className="text-[11px] font-semibold tracking-wider text-[var(--text-secondary)] uppercase">
                {entry.type}
              </span>
              <h3 className="truncate text-lg font-semibold text-[var(--text-primary)]">
                {entry.type === "link" ? entry.title : entry.name}
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close details"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Specific Metadata */}
        {entry.type === "person" && (
          <div className="mt-5 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1 text-xs font-medium text-[var(--text-primary)]">
                {entry.handle}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1 text-xs font-medium text-[var(--text-primary)]">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: STATUS_META[entry.status].color }}
                />
                {STATUS_META[entry.status].label}
              </span>
              {entry.timezone && (
                <span className="text-xs text-[var(--text-secondary)]">
                  {entry.timezone}
                </span>
              )}
            </div>
            <div>
              <p className="text-xs font-semibold tracking-wide text-[var(--text-secondary)] uppercase">
                Role
              </p>
              <p className="mt-1 text-sm font-medium text-[var(--text-primary)]">
                {entry.role}
              </p>
            </div>
            {entry.bio && (
              <div>
                <p className="text-xs font-semibold tracking-wide text-[var(--text-secondary)] uppercase">
                  About
                </p>
                <p className="mt-1 text-sm leading-relaxed text-[var(--text-secondary)]">
                  {entry.bio}
                </p>
              </div>
            )}
          </div>
        )}

        {entry.type === "space" && (
          <div className="mt-5 space-y-4">
            <div className="flex items-center gap-2">
              <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1 text-xs font-medium capitalize text-[var(--text-primary)]">
                {entry.visibility} space
              </span>
              <span className="tabular-nums text-xs text-[var(--text-secondary)]">
                {entry.memberCount} members
              </span>
            </div>
            <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
              {entry.description || "No description provided yet."}
            </p>
          </div>
        )}

        {entry.type === "link" && (
          <div className="mt-5 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-[#FF9F0A]/15 px-3 py-1 text-xs font-semibold text-[#FF9F0A]">
                {entry.category}
              </span>
              {entry.addedBy && (
                <span className="text-xs text-[var(--text-secondary)]">
                  Shared by {entry.addedBy}
                </span>
              )}
            </div>
            <p className="break-all rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs text-[var(--text-secondary)]">
              {entry.url}
            </p>
            {entry.description && (
              <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                {entry.description}
              </p>
            )}
          </div>
        )}

        {entry.tags.length > 0 && (
          <div className="mt-5">
            <p className="text-xs font-semibold tracking-wide text-[var(--text-secondary)] uppercase">
              Tags
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {entry.tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)]"
                >
                  {tag}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="space-y-2.5 border-t border-[var(--border-subtle)] pt-4">
        <div className="flex flex-wrap gap-2">
          <PillButton
            variant="glass"
            size="sm"
            onClick={() => onTogglePin(entry.id)}
          >
            {entry.type === "person" ? (
              <Star
                className={`h-3.5 w-3.5 ${
                  isPinned ? "fill-[#FF9F0A] text-[#FF9F0A]" : ""
                }`}
                aria-hidden="true"
              />
            ) : (
              <Pin
                className={`h-3.5 w-3.5 ${
                  isPinned ? "text-[#FF6B4A]" : ""
                }`}
                aria-hidden="true"
              />
            )}
            <span>{isPinned ? "Pinned" : "Pin"}</span>
          </PillButton>

          {(entry.type === "person" || entry.type === "link") && (
            <PillButton
              variant="glass"
              size="sm"
              onClick={() =>
                handleCopy(entry.type === "person" ? entry.handle : entry.url)
              }
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-[#30D158]" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>
                {copied
                  ? "Copied"
                  : entry.type === "person"
                  ? "Copy Handle"
                  : "Copy URL"}
              </span>
            </PillButton>
          )}

          {entry.type === "link" && (
            <a
              href={entry.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[#FF9F0A]/15 px-3.5 text-xs font-semibold text-[#FF9F0A] transition hover:bg-[#FF9F0A]/25"
            >
              <span>Open</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          )}
        </div>

        <div className="flex items-center justify-between pt-1">
          <PillButton
            variant="outline"
            size="sm"
            onClick={() => onEdit(entry)}
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Edit</span>
          </PillButton>

          <button
            type="button"
            onClick={() => onDelete(entry.id)}
            className="inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-medium text-[#FF375F] transition hover:bg-[#FF375F]/10"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Remove</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop right contextual panel */}
      <aside className="hidden w-80 shrink-0 rounded-[24px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-bento)] xl:block">
        {panelBody}
      </aside>

      {/* Mobile & tablet frosted bottom sheet */}
      <AnimatePresence>
        <div className="fixed inset-0 z-50 flex items-end justify-center xl:hidden">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/40 backdrop-blur-sm"
          />
          <motion.div
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", stiffness: 360, damping: 32 }}
            className="relative z-10 max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-t-[28px] border border-[var(--border-glass)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-glass)]"
          >
            {panelBody}
          </motion.div>
        </div>
      </AnimatePresence>
    </>
  );
}
