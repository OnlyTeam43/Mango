"use client";

import React, { useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Circle,
  Clock,
  FileText,
  Filter,
  ListChecks,
  Plus,
  Sparkles,
  Trash2,
  Users,
} from "lucide-react";
import { GlassCard } from "@/components/ui/GlassCard";
import { PillButton } from "@/components/ui/PillButton";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { BRAND } from "@/config/brand";
import { NotesDocsView } from "@/features/notes/NotesDocsView";
import {
  DOCS_STORAGE_KEY,
  loadWorkspaceDocs,
  saveWorkspaceDocs,
  STARTER_DOCS,
} from "@/features/notes/seedData";
import { generateId } from "@/lib/utils";
import type {
  CrmFolder,
  CrmInteraction,
  CrmRecord,
  CrmStage,
  PillarPlan,
  WorkspaceDoc,
} from "@/types/workspace";
import { CRM_STAGES, getFolderMeta } from "./constants";
import { MangoSpaceView } from "./MangoSpaceView";
import {
  loadPillarPlans,
  PILLAR_PLANS_STORAGE_KEY,
  savePillarPlans,
  STARTER_PILLAR_PLANS,
} from "./pillarSeedData";
import {
  CRM_STORAGE_KEY,
  loadCrmRecords,
  saveCrmRecords,
  STARTER_CRM_RECORDS,
} from "./seedData";

type PillarTab = "plans" | "notes" | "leads" | "funnel";

const STORE_EVENT = "mango-workspace-store";
const emptySubscribe = () => () => {};

let cachedCrmRaw: string | null | undefined;
let cachedCrmVal: CrmRecord[] = STARTER_CRM_RECORDS;
function getCrmSnapshot(): CrmRecord[] {
  const raw = window.localStorage.getItem(CRM_STORAGE_KEY);
  if (raw !== cachedCrmRaw) {
    cachedCrmRaw = raw;
    cachedCrmVal = loadCrmRecords();
  }
  return cachedCrmVal;
}

let cachedDocsRaw: string | null | undefined;
let cachedDocsVal: WorkspaceDoc[] = STARTER_DOCS;
function getDocsSnapshot(): WorkspaceDoc[] {
  const raw = window.localStorage.getItem(DOCS_STORAGE_KEY);
  if (raw !== cachedDocsRaw) {
    cachedDocsRaw = raw;
    cachedDocsVal = loadWorkspaceDocs();
  }
  return cachedDocsVal;
}

let cachedPlansRaw: string | null | undefined;
let cachedPlansVal: PillarPlan[] = STARTER_PILLAR_PLANS;
function getPlansSnapshot(): PillarPlan[] {
  const raw = window.localStorage.getItem(PILLAR_PLANS_STORAGE_KEY);
  if (raw !== cachedPlansRaw) {
    cachedPlansRaw = raw;
    cachedPlansVal = loadPillarPlans();
  }
  return cachedPlansVal;
}

function subscribeStore(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("storage", callback);
  window.addEventListener(STORE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(STORE_EVENT, callback);
  };
}

function persistCrmRecords(next: CrmRecord[]): void {
  saveCrmRecords(next);
  cachedCrmRaw = undefined;
  window.dispatchEvent(new Event(STORE_EVENT));
}

function persistDocs(next: WorkspaceDoc[]): void {
  saveWorkspaceDocs(next);
  cachedDocsRaw = undefined;
  window.dispatchEvent(new Event(STORE_EVENT));
}

function persistPlans(next: PillarPlan[]): void {
  savePillarPlans(next);
  cachedPlansRaw = undefined;
  window.dispatchEvent(new Event(STORE_EVENT));
}

const NEXT_STAGE_MAP: Partial<Record<CrmStage, CrmStage>> = {
  lead: "researching",
  researching: "contacted",
  contacted: "qualified",
  qualified: "proposal",
  proposal: "won",
};

interface PillarWindowClientProps {
  folder: CrmFolder;
}

