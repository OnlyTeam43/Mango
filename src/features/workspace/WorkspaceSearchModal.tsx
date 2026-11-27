"use client";

import React, { useEffect, useMemo, useState } from "react";
import { FileText, Lock, Rocket, Search, Users, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { UPCOMING_MODULES } from "@/config/brand";
import type {
  CrmRecord,
  DirectoryEntry,
  UpcomingModule,
  WorkspaceDoc,
} from "@/types/workspace";

interface WorkspaceSearchModalProps {
  open: boolean;
  onClose: () => void;
  isPro?: boolean;
  entries: DirectoryEntry[];
  crmRecords: CrmRecord[];
  docs?: WorkspaceDoc[];
  onSelectEntry: (id: string) => void;
  onSelectCrmRecord: (id: string) => void;
  onSelectDoc?: (id: string) => void;
  onSelectUpcoming: (mod: UpcomingModule) => void;
}

function WorkspaceSearchContent({
  onClose,
  isPro = false,
  entries,
  crmRecords,
  docs = [],
  onSelectEntry,
  onSelectCrmRecord,
  onSelectDoc,
  onSelectUpcoming,
}: Omit<WorkspaceSearchModalProps, "open">) {
  const [query, setQuery] = useState("");

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const matchingCrm = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return crmRecords.slice(0, 4);
    return crmRecords
      .filter((rec) =>
        `${rec.name} ${rec.company} ${rec.track} ${rec.audienceSegment}`
          .toLowerCase()
          .includes(q)
      )
      .slice(0, 6);
  }, [crmRecords, query]);

  const matchingEntries = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return entries.slice(0, 4);
    return entries
      .filter((entry) => {
        const text =
          entry.type === "link"
            ? `${entry.title} ${entry.category}`
            : `${entry.name} ${entry.type === "person" ? entry.role : entry.description}`;
        return text.toLowerCase().includes(q);
      })
      .slice(0, 5);
  }, [entries, query]);

  const matchingDocs = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return docs.slice(0, 3);
    return docs
      .filter((doc) =>
        `${doc.title} ${doc.content} ${doc.tags.join(" ")}`
          .toLowerCase()
          .includes(q)
      )
      .slice(0, 4);
  }, [docs, query]);

  const matchingUpcoming = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return UPCOMING_MODULES.slice(0, 3);
    return UPCOMING_MODULES.filter((m) =>
      `${m.title} ${m.tagline}`.toLowerCase().includes(q)
    );
  }, [query]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center p-4 pt-16 sm:pt-24"
      role="dialog"
      aria-modal="true"
      aria-label="Workspace quick search"
    >
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 bg-black/45 backdrop-blur-md"
      />

      <motion.div
        initial={{ opacity: 0, y: -12, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -8, scale: 0.98 }}
        transition={{ duration: 0.18 }}
        className="relative z-10 w-full max-w-xl overflow-hidden rounded-[24px] border border-[var(--border-glass)] bg-[var(--bg-surface)] shadow-[var(--shadow-glass)]"
      >
        <div className="flex items-center gap-3 border-b border-[var(--border-subtle)] px-4 py-3.5">
          <Search
            className="h-4 w-4 shrink-0 text-[var(--text-secondary)]"
            aria-hidden="true"
          />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Mango Space CRM, Directory, or roadmap..."
            className="min-w-0 flex-1 bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--border-subtle)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="max-h-[60vh] space-y-4 overflow-y-auto p-3">
          {matchingCrm.length > 0 && (
            <div>
              <p className="px-2.5 text-[11px] font-semibold tracking-wider text-[var(--text-secondary)] uppercase">
                Mango Space · CRM
              </p>
              <div className="mt-1.5 space-y-1">
                {matchingCrm.map((rec) => (
                  <button
                    key={rec.id}
                    type="button"
                    onClick={() => {
                      onSelectCrmRecord(rec.id);
                      onClose();
                    }}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left transition hover:bg-[var(--border-subtle)]"
                  >
                    <span className="flex items-center gap-2.5">
                      <Rocket
                        className="h-4 w-4 text-[#FF6B4A]"
                        aria-hidden="true"
                      />
                      <span className="text-sm font-medium text-[var(--text-primary)]">
                        {rec.name}
                      </span>
                    </span>
                    <span className="rounded-full bg-[var(--bg-canvas)] px-2 py-0.5 text-[11px] text-[var(--text-secondary)]">
                      {rec.track}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {isPro && matchingEntries.length > 0 && (
            <div>
              <p className="px-2.5 text-[11px] font-semibold tracking-wider text-[var(--text-secondary)] uppercase">
                Directory
              </p>
              <div className="mt-1.5 space-y-1">
                {matchingEntries.map((entry) => (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => {
                      onSelectEntry(entry.id);
                      onClose();
                    }}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left transition hover:bg-[var(--border-subtle)]"
                  >
                    <span className="flex items-center gap-2.5">
                      <Users
                        className="h-4 w-4 text-[#FF9F0A]"
                        aria-hidden="true"
                      />
                      <span className="text-sm font-medium text-[var(--text-primary)]">
                        {entry.type === "link" ? entry.title : entry.name}
                      </span>
                    </span>
                    <span className="rounded-full bg-[var(--bg-canvas)] px-2 py-0.5 text-[11px] capitalize text-[var(--text-secondary)]">
                      {entry.type}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {matchingDocs.length > 0 && (
            <div>
              <p className="px-2.5 text-[11px] font-semibold tracking-wider text-[var(--text-secondary)] uppercase">
                Notes &amp; Docs
              </p>
              <div className="mt-1.5 space-y-1">
                {matchingDocs.map((doc) => (
                  <button
                    key={doc.id}
                    type="button"
                    onClick={() => {
                      onSelectDoc?.(doc.id);
                      onClose();
                    }}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left transition hover:bg-[var(--border-subtle)]"
                  >
                    <span className="flex items-center gap-2.5">
                      <FileText
                        className="h-4 w-4 text-[#AF52DE]"
                        aria-hidden="true"
                      />
                      <span className="text-sm font-medium text-[var(--text-primary)]">
                        {doc.title}
                      </span>
                    </span>
                    <span className="rounded-full bg-[var(--bg-canvas)] px-2 py-0.5 text-[11px] capitalize text-[var(--text-secondary)]">
                      {doc.folder}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {isPro && matchingUpcoming.length > 0 && (
            <div>
              <p className="px-2.5 text-[11px] font-semibold tracking-wider text-[var(--text-secondary)] uppercase">
                Coming Soon Modules
              </p>
              <div className="mt-1.5 space-y-1">
                {matchingUpcoming.map((mod) => (
                  <button
                    key={mod.id}
                    type="button"
                    onClick={() => {
                      onSelectUpcoming(mod);
                      onClose();
                    }}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left transition hover:bg-[var(--border-subtle)]"
                  >
                    <span className="text-sm text-[var(--text-secondary)]">
                      {mod.title}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-canvas)] px-2 py-0.5 text-[10px] text-[var(--text-secondary)]">
                      <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                      {mod.eta}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}

export function WorkspaceSearchModal({
  open,
  onClose,
  isPro = false,
  entries,
  crmRecords,
  docs,
  onSelectEntry,
  onSelectCrmRecord,
  onSelectDoc,
  onSelectUpcoming,
}: WorkspaceSearchModalProps) {
  return (
    <AnimatePresence>
      {open && (
        <WorkspaceSearchContent
          onClose={onClose}
          isPro={isPro}
          entries={entries}
          crmRecords={crmRecords}
          docs={docs}
          onSelectEntry={onSelectEntry}
          onSelectCrmRecord={onSelectCrmRecord}
          onSelectDoc={onSelectDoc}
          onSelectUpcoming={onSelectUpcoming}
        />
      )}
    </AnimatePresence>
  );
}
