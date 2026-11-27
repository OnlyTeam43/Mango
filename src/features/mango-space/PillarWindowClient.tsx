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
  Trash2,
  Users,
} from "lucide-react";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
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
    { id: "plans", label: "Plans", count: pillarPlans.length, Icon: ListChecks },
    { id: "notes", label: "Notes", count: pillarDocsCount, Icon: FileText },
    { id: "leads", label: "Mango Leads", count: pillarLeads.length, Icon: Users },
    { id: "funnel", label: "Funnel", count: pillarLeads.length, Icon: Filter },
  ];

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Clean Commercial Header + Underline Navigation */}
      <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href="/workspace"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Workspace</span>
            </Link>
            <h1 className="truncate text-sm font-semibold sm:text-base">
              {meta.title}
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href={`/workspace/pillar/${folder === "empire" ? "cashflow" : "empire"}`}
              className="inline-flex h-8 items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              {folder === "empire" ? "Short-Term" : "Long-Term"}
            </Link>
            <ThemeToggle variant="compact" />
          </div>
        </div>

        {/* Underline Tabs */}
        <div className="mx-auto flex max-w-7xl gap-5 overflow-x-auto px-4 sm:px-6">
          {tabs.map(({ id, label, count, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`inline-flex shrink-0 items-center gap-1.5 border-b-2 py-2.5 text-xs font-medium transition sm:text-sm ${
                  active
                    ? "border-[#FF9F0A] text-[var(--text-primary)]"
                    : "border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{label}</span>
                {typeof count === "number" && (
                  <span className="tabular-nums text-[11px] opacity-65">
                    ({count})
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-5 sm:px-6">
        {!hydrated ? (
          <div className="h-48 animate-pulse rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]" />
        ) : activeTab === "plans" ? (
          <div className="space-y-4">
            {/* Inline Plan Entry Bar */}
            <form
              onSubmit={handleAddPlan}
              className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5"
            >
              <input
                value={planTitle}
                onChange={(e) => setPlanTitle(e.target.value)}
                placeholder={`New ${meta.shortTitle} plan...`}
                required
                className="h-9 min-w-[200px] flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs text-[var(--text-primary)] focus:border-[#FF9F0A] focus:outline-none"
              />
              <input
                value={planMilestone}
                onChange={(e) => setPlanMilestone(e.target.value)}
                placeholder="Milestone / action"
                className="h-9 min-w-[180px] flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs text-[var(--text-primary)] focus:border-[#FF9F0A] focus:outline-none"
              />
              <input
                type="date"
                value={planDate}
                onChange={(e) => setPlanDate(e.target.value)}
                className="h-9 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs text-[var(--text-primary)] focus:border-[#FF9F0A] focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#FF9F0A] px-3.5 text-xs font-semibold text-white"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add Plan</span>
              </button>
              <span className="ml-auto tabular-nums text-xs font-medium text-[var(--text-secondary)]">
                {planProgress}% ({completedPlansCount}/{pillarPlans.length})
              </span>
            </form>

            {/* Clean Flat Plans List */}
            <div className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] divide-y divide-[var(--border-subtle)]">
              {pillarPlans.map((plan) => (
                <div
                  key={plan.id}
                  className="flex flex-col justify-between gap-2 px-4 py-3 sm:flex-row sm:items-center"
                >
                  <button
                    type="button"
                    onClick={() => cyclePlanStatus(plan.id)}
                    className="flex min-w-0 flex-1 items-start gap-2.5 text-left"
                  >
                    {plan.status === "done" ? (
                      <CheckCircle2
                        className="mt-0.5 h-4 w-4 shrink-0 text-[#30D158]"
                        aria-hidden="true"
                      />
                    ) : plan.status === "in-progress" ? (
                      <Clock
                        className="mt-0.5 h-4 w-4 shrink-0 text-[#FF9F0A]"
                        aria-hidden="true"
                      />
                    ) : (
                      <Circle
                        className="mt-0.5 h-4 w-4 shrink-0 text-[var(--text-secondary)]"
                        aria-hidden="true"
                      />
                    )}
                    <div className="min-w-0">
                      <p
                        className={`break-words text-sm font-semibold ${
                          plan.status === "done"
                            ? "text-[var(--text-secondary)] line-through"
                            : "text-[var(--text-primary)]"
                        }`}
                      >
                        {plan.title}
                      </p>
                      {plan.milestone && (
                        <p className="mt-0.5 break-words text-xs text-[var(--text-secondary)]">
                          {plan.milestone}
                        </p>
                      )}
                    </div>
                  </button>

                  <div className="flex shrink-0 items-center gap-3 text-xs">
                    <span className="tabular-nums text-[var(--text-secondary)]">
                      {plan.targetDate || "No date"}
                    </span>
                    <button
                      type="button"
                      onClick={() => cyclePlanStatus(plan.id)}
                      className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-0.5 text-[11px] font-medium capitalize text-[var(--text-primary)]"
                    >
                      {plan.status.replace("-", " ")}
                    </button>
                    <button
                      type="button"
                      onClick={() => deletePlan(plan.id)}
                      aria-label={`Delete ${plan.title}`}
                      className="text-[var(--text-secondary)] hover:text-[#FF375F]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : activeTab === "notes" ? (
          <NotesDocsView
            docs={docs}
            onChangeDocs={updateDocs}
            scopeFolder={folder}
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
          /* Flat Commercial Funnel Rows */
          <div className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] divide-y divide-[var(--border-subtle)]">
            {CRM_STAGES.map((stage) => {
              const stageLeads = pillarLeads.filter(
                (l) => l.stage === stage.id
              );
              const pct =
                pillarLeads.length > 0
                  ? Math.round((stageLeads.length / pillarLeads.length) * 100)
                  : 0;
              return (
                <div key={stage.id} className="space-y-2.5 px-4 py-3.5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: stage.color }}
                      />
                      <span className="text-xs font-semibold text-[var(--text-primary)]">
                        {stage.label}
                      </span>
                    </div>
                    <span className="tabular-nums text-xs text-[var(--text-secondary)]">
                      {stageLeads.length} leads ({pct}%)
                    </span>
                  </div>

                  <div className="h-1.5 overflow-hidden rounded-full bg-[var(--border-subtle)]">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: stage.color,
                      }}
                    />
                  </div>

                  {stageLeads.length > 0 && (
                    <div className="divide-y divide-[var(--border-subtle)] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
                      {stageLeads.map((lead) => {
                        const nextStage = NEXT_STAGE_MAP[lead.stage];
                        return (
                          <div
                            key={lead.id}
                            className="flex items-center justify-between gap-2 px-3 py-2"
                          >
                            <div className="min-w-0">
                              <span className="text-xs font-semibold text-[var(--text-primary)]">
                                {lead.name}
                              </span>
                              <span className="ml-2 text-[11px] text-[var(--text-secondary)]">
                                {lead.company || lead.track}
                              </span>
                            </div>
                            {nextStage && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleChangeCrmStage(lead.id, nextStage)
                                }
                                className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[#FF9F0A]/40 px-2 py-0.5 text-[11px] font-semibold text-[#FF9F0A] hover:bg-[#FF9F0A] hover:text-white"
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
        )}
      </main>
    </div>
  );
}
