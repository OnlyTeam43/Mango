"use client";

import React, { useMemo, useState } from "react";
import {
  BarChart3,
  Building2,
  Calendar,
  Columns3,
  ExternalLink,
  List,
  MessageSquare,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Users,
} from "lucide-react";
import type {
  CrmAutomationRule,
  CrmFolder,
  CrmInteraction,
  CrmRecord,
  CrmStage,
  CrmTeamMember,
} from "@/types/workspace";
import { CrmAnalyticsPanel } from "./CrmAnalyticsPanel";
import { CrmEnrichImportModal } from "./CrmEnrichImportModal";
import { CrmInspectorPanel } from "./CrmInspectorPanel";
import { CrmOutreachPanel } from "./CrmOutreachPanel";
import { CrmRecordModal } from "./CrmRecordModal";
import { CrmTeamAutomationsPanel } from "./CrmTeamAutomationsPanel";
import {
  CRM_FOLDERS,
  CRM_STAGES,
  formatInrCompact,
  getFolderMeta,
  getStageMeta,
} from "./constants";
import {
  STARTER_AUTOMATIONS,
  STARTER_TEAM_MEMBERS,
  applyCrmAutomations,
} from "./seedData";

type ViewMode = "list" | "pipeline";
type CrmModuleTab = "pipeline" | "outreach" | "analytics" | "team";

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
  lockedFolder?: CrmFolder;
  hideFolderSwitcher?: boolean;
  teamMembers?: CrmTeamMember[];
  automations?: CrmAutomationRule[];
  onChangeTeam?: (next: CrmTeamMember[]) => void;
  onChangeAutomations?: (next: CrmAutomationRule[]) => void;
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
  lockedFolder,
  hideFolderSwitcher = false,
  teamMembers = STARTER_TEAM_MEMBERS,
  automations = STARTER_AUTOMATIONS,
  onChangeTeam,
  onChangeAutomations,
}: MangoSpaceViewProps) {
  const [moduleTab, setModuleTab] = useState<CrmModuleTab>("pipeline");
  const [folderFilter, setFolderFilter] = useState<CrmFolder>(
    lockedFolder ?? "empire"
  );
  const [trackFilter, setTrackFilter] = useState<string>("all");
  const [stageFilter, setStageFilter] = useState<CrmStage | "all">("all");
  const [query, setQuery] = useState("");
  const [viewMode, setViewMode] = useState<ViewMode>("list");
  const [modalOpen, setModalOpen] = useState(false);
  const [enrichOpen, setEnrichOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<CrmRecord | null>(null);

  const effectiveFolder = lockedFolder ?? folderFilter;

  const empireCount = useMemo(
    () => records.filter((r) => r.folder === "empire").length,
    [records]
  );
  const cashflowCount = useMemo(
    () => records.filter((r) => r.folder === "cashflow").length,
    [records]
  );

  const availableTracks = useMemo(
    () => getFolderMeta(effectiveFolder).tracks,
    [effectiveFolder]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return records.filter((rec) => {
      if (rec.folder !== effectiveFolder) return false;
      if (trackFilter !== "all" && rec.track !== trackFilter) return false;
      if (stageFilter !== "all" && rec.stage !== stageFilter) return false;
      if (!q) return true;
      const haystack = `${rec.name} ${rec.company} ${rec.role} ${rec.track} ${rec.propertyType} ${rec.audienceSegment} ${rec.location} ${rec.tags.join(" ")}`;
      return haystack.toLowerCase().includes(q);
    });
  }, [records, effectiveFolder, trackFilter, stageFilter, query]);

  const selectedRecord = useMemo(
    () => records.find((r) => r.id === selectedId) ?? null,
    [records, selectedId]
  );

  const openCreateModal = (presetFolder?: CrmFolder) => {
    if (presetFolder) setFolderFilter(presetFolder);
    setEditingRecord(null);
    setModalOpen(true);
  };

  const handleSaveWithAutomations = (record: CrmRecord) => {
    const isNew = !records.some((r) => r.id === record.id);
    const prev = records.find((r) => r.id === record.id);
    const event = isNew
      ? "lead_created"
      : prev && prev.stage !== record.stage
      ? "stage_changed"
      : null;

    if (!event) {
      onUpsertRecord(record);
      return;
    }

    const { record: automated, triggeredIds } = applyCrmAutomations(
      record,
      event,
      automations
    );
    onUpsertRecord(automated);
    if (triggeredIds.length > 0 && onChangeAutomations) {
      onChangeAutomations(
        automations.map((a) =>
          triggeredIds.includes(a.id) ? { ...a, runsCount: a.runsCount + 1 } : a
        )
      );
    }
  };

  const handleStageWithAutomations = (id: string, nextStage: CrmStage) => {
    const target = records.find((r) => r.id === id);
    if (!target) {
      onChangeStage(id, nextStage);
      return;
    }
    const prob = getStageMeta(nextStage).defaultProbability;
    const updated: CrmRecord = {
      ...target,
      stage: nextStage,
      probability: prob,
      updatedAt: new Date().toISOString(),
    };
    const { record: automated, triggeredIds } = applyCrmAutomations(
      updated,
      "stage_changed",
      automations
    );
    onUpsertRecord(automated);
    if (triggeredIds.length > 0 && onChangeAutomations) {
      onChangeAutomations(
        automations.map((a) =>
          triggeredIds.includes(a.id) ? { ...a, runsCount: a.runsCount + 1 } : a
        )
      );
    }
  };

  return (
    <div className="space-y-4">
      {/* Clean Commercial Header Bar + CRM Modules */}
      <div className="space-y-3 border-b border-[var(--border-subtle)] pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {!hideFolderSwitcher ? (
            <div className="flex flex-wrap items-center gap-4">
              {CRM_FOLDERS.map((folder) => {
                const active = effectiveFolder === folder.id;
                const count = folder.id === "empire" ? empireCount : cashflowCount;
                return (
                  <button
                    key={folder.id}
                    type="button"
                    title={`Open ${folder.title} in a new window`}
                    onClick={() => {
                      setFolderFilter(folder.id);
                      setTrackFilter("all");
                      window.open(
                        `/workspace/pillar/${folder.id}`,
                        "_blank",
                        "noopener,noreferrer"
                      );
                    }}
                    className={`inline-flex items-center gap-1.5 border-b-2 py-1.5 text-xs font-semibold whitespace-nowrap transition sm:text-sm ${
                      active
                        ? "border-[#FF9F0A] text-[var(--text-primary)]"
                        : "border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    <span>{folder.title}</span>
                    <span className="tabular-nums text-[11px] opacity-65">
                      ({count})
                    </span>
                    <ExternalLink className="h-3 w-3 shrink-0 opacity-60" aria-hidden="true" />
                  </button>
                );
              })}
            </div>
          ) : (
            <div />
          )}

          <div className="flex flex-wrap items-center gap-2">
            {!hideFolderSwitcher && (
              <button
                type="button"
                onClick={() => setEnrichOpen(true)}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)]"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#FF9F0A]" aria-hidden="true" />
                <span>AI Enrich / CSV</span>
              </button>
            )}

            <button
              type="button"
              onClick={onResetStarters}
              title="Restore sample CRM records"
              aria-label="Reset sample CRM records"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => openCreateModal()}
              aria-label="Create new CRM record"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#FF9F0A] px-3 text-xs font-semibold whitespace-nowrap text-white transition hover:brightness-105"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>New Record</span>
            </button>
          </div>
        </div>

        {/* CRM Suite Tabs + Pipeline Filters */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          {!hideFolderSwitcher ? (
            <div className="inline-flex flex-wrap rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5">
              {(
                [
                  { id: "pipeline", label: "Pipeline", Icon: List },
                  { id: "outreach", label: "Outreach & Due", Icon: MessageSquare },
                  { id: "analytics", label: "Forecast", Icon: BarChart3 },
                  { id: "team", label: "Team & Rules", Icon: Users },
                ] as const
              ).map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setModuleTab(id)}
                  className={`inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition ${
                    moduleTab === id
                      ? "bg-[#1D1D1F] text-[#F5F5F7] dark:bg-[#F5F5F7] dark:text-[#0B0B0F]"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          ) : (
            <div />
          )}

          {moduleTab === "pipeline" && (
            <div className="flex flex-1 flex-wrap items-center justify-end gap-2">
              <div className="relative min-w-[160px] flex-1 sm:max-w-[220px]">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-secondary)]"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search leads..."
                  aria-label="Search Mango Space"
                  className="h-8 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] pr-3 pl-8 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:border-[#FF9F0A] focus:outline-none"
                />
              </div>

              <select
                value={trackFilter}
                onChange={(e) => setTrackFilter(e.target.value)}
                aria-label="Filter by track"
                className="h-8 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-xs font-medium text-[var(--text-primary)] focus:outline-none"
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
                className="h-8 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-xs font-medium text-[var(--text-primary)] focus:outline-none"
              >
                <option value="all">All Stages</option>
                {CRM_STAGES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>

              <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5">
                {(
                  [
                    { id: "list", label: "Table", Icon: List },
                    { id: "pipeline", label: "Board", Icon: Columns3 },
                  ] as const
                ).map(({ id, label, Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setViewMode(id)}
                    className={`inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs font-medium transition ${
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
          )}
        </div>
      </div>

      {/* Main Content Area by CRM Module Tab */}
      {moduleTab === "outreach" && !hideFolderSwitcher ? (
        <CrmOutreachPanel
          records={records}
          onSelectRecord={(id) => {
            onSelectId(id);
            setModuleTab("pipeline");
          }}
          onLogOutreach={onAddInteraction}
        />
      ) : moduleTab === "analytics" && !hideFolderSwitcher ? (
        <CrmAnalyticsPanel records={records} />
      ) : moduleTab === "team" && !hideFolderSwitcher ? (
        <CrmTeamAutomationsPanel
          teamMembers={teamMembers}
          automations={automations}
          onChangeTeam={(next) => onChangeTeam?.(next)}
          onChangeAutomations={(next) => onChangeAutomations?.(next)}
        />
      ) : (
        <div className="flex items-start gap-4">
          <div className="min-w-0 flex-1">
            {filtered.length === 0 ? (
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-10 text-center">
                <p className="text-sm font-semibold text-[var(--text-primary)]">
                  No matching records
                </p>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  Clear filters or add a new lead to get started.
                </p>
                <div className="mt-4 flex justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setQuery("");
                      setTrackFilter("all");
                      setStageFilter("all");
                    }}
                    className="h-8 rounded-lg border border-[var(--border-subtle)] px-3 text-xs font-medium text-[var(--text-primary)]"
                  >
                    Clear Filters
                  </button>
                  <button
                    type="button"
                    onClick={() => openCreateModal()}
                    className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#FF9F0A] px-3 text-xs font-semibold text-white"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>New Record</span>
                  </button>
                </div>
              </div>
            ) : viewMode === "list" ? (
              <div className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                <div className="hidden grid-cols-12 gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)] md:grid">
                  <span className="col-span-5">Contact / Target</span>
                  <span className="col-span-3">Track &amp; Property</span>
                  <span className="col-span-2">Value / Prob.</span>
                  <span className="col-span-2 text-right">Stage</span>
                </div>

                <div className="divide-y divide-[var(--border-subtle)]">
                  {filtered.map((rec) => {
                    const stageMeta = getStageMeta(rec.stage);
                    const active = rec.id === selectedId;
                    return (
                      <button
                        key={rec.id}
                        type="button"
                        onClick={() => onSelectId(rec.id)}
                        className={`grid w-full grid-cols-1 gap-2 px-4 py-3 text-left transition hover:bg-[var(--bg-canvas)]/60 md:grid-cols-12 md:items-center md:gap-3 ${
                          active ? "bg-[#FF9F0A]/8" : ""
                        }`}
                      >
                        <div className="min-w-0 md:col-span-5">
                          <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                            {rec.name}
                          </p>
                          <p className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-[var(--text-secondary)]">
                            <Building2
                              className="h-3 w-3 shrink-0"
                              aria-hidden="true"
                            />
                            <span className="truncate">
                              {[rec.role, rec.company]
                                .filter(Boolean)
                                .join(" · ") || rec.audienceSegment || rec.kind}
                            </span>
                          </p>
                        </div>

                        <div className="hidden min-w-0 text-xs text-[var(--text-secondary)] md:col-span-3 md:block">
                          <span className="block truncate font-medium text-[var(--text-primary)]">
                            {rec.track}
                          </span>
                          <span className="block truncate text-[11px]">
                            {rec.propertyType || "Real Estate"}
                          </span>
                        </div>

                        <div className="min-w-0 text-xs text-[var(--text-primary)] md:col-span-2">
                          <span className="block truncate font-medium">
                            {rec.dealValueNumeric > 0
                              ? `${formatInrCompact(rec.dealValueNumeric)} · ${rec.probability}%`
                              : rec.estimatedValue || "—"}
                          </span>
                          {rec.followUpDate && (
                            <span className="mt-0.5 inline-flex items-center gap-1 text-[11px] tabular-nums text-[var(--text-secondary)]">
                              <Calendar className="h-3 w-3" aria-hidden="true" />
                              {rec.followUpDate}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center justify-between md:col-span-2 md:justify-end">
                          <span className="text-[11px] text-[var(--text-secondary)] md:hidden">
                            {rec.track}
                          </span>
                          <span
                            className="rounded-md px-2 py-0.5 text-[11px] font-semibold"
                            style={{
                              backgroundColor: `${stageMeta.color}18`,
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
              /* Clean Flat Kanban Board */
              <div className="flex gap-3 overflow-x-auto pb-4">
                {CRM_STAGES.slice(0, 6).map((stageCol) => {
                  const colItems = filtered.filter((r) => r.stage === stageCol.id);
                  return (
                    <div
                      key={stageCol.id}
                      className="w-68 shrink-0 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3"
                    >
                      <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-2">
                        <span
                          className="text-xs font-semibold uppercase tracking-wide"
                          style={{ color: stageCol.color }}
                        >
                          {stageCol.label}
                        </span>
                        <span className="tabular-nums text-xs font-semibold text-[var(--text-secondary)]">
                          {colItems.length}
                        </span>
                      </div>

                      <div className="mt-2.5 divide-y divide-[var(--border-subtle)] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
                        {colItems.map((rec) => (
                          <button
                            key={rec.id}
                            type="button"
                            onClick={() => onSelectId(rec.id)}
                            className={`w-full px-3 py-2.5 text-left transition hover:bg-[var(--bg-surface)] ${
                              rec.id === selectedId ? "bg-[#FF9F0A]/10" : ""
                            }`}
                          >
                            <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                              {rec.name}
                            </p>
                            <p className="mt-0.5 truncate text-[11px] text-[var(--text-secondary)]">
                              {rec.dealValueNumeric > 0
                                ? `${formatInrCompact(rec.dealValueNumeric)} · ${rec.company || rec.track}`
                                : rec.company || rec.track}
                            </p>
                          </button>
                        ))}
                        {colItems.length === 0 && (
                          <div className="px-3 py-4 text-center text-xs text-[var(--text-secondary)]">
                            Empty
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
            onChangeStage={handleStageWithAutomations}
            onAddInteraction={onAddInteraction}
          />
        </div>
      )}

      <CrmRecordModal
        open={modalOpen}
        defaultFolder={effectiveFolder}
        editingRecord={editingRecord}
        onClose={() => {
          setModalOpen(false);
          setEditingRecord(null);
        }}
        onSave={handleSaveWithAutomations}
      />

      <CrmEnrichImportModal
        open={enrichOpen}
        defaultFolder={effectiveFolder}
        existingRecords={records}
        onClose={() => setEnrichOpen(false)}
        onImportRecords={(imported) => {
          imported.forEach((rec) => handleSaveWithAutomations(rec));
        }}
      />
    </div>
  );
}
