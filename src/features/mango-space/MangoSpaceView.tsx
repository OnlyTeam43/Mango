"use client";

import React, { useMemo, useState } from "react";
import {
  Building2,
  Calendar,
  Columns3,
  LayoutGrid,
  List,
  Pin,
  Plus,
  Rocket,
  RotateCcw,
  Search,
  Sparkles,
} from "lucide-react";
import { GlassCard } from "@/components/ui/GlassCard";
import { PillButton } from "@/components/ui/PillButton";
import type {
  CrmFolder,
  CrmInteraction,
  CrmRecord,
  CrmStage,
} from "@/types/workspace";
import { CRM_FOLDERS, CRM_STAGES, getFolderMeta, getStageMeta } from "./constants";
import { CrmInspectorPanel } from "./CrmInspectorPanel";
import { CrmRecordModal } from "./CrmRecordModal";

type FolderFilter = "all" | CrmFolder;
type ViewMode = "cards" | "list" | "pipeline";

interface MangoSpaceViewProps {
  records: CrmRecord[];
  selectedId: string | null;
  onSelectId: (id: string | null) => void;
  onUpsertRecord: (record: CrmRecord) => void;
  onDeleteRecord: (id: string) => void;
  onTogglePin: (id: string) => void;
  onChangeStage: (id: string, stage: CrmStage) => void;
  onAddInteraction: (
    id: string,
    channel: CrmInteraction["channel"],
    note: string
  ) => void;
  onResetStarters: () => void;
}