export function PillarWindowClient({ folder }: PillarWindowClientProps) {
  const hydrated = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const crmRecords = useSyncExternalStore(
    subscribeStore,
    getCrmSnapshot,
    () => STARTER_CRM_RECORDS
  );
  const docs = useSyncExternalStore(
    subscribeStore,
    getDocsSnapshot,
    () => STARTER_DOCS
  );
  const allPlans = useSyncExternalStore(
    subscribeStore,
    getPlansSnapshot,
    () => STARTER_PILLAR_PLANS
  );

  const meta = getFolderMeta(folder);
  const [activeTab, setActiveTab] = useState<PillarTab>("plans");
  const [selectedCrmId, setSelectedCrmId] = useState<string | null>(null);

  // Plans composer state
  const [planTitle, setPlanTitle] = useState("");
  const [planMilestone, setPlanMilestone] = useState("");
  const [planDate, setPlanDate] = useState("");

  const pillarPlans = useMemo(
    () => allPlans.filter((p) => p.folder === folder),
    [allPlans, folder]
  );

  const pillarLeads = useMemo(
    () => crmRecords.filter((r) => r.folder === folder),
    [crmRecords, folder]
  );

  const pillarDocsCount = useMemo(
    () => docs.filter((d) => d.folder === folder).length,
    [docs, folder]
  );

  const completedPlansCount = pillarPlans.filter(
    (p) => p.status === "done"
  ).length;
  const planProgress =
    pillarPlans.length > 0
      ? Math.round((completedPlansCount / pillarPlans.length) * 100)
      : 0;

  const updateCrmRecords = (next: CrmRecord[]) => {
    persistCrmRecords(next);
  };

  const updateDocs = (next: WorkspaceDoc[]) => {
    persistDocs(next);
  };

  const updatePlans = (next: PillarPlan[]) => {
    persistPlans(next);
  };

  const handleAddPlan = (e: React.FormEvent) => {
    e.preventDefault();
    const title = planTitle.trim();
    if (!title) return;
    const now = new Date().toISOString();
    const created: PillarPlan = {
      id: generateId("plan"),
      folder,
      title,
      milestone: planMilestone.trim(),
      targetDate: planDate.trim(),
      status: "planned",
      createdAt: now,
      updatedAt: now,
    };
    updatePlans([created, ...allPlans]);
    setPlanTitle("");
    setPlanMilestone("");
    setPlanDate("");
  };

  const cyclePlanStatus = (id: string) => {
    updatePlans(
      allPlans.map((p) => {
        if (p.id !== id) return p;
        const nextStatus: PillarPlan["status"] =
          p.status === "planned"
            ? "in-progress"
            : p.status === "in-progress"
            ? "done"
            : "planned";
        return {
          ...p,
          status: nextStatus,
          updatedAt: new Date().toISOString(),
        };
      })
    );
  };

  const deletePlan = (id: string) => {
    updatePlans(allPlans.filter((p) => p.id !== id));
  };

  const handleUpsertCrm = (record: CrmRecord) => {
    const exists = crmRecords.some((r) => r.id === record.id);
    const next = exists
      ? crmRecords.map((r) => (r.id === record.id ? record : r))
      : [record, ...crmRecords];
    updateCrmRecords(next);
    setSelectedCrmId(record.id);
  };

  const handleDeleteCrm = (id: string) => {
    updateCrmRecords(crmRecords.filter((r) => r.id !== id));
  };

  const handleToggleCrmPin = (id: string) => {
    updateCrmRecords(
      crmRecords.map((r) => (r.id === id ? { ...r, pinned: !r.pinned } : r))
    );
  };

  const handleChangeCrmStage = (id: string, stage: CrmStage) => {
    updateCrmRecords(
      crmRecords.map((r) =>
        r.id === id
          ? { ...r, stage, updatedAt: new Date().toISOString() }
          : r
      )
    );
  };

  const handleAddCrmInteraction = (
    id: string,
    channel: CrmInteraction["channel"],
    note: string
  ) => {
    const now = new Date().toISOString();
    updateCrmRecords(
      crmRecords.map((r) =>
        r.id === id
          ? {
              ...r,
              updatedAt: now,
              interactions: [
                {
                  id: generateId("int"),
                  channel,
                  note,
                  createdAt: now,
                },
                ...r.interactions,
              ],
            }
          : r
      )
    );
  };

  const tabs: {
    id: PillarTab;
    label: string;
    count?: number;
    Icon: React.ElementType;
  }[] = [
    {
      id: "plans",
      label: "Plans",
      count: pillarPlans.length,
      Icon: ListChecks,
    },
    {
      id: "notes",
      label: "Notes",
      count: pillarDocsCount,
      Icon: FileText,
    },
    {
      id: "leads",
      label: "Mango Leads",
      count: pillarLeads.length,
      Icon: Users,
    },
    {
      id: "funnel",
      label: "Funnel",
      count: pillarLeads.length,
      Icon: Filter,
    },
  ];

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-glass)] backdrop-blur-2xl">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href="/workspace"
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--text-primary)] transition hover:border-[var(--border-strong)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Workspace</span>
            </Link>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <Sparkles
                  className="h-4 w-4 shrink-0"
                  style={{ color: meta.accent }}
                  aria-hidden="true"
                />
                <h1 className="truncate text-sm font-semibold sm:text-base">
                  {meta.title}
                </h1>
              </div>
              <p className="truncate text-xs text-[var(--text-secondary)]">
                {BRAND.name} · Dedicated Pillar Window
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href={`/workspace/pillar/${folder === "empire" ? "cashflow" : "empire"}`}
              className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              Switch to {folder === "empire" ? "Short-Term" : "Long-Term"}
            </Link>
            <ThemeToggle variant="compact" />
          </div>
        </div>

        {/* 4-Tab Bar */}
        <div className="mx-auto flex max-w-7xl gap-2 overflow-x-auto px-4 pb-3 sm:px-6">
          {tabs.map(({ id, label, count, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition sm:text-sm ${
                  active
                    ? "bg-[#1D1D1F] text-[#F5F5F7] shadow-sm dark:bg-[#F5F5F7] dark:text-[#0B0B0F]"
                    : "border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{label}</span>
                {typeof count === "number" && (
                  <span className="tabular-nums rounded-full bg-white/15 px-1.5 py-0.5 text-[10px]">
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
        {!hydrated ? (
          <div className="h-56 animate-pulse rounded-[24px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]" />
        ) : activeTab === "plans" ? (
          <div className="space-y-6">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <h2 className="text-2xl font-semibold tracking-[-0.03em] sm:text-3xl">
                  Strategic Plans &amp; Milestones
                </h2>
                <p className="mt-1 text-sm text-[var(--text-secondary)]">
                  {meta.subtitle}
                </p>
              </div>
              <GlassCard variant="elevated" radius="lg" padding="sm" className="min-w-[200px]">
                <div className="flex items-center justify-between text-xs font-medium">
                  <span className="text-[var(--text-secondary)]">Completion</span>
                  <span className="tabular-nums font-semibold text-[#FF9F0A]">
                    {planProgress}% ({completedPlansCount}/{pillarPlans.length})
                  </span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--border-subtle)]">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${planProgress}%`,
                      backgroundColor: meta.accent,
                    }}
                  />
                </div>
              </GlassCard>
            </div>

            <GlassCard variant="elevated" radius="xl" padding="md">
              <form
                onSubmit={handleAddPlan}
                className="grid grid-cols-1 gap-3 sm:grid-cols-4"
              >
                <input
                  value={planTitle}
                  onChange={(e) => setPlanTitle(e.target.value)}
                  placeholder={`New ${meta.shortTitle} plan or goal...`}
                  required
                  className="h-10 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-primary)] focus:border-[#FF9F0A] focus:outline-none sm:col-span-2"
                />
                <input
                  value={planMilestone}
                  onChange={(e) => setPlanMilestone(e.target.value)}
                  placeholder="Key milestone / next action"
                  className="h-10 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-primary)] focus:border-[#FF9F0A] focus:outline-none"
                />
                <div className="flex items-center gap-2">
                  <input
                    type="date"
                    value={planDate}
                    onChange={(e) => setPlanDate(e.target.value)}
                    className="h-10 min-w-0 flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs text-[var(--text-primary)] focus:border-[#FF9F0A] focus:outline-none"
                  />
                  <PillButton type="submit" variant="mango" size="md">
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Add
                  </PillButton>
                </div>
              </form>
            </GlassCard>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {pillarPlans.map((plan) => (
                <GlassCard
                  key={plan.id}
                  variant="elevated"
                  radius="xl"
                  padding="md"
                  className="flex flex-col justify-between gap-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => cyclePlanStatus(plan.id)}
                      className="flex min-w-0 flex-1 items-start gap-2.5 text-left"
                    >
                      {plan.status === "done" ? (
                        <CheckCircle2
                          className="mt-0.5 h-5 w-5 shrink-0 text-[#30D158]"
                          aria-hidden="true"
                        />
                      ) : plan.status === "in-progress" ? (
                        <Clock
                          className="mt-0.5 h-5 w-5 shrink-0 text-[#FF9F0A]"
                          aria-hidden="true"
                        />
                      ) : (
                        <Circle
                          className="mt-0.5 h-5 w-5 shrink-0 text-[var(--text-secondary)]"
                          aria-hidden="true"
                        />
                      )}
                      <div className="min-w-0">
                        <p
                          className={`break-words text-base font-semibold ${
                            plan.status === "done"
                              ? "text-[var(--text-secondary)] line-through"
                              : "text-[var(--text-primary)]"
                          }`}
                        >
                          {plan.title}
                        </p>
                        {plan.milestone && (
                          <p className="mt-1 break-words text-xs leading-relaxed text-[var(--text-secondary)]">
                            {plan.milestone}
                          </p>
                        )}
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => deletePlan(plan.id)}
                      aria-label={`Delete ${plan.title}`}
                      className="shrink-0 text-[var(--text-secondary)] hover:text-[#FF375F]"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-2.5 text-xs">
                    <button
                      type="button"
                      onClick={() => cyclePlanStatus(plan.id)}
                      className="rounded-full bg-[var(--bg-canvas)] px-2.5 py-1 font-medium capitalize text-[var(--text-primary)]"
                    >
                      {plan.status.replace("-", " ")}
                    </button>
                    <span className="tabular-nums text-[var(--text-secondary)]">
                      {plan.targetDate ? `Target: ${plan.targetDate}` : "No target date"}
                    </span>
                  </div>
                </GlassCard>
              ))}
            </div>
          </div>
        ) : activeTab === "notes" ? (
          <NotesDocsView
            docs={docs}
            onChangeDocs={updateDocs}
            scopeFolder={folder}
            title={`${meta.shortTitle} · Notes & Docs`}
            subtitle={`Playbooks, meeting briefs, and checklists saved to ${meta.title}.`}
          />
        ) : activeTab === "leads" ? (
          <MangoSpaceView
            records={crmRecords}
            selectedId={selectedCrmId}
            onSelectId={setSelectedCrmId}
            onUpsertRecord={handleUpsertCrm}
            onDeleteRecord={handleDeleteCrm}
            onTogglePin={handleToggleCrmPin}
            onChangeStage={handleChangeCrmStage}
            onAddInteraction={handleAddCrmInteraction}
            onResetStarters={() => {
              updateCrmRecords(STARTER_CRM_RECORDS);
              setSelectedCrmId(null);
            }}
            lockedFolder={folder}
            hideFolderSwitcher
          />
        ) : (
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-semibold tracking-[-0.03em] sm:text-3xl">
                {meta.shortTitle} Conversion Funnel
              </h2>
              <p className="mt-1 text-sm text-[var(--text-secondary)]">
                Track conversion drop-off stage by stage and advance leads with one click.
              </p>
            </div>

            <GlassCard variant="elevated" radius="xl" padding="md">
              <div className="space-y-3">
                {CRM_STAGES.map((stage) => {
                  const stageLeads = pillarLeads.filter(
                    (l) => l.stage === stage.id
                  );
                  const pct =
                    pillarLeads.length > 0
                      ? Math.round((stageLeads.length / pillarLeads.length) * 100)
                      : 0;
                  return (
                    <div
                      key={stage.id}
                      className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: stage.color }}
                          />
                          <span className="text-sm font-semibold text-[var(--text-primary)]">
                            {stage.label}
                          </span>
                        </div>
                        <span className="tabular-nums text-xs font-semibold text-[var(--text-secondary)]">
                          {stageLeads.length} leads ({pct}%)
                        </span>
                      </div>

                      <div className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--border-subtle)]">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: stage.color,
                          }}
                        />
                      </div>

                      {stageLeads.length > 0 && (
                        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                          {stageLeads.map((lead) => {
                            const nextStage = NEXT_STAGE_MAP[lead.stage];
                            return (
                              <div
                                key={lead.id}
                                className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2"
                              >
                                <div className="min-w-0">
                                  <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                                    {lead.name}
                                  </p>
                                  <p className="truncate text-[11px] text-[var(--text-secondary)]">
                                    {lead.company || lead.track}
                                  </p>
                                </div>
                                {nextStage && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleChangeCrmStage(lead.id, nextStage)
                                    }
                                    className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#FF9F0A]/15 px-2.5 py-1 text-[11px] font-semibold text-[#FF9F0A] hover:bg-[#FF9F0A] hover:text-white"
                                  >
                                    <span>Advance</span>
                                    <ArrowRight className="h-3 w-3" aria-hidden="true" />
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </GlassCard>
          </div>
        )}
      </main>
    </div>
  );
}
