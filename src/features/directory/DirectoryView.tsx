"use client";

import React, { useMemo, useState } from "react";
import {
  Globe,
  Layers,
  Pin,
  Plus,
  RotateCcw,
  Search,
  Star,
  Users,
} from "lucide-react";
import { GlassCard } from "@/components/ui/GlassCard";
import { PillButton } from "@/components/ui/PillButton";
import type { DirectoryEntry } from "@/types/workspace";
import { DirectoryDetailPanel } from "./DirectoryDetailPanel";
import { DirectoryEntryModal } from "./DirectoryEntryModal";

type FilterTab = "all" | "person" | "space" | "link";

const STATUS_DOT = {
  online: "#30D158",
  focus: "#FF9F0A",
  away: "#FFD60A",
  offline: "#8E8E93",
} as const;

interface DirectoryViewProps {
  entries: DirectoryEntry[];
  selectedId: string | null;
  onSelectId: (id: string | null) => void;
  onUpsertEntry: (entry: DirectoryEntry) => void;
  onDeleteEntry: (id: string) => void;
  onTogglePin: (id: string) => void;
  onResetStarters: () => void;
}

export function DirectoryView({
  entries,
  selectedId,
  onSelectId,
  onUpsertEntry,
  onDeleteEntry,
  onTogglePin,
  onResetStarters,
}: DirectoryViewProps) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<FilterTab>("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<DirectoryEntry | null>(null);

  const counts = useMemo(
    () => ({
      all: entries.length,
      person: entries.filter((e) => e.type === "person").length,
      space: entries.filter((e) => e.type === "space").length,
      link: entries.filter((e) => e.type === "link").length,
    }),
    [entries]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries.filter((entry) => {
      if (filter !== "all" && entry.type !== filter) return false;
      if (!q) return true;
      const haystack =
        entry.type === "person"
          ? `${entry.name} ${entry.handle} ${entry.role} ${entry.bio ?? ""} ${entry.tags.join(" ")}`
          : entry.type === "space"
          ? `${entry.name} ${entry.description} ${entry.tags.join(" ")}`
          : `${entry.title} ${entry.url} ${entry.category} ${entry.description} ${entry.tags.join(" ")}`;
      return haystack.toLowerCase().includes(q);
    });
  }, [entries, filter, query]);

  const selectedEntry = useMemo(
    () => entries.find((e) => e.id === selectedId) ?? null,
    [entries, selectedId]
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FF9F0A]/15 px-3 py-1 text-xs font-semibold text-[#FF9F0A]">
            <Users className="h-3.5 w-3.5" aria-hidden="true" />
            Live Directory
          </span>
          <h1 className="mt-2.5 text-3xl font-semibold tracking-[-0.03em] text-[var(--text-primary)] sm:text-4xl">
            People, Spaces &amp; Links
          </h1>
          <p className="mt-1.5 text-base text-[var(--text-secondary)] sm:text-lg">
            Your circle, active rooms, and shared links in one place.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <PillButton
            variant="ghost"
            size="sm"
            onClick={onResetStarters}
            title="Restore sample Directory entries"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset Demo</span>
          </PillButton>
          <PillButton
            variant="mango"
            size="md"
            onClick={() => {
              setEditingEntry(null);
              setModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add Entry</span>
          </PillButton>
        </div>
      </div>

      {/* Search & Filter Pills */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="relative flex-1 md:max-w-md">
          <Search
            className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[var(--text-secondary)]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search people, @handles, spaces, tags..."
            aria-label="Search directory"
            className="h-11 w-full rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] pr-4 pl-10 text-sm text-[var(--text-primary)] shadow-xs placeholder:text-[var(--text-secondary)]"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: "all", label: "All" },
              { id: "person", label: "People" },
              { id: "space", label: "Spaces" },
              { id: "link", label: "Links" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3.5 text-xs font-medium transition ${
                filter === tab.id
                  ? "bg-[#1D1D1F] text-[#F5F5F7] dark:bg-[#F5F5F7] dark:text-[#0B0B0F]"
                  : "border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <span>{tab.label}</span>
              <span className="tabular-nums opacity-70">{counts[tab.id]}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Main Grid + Contextual Panel */}
      <div className="flex items-start gap-6">
        <div className="min-w-0 flex-1">
          {filtered.length === 0 ? (
            <GlassCard
              variant="default"
              radius="xl"
              padding="lg"
              className="text-center"
            >
              <p className="text-base font-semibold text-[var(--text-primary)]">
                No matching directory entries
              </p>
              <p className="mt-1 text-sm text-[var(--text-secondary)]">
                Try adjusting your search or add a new person, space, or link.
              </p>
              <div className="mt-4 flex justify-center gap-2">
                <PillButton
                  variant="glass"
                  size="sm"
                  onClick={() => {
                    setQuery("");
                    setFilter("all");
                  }}
                >
                  Clear Filters
                </PillButton>
                <PillButton
                  variant="mango"
                  size="sm"
                  onClick={() => {
                    setEditingEntry(null);
                    setModalOpen(true);
                  }}
                >
                  Add Entry
                </PillButton>
              </div>
            </GlassCard>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:gap-4 sm:grid-cols-2 lg:grid-cols-2 2xl:grid-cols-3">
              {filtered.map((entry) => {
                const isSelected = entry.id === selectedId;
                const isPinned =
                  entry.type === "person" ? entry.isFavorite : entry.pinned;

                return (
                  <GlassCard
                    key={entry.id}
                    variant={isSelected ? "iridescent" : "default"}
                    radius="lg"
                    padding="none"
                    interactive
                    onClick={() => onSelectId(entry.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onSelectId(entry.id);
                      }
                    }}
                    className="cursor-pointer p-3.5 text-left sm:p-6"
                  >
                    <div className="flex items-start justify-between gap-2.5 sm:gap-3">
                      <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
                        {entry.type === "person" ? (
                          <div
                            className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-semibold text-white sm:h-11 sm:w-11 sm:rounded-2xl sm:text-sm"
                            style={{ backgroundColor: entry.avatarColor }}
                          >
                            {entry.name
                              .split(" ")
                              .map((p) => p[0])
                              .join("")
                              .slice(0, 2)
                              .toUpperCase()}
                            <span
                              className="absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-[var(--bg-surface)] sm:h-3 sm:w-3"
                              style={{
                                backgroundColor: STATUS_DOT[entry.status],
                              }}
                            />
                          </div>
                        ) : entry.type === "space" ? (
                          <div
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white sm:h-11 sm:w-11 sm:rounded-2xl"
                            style={{ backgroundColor: entry.color }}
                          >
                            <Layers className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
                          </div>
                        ) : (
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[#FF6B4A] sm:h-11 sm:w-11 sm:rounded-2xl">
                            <Globe className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
                          </div>
                        )}

                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-[var(--text-primary)] sm:text-base">
                            {entry.type === "link" ? entry.title : entry.name}
                          </p>
                          <p className="truncate text-xs text-[var(--text-secondary)] sm:text-sm">
                            {entry.type === "person"
                              ? entry.role
                              : entry.type === "space"
                              ? `${entry.memberCount} members · ${entry.visibility}`
                              : entry.category}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        aria-label={isPinned ? "Unpin entry" : "Pin entry"}
                        onClick={(e) => {
                          e.stopPropagation();
                          onTogglePin(entry.id);
                        }}
                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--text-secondary)] transition hover:bg-[var(--border-subtle)] hover:text-[var(--text-primary)]"
                      >
                        {entry.type === "person" ? (
                          <Star
                            className={`h-4 w-4 ${
                              isPinned ? "fill-[#FF9F0A] text-[#FF9F0A]" : ""
                            }`}
                            aria-hidden="true"
                          />
                        ) : (
                          <Pin
                            className={`h-4 w-4 ${
                              isPinned ? "text-[#FF6B4A]" : ""
                            }`}
                            aria-hidden="true"
                          />
                        )}
                      </button>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-1.5">
                      {entry.type === "person" && (
                        <span className="rounded-full bg-[var(--bg-canvas)] px-2.5 py-0.5 text-xs font-medium text-[var(--text-secondary)]">
                          {entry.handle}
                        </span>
                      )}
                      {entry.tags.slice(0, 2).map((tag) => (
                        <span
                          key={tag}
                          className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-0.5 text-xs font-medium text-[var(--text-secondary)]"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </GlassCard>
                );
              })}
            </div>
          )}
        </div>

        <DirectoryDetailPanel
          entry={selectedEntry}
          onClose={() => onSelectId(null)}
          onEdit={(entry) => {
            setEditingEntry(entry);
            setModalOpen(true);
          }}
          onDelete={(id) => {
            onDeleteEntry(id);
            if (selectedId === id) onSelectId(null);
          }}
          onTogglePin={onTogglePin}
        />
      </div>

      <DirectoryEntryModal
        open={modalOpen}
        editingEntry={editingEntry}
        onClose={() => {
          setModalOpen(false);
          setEditingEntry(null);
        }}
        onSave={onUpsertEntry}
      />
    </div>
  );
}