export function MangoSpaceView({
  records,
  selectedId,
  onSelectId,
  onUpsertRecord,
  onDeleteRecord,
  onTogglePin,
  onChangeStage,
  onAddInteraction,
  onResetStarters,
}: MangoSpaceViewProps) {
  const [folderFilter, setFolderFilter] = useState<FolderFilter>("all");
  const [trackFilter, setTrackFilter] = useState<string>("all");
  const [stageFilter, setStageFilter] = useState<CrmStage | "all">("all");
  const [query, setQuery] = useState("");
  const [viewMode, setViewMode] = useState<ViewMode>("cards");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<CrmRecord | null>(null);

  const empireCount = useMemo(
    () => records.filter((r) => r.folder === "empire").length,
    [records]
  );
  const cashflowCount = useMemo(
    () => records.filter((r) => r.folder === "cashflow").length,
    [records]
  );

  const availableTracks = useMemo(() => {
    if (folderFilter === "all") {
      return [...CRM_FOLDERS[0].tracks, ...CRM_FOLDERS[1].tracks];
    }
    return getFolderMeta(folderFilter).tracks;
  }, [folderFilter]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return records.filter((rec) => {
      if (folderFilter !== "all" && rec.folder !== folderFilter) return false;
      if (trackFilter !== "all" && rec.track !== trackFilter) return false;
      if (stageFilter !== "all" && rec.stage !== stageFilter) return false;
      if (!q) return true;
      const haystack = `${rec.name} ${rec.company} ${rec.role} ${rec.track} ${rec.audienceSegment} ${rec.industry} ${rec.tags.join(" ")}`;
      return haystack.toLowerCase().includes(q);
    });
  }, [records, folderFilter, trackFilter, stageFilter, query]);

  const selectedRecord = useMemo(
    () => records.find((r) => r.id === selectedId) ?? null,
    [records, selectedId]
  );

  const openCreateModal = (presetFolder?: CrmFolder) => {
    if (presetFolder) setFolderFilter(presetFolder);
    setEditingRecord(null);
    setModalOpen(true);
  };

  return (
    <div className="space-y-6">
      {/* Header with prominent + Create button */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FF9F0A]/15 px-3 py-1 text-xs font-semibold text-[#FF9F0A]">
            <Rocket className="h-3.5 w-3.5" aria-hidden="true" />
            Mango Space · CRM
          </span>
          <h1 className="mt-2.5 text-3xl font-semibold tracking-[-0.03em] text-[var(--text-primary)] sm:text-4xl">
            Empire &amp; Cashflow CRM
          </h1>
          <p className="mt-1.5 text-base text-[var(--text-secondary)] sm:text-lg">
            Target audiences, key people, and deals across both goals.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <PillButton
            variant="ghost"
            size="sm"
            onClick={onResetStarters}
            title="Restore sample CRM records"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset</span>
          </PillButton>
          <PillButton
            variant="mango"
            size="md"
            onClick={() => openCreateModal()}
            aria-label="Create new CRM record"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>New Record</span>
          </PillButton>
        </div>
      </div>

      {/* Dual Folder Bento Switcher */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <button
          type="button"
          onClick={() => {
            setFolderFilter("all");
            setTrackFilter("all");
          }}
          className={`flex items-center justify-between rounded-[20px] border p-4 text-left transition ${
            folderFilter === "all"
              ? "border-[#FF9F0A] bg-[var(--bg-surface)] shadow-[var(--shadow-bento)]"
              : "border-[var(--border-subtle)] bg-[var(--bg-surface)]/70 hover:border-[var(--border-strong)]"
          }`}
        >
          <div>
            <p className="text-sm font-semibold text-[var(--text-primary)]">
              All Records
            </p>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              Combined CRM pipeline
            </p>
          </div>
          <span className="tabular-nums rounded-full bg-[var(--bg-canvas)] px-3 py-1 text-sm font-semibold text-[var(--text-primary)]">
            {records.length}
          </span>
        </button>

        {CRM_FOLDERS.map((folder) => {
          const active = folderFilter === folder.id;
          const count = folder.id === "empire" ? empireCount : cashflowCount;
          return (
            <div
              key={folder.id}
              onClick={() => {
                setFolderFilter(folder.id);
                setTrackFilter("all");
              }}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setFolderFilter(folder.id);
                  setTrackFilter("all");
                }
              }}
              className={`flex cursor-pointer items-center justify-between gap-3 rounded-[20px] border p-4 text-left transition ${
                active
                  ? "border-[#FF9F0A] bg-[var(--bg-surface)] shadow-[var(--shadow-bento)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface)]/70 hover:border-[var(--border-strong)]"
              }`}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <Sparkles
                    className="h-3.5 w-3.5 shrink-0"
                    style={{ color: folder.accent }}
                    aria-hidden="true"
                  />
                  <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                    {folder.title}
                  </p>
                </div>
                <p className="mt-0.5 truncate text-xs text-[var(--text-secondary)]">
                  {folder.subtitle}
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <span className="tabular-nums rounded-full bg-[var(--bg-canvas)] px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)]">
                  {count}
                </span>
                <button
                  type="button"
                  aria-label={`Add to ${folder.shortTitle}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    openCreateModal(folder.id);
                  }}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[var(--bg-canvas)] text-[var(--text-primary)] transition hover:bg-[#FF9F0A] hover:text-white"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Search + Track / Stage Filters + View Toggle */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
            <Search
              className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[var(--text-secondary)]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search people, companies, niches..."
              aria-label="Search Mango Space"
              className="h-10 w-full rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] pr-4 pl-10 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]"
            />
          </div>

          <select
            value={trackFilter}
            onChange={(e) => setTrackFilter(e.target.value)}
            aria-label="Filter by track"
            className="h-10 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 text-xs font-medium text-[var(--text-primary)]"
          >
            <option value="all">All Tracks</option>
            {availableTracks.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          <select
            value={stageFilter}
            onChange={(e) =>
              setStageFilter(e.target.value as CrmStage | "all")
            }
            aria-label="Filter by stage"
            className="h-10 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 text-xs font-medium text-[var(--text-primary)]"
          >
            <option value="all">All Stages</option>
            {CRM_STAGES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </div>

        {/* View switcher: Cards | List | Pipeline */}
        <div className="inline-flex items-center gap-1 self-start rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1">
          {(
            [
              { id: "cards", label: "Cards", Icon: LayoutGrid },
              { id: "list", label: "List", Icon: List },
              { id: "pipeline", label: "Pipeline", Icon: Columns3 },
            ] as const
          ).map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setViewMode(id)}
              className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition ${
                viewMode === id
                  ? "bg-[#1D1D1F] text-[#F5F5F7] dark:bg-[#F5F5F7] dark:text-[#0B0B0F]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Main CRM View + Contextual Inspector */}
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
                No matching records
              </p>
              <p className="mt-1 text-sm text-[var(--text-secondary)]">
                Adjust filters or click + New Record to add someone.
              </p>
              <div className="mt-4 flex justify-center gap-2">
                <PillButton
                  variant="glass"
                  size="sm"
                  onClick={() => {
                    setQuery("");
                    setTrackFilter("all");
                    setStageFilter("all");
                  }}
                >
                  Clear Filters
                </PillButton>
                <PillButton
                  variant="mango"
                  size="sm"
                  onClick={() => openCreateModal()}
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>New Record</span>
                </PillButton>
              </div>
            </GlassCard>
          ) : viewMode === "cards" ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-3">
              {filtered.map((rec) => {
                const isSelected = rec.id === selectedId;
                const stageMeta = getStageMeta(rec.stage);
                const folderMeta = getFolderMeta(rec.folder);

                return (
                  <GlassCard
                    key={rec.id}
                    variant={isSelected ? "iridescent" : "default"}
                    radius="lg"
                    padding="md"
                    interactive
                    onClick={() => onSelectId(rec.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onSelectId(rec.id);
                      }
                    }}
                    className="cursor-pointer text-left"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                          style={{
                            backgroundColor: `${folderMeta.accent}1A`,
                            color: folderMeta.accent,
                          }}
                        >
                          {rec.track}
                        </span>
                        <span
                          className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                          style={{
                            backgroundColor: `${stageMeta.color}1A`,
                            color: stageMeta.color,
                          }}
                        >
                          {stageMeta.label}
                        </span>
                      </div>

                      <button
                        type="button"
                        aria-label={rec.pinned ? "Unpin record" : "Pin record"}
                        onClick={(e) => {
                          e.stopPropagation();
                          onTogglePin(rec.id);
                        }}
                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--border-subtle)]"
                      >
                        <Pin
                          className={`h-3.5 w-3.5 ${
                            rec.pinned ? "text-[#FF6B4A]" : ""
                          }`}
                          aria-hidden="true"
                        />
                      </button>
                    </div>

                    <h3 className="mt-3 truncate text-base font-semibold text-[var(--text-primary)]">
                      {rec.name}
                    </h3>
                    <p className="mt-0.5 truncate text-sm text-[var(--text-secondary)]">
                      {[rec.role, rec.company].filter(Boolean).join(" · ") ||
                        rec.audienceSegment ||
                        rec.kind}
                    </p>

                    <div className="mt-4 flex items-center justify-between border-t border-[var(--border-subtle)] pt-3 text-xs text-[var(--text-secondary)]">
                      <span className="font-medium text-[var(--text-primary)]">
                        {rec.estimatedValue || "Target"}
                      </span>
                      {rec.followUpDate && (
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Calendar className="h-3 w-3" aria-hidden="true" />
                          {rec.followUpDate}
                        </span>
                      )}
                    </div>
                  </GlassCard>
                );
              })}
            </div>
          ) : viewMode === "list" ? (
            <div className="overflow-hidden rounded-[24px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-[var(--shadow-bento)]">
              <div className="divide-y divide-[var(--border-subtle)]">
                {filtered.map((rec) => {
                  const stageMeta = getStageMeta(rec.stage);
                  return (
                    <button
                      key={rec.id}
                      type="button"
                      onClick={() => onSelectId(rec.id)}
                      className={`flex w-full flex-col justify-between gap-2 px-5 py-4 text-left transition hover:bg-[var(--bg-canvas)]/70 sm:flex-row sm:items-center ${
                        rec.id === selectedId ? "bg-[#FF9F0A]/8" : ""
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                          {rec.name}
                        </p>
                        <p className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-[var(--text-secondary)]">
                          <Building2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                          <span>
                            {[rec.company, rec.track].filter(Boolean).join(" · ")}
                          </span>
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-3">
                        {rec.estimatedValue && (
                          <span className="text-xs font-medium text-[var(--text-primary)]">
                            {rec.estimatedValue}
                          </span>
                        )}
                        <span
                          className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                          style={{
                            backgroundColor: `${stageMeta.color}1A`,
                            color: stageMeta.color,
                          }}
                        >
                          {stageMeta.label}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            /* Pipeline Columns View */
            <div className="flex gap-4 overflow-x-auto pb-4">
              {CRM_STAGES.slice(0, 6).map((stageCol) => {
                const colItems = filtered.filter((r) => r.stage === stageCol.id);
                return (
                  <div
                    key={stageCol.id}
                    className="w-72 shrink-0 rounded-[24px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]/70 p-3.5"
                  >
                    <div className="flex items-center justify-between px-1 pb-3">
                      <span
                        className="text-xs font-semibold uppercase tracking-wide"
                        style={{ color: stageCol.color }}
                      >
                        {stageCol.label}
                      </span>
                      <span className="tabular-nums rounded-full bg-[var(--bg-canvas)] px-2 py-0.5 text-xs font-semibold text-[var(--text-secondary)]">
                        {colItems.length}
                      </span>
                    </div>

                    <div className="space-y-2.5">
                      {colItems.map((rec) => (
                        <button
                          key={rec.id}
                          type="button"
                          onClick={() => onSelectId(rec.id)}
                          className={`w-full rounded-2xl border p-3.5 text-left transition ${
                            rec.id === selectedId
                              ? "border-[#FF9F0A] bg-[var(--bg-surface)]"
                              : "border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]"
                          }`}
                        >
                          <p className="text-xs font-medium text-[#FF9F0A]">
                            {rec.track}
                          </p>
                          <p className="mt-1 truncate text-sm font-semibold text-[var(--text-primary)]">
                            {rec.name}
                          </p>
                          <p className="mt-0.5 truncate text-xs text-[var(--text-secondary)]">
                            {rec.company || rec.estimatedValue || "Tap to inspect"}
                          </p>
                        </button>
                      ))}
                      {colItems.length === 0 && (
                        <div className="rounded-2xl border border-dashed border-[var(--border-subtle)] px-3 py-6 text-center text-xs text-[var(--text-secondary)]">
                          No items
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <CrmInspectorPanel
          record={selectedRecord}
          onClose={() => onSelectId(null)}
          onEdit={(rec) => {
            setEditingRecord(rec);
            setModalOpen(true);
          }}
          onDelete={(id) => {
            onDeleteRecord(id);
            if (selectedId === id) onSelectId(null);
          }}
          onTogglePin={onTogglePin}
          onChangeStage={onChangeStage}
          onAddInteraction={onAddInteraction}
        />
      </div>

      <CrmRecordModal
        open={modalOpen}
        defaultFolder={folderFilter === "all" ? "empire" : folderFilter}
        editingRecord={editingRecord}
        onClose={() => {
          setModalOpen(false);
          setEditingRecord(null);
        }}
        onSave={onUpsertRecord}
      />
    </div>
  );
}
