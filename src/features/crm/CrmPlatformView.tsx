"use client";

import React, { useEffect, useState } from "react";
import {
  Bot,
  Brain,
  Kanban,
  Megaphone,
  RotateCcw,
  Users,
  Workflow,
} from "lucide-react";
import {
  cloneStarterCrmState,
  loadCrmPlatformState,
  saveCrmPlatformState,
} from "@/lib/crm/seedData";
import type { CrmPlatformState } from "@/types/crmPlatform";
import { CrmAutomationSupportTab } from "./CrmAutomationSupportTab";
import { CrmBrandMemoryTab } from "./CrmBrandMemoryTab";
import { CrmContactsCaptureTab } from "./CrmContactsCaptureTab";
import { CrmInboxAgentTab } from "./CrmInboxAgentTab";
import { CrmMarketingReportsTab } from "./CrmMarketingReportsTab";
import { CrmPipelineTab } from "./CrmPipelineTab";

type CrmPlatformTab =
  | "inbox"
  | "contacts"
  | "pipeline"
  | "memory"
  | "automation"
  | "growth";

export function CrmPlatformView() {
  const [state, setState] = useState<CrmPlatformState>(() => loadCrmPlatformState());
  const [tab, setTab] = useState<CrmPlatformTab>("inbox");
  const [selectedContactId, setSelectedContactId] = useState<string | null>(
    state.contacts[0]?.id ?? null
  );

  useEffect(() => {
    saveCrmPlatformState(state);
  }, [state]);

  const pendingApprovals = state.approvals.filter((a) => a.status === "pending").length;

  return (
    <div className="space-y-4">
      {/* Compact Header Metrics + Navigation Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3">
        <div className="flex flex-wrap items-center gap-4 text-xs">
          <div>
            <span className="text-[11px] text-[var(--text-secondary)]">Leads</span>
            <p className="font-semibold tabular-nums text-[var(--text-primary)]">
              {state.contacts.length}
            </p>
          </div>
          <div>
            <span className="text-[11px] text-[var(--text-secondary)]">Active Deals</span>
            <p className="font-semibold tabular-nums text-[var(--text-primary)]">
              {state.deals.filter((d) => d.stageId !== "lost").length}
            </p>
          </div>
          <div>
            <span className="text-[11px] text-[var(--text-secondary)]">Brand Memory</span>
            <p className="font-semibold tabular-nums text-[#FF9F0A]">
              v{state.brandProfile.version} · {state.knowledgeDocs.length} docs
            </p>
          </div>
          <div>
            <span className="text-[11px] text-[var(--text-secondary)]">Approvals</span>
            <p className="font-semibold tabular-nums text-[var(--text-primary)]">
              {pendingApprovals} pending
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            const fresh = cloneStarterCrmState();
            setState(fresh);
            setSelectedContactId(fresh.contacts[0]?.id ?? null);
          }}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          <RotateCcw className="h-3 w-3" aria-hidden="true" />
          Reset Demo Data
        </button>
      </div>

      {/* Single Calm Tab Bar */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {(
          [
            ["inbox", "Inbox & AI Agent", Bot],
            ["contacts", "Contacts & Capture", Users],
            ["pipeline", "Pipeline", Kanban],
            ["memory", "Brand Memory", Brain],
            ["automation", `Automation & Support (${pendingApprovals})`, Workflow],
            ["growth", "Marketing, Reports & Nodes", Megaphone],
          ] as const
        ).map(([id, label, Icon]) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold transition ${
                active
                  ? "bg-[#FF9F0A] text-white"
                  : "border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {/* Active Tab Content */}
      {tab === "inbox" && (
        <CrmInboxAgentTab
          state={state}
          onChangeState={setState}
          selectedContactId={selectedContactId}
          onSelectContactId={setSelectedContactId}
        />
      )}

      {tab === "contacts" && (
        <CrmContactsCaptureTab
          state={state}
          onChangeState={setState}
          onOpenInboxFor={(id) => {
            setSelectedContactId(id);
            setTab("inbox");
          }}
        />
      )}

      {tab === "pipeline" && (
        <CrmPipelineTab state={state} onChangeState={setState} />
      )}

      {tab === "memory" && (
        <CrmBrandMemoryTab state={state} onChangeState={setState} />
      )}

      {tab === "automation" && (
        <CrmAutomationSupportTab state={state} onChangeState={setState} />
      )}

      {tab === "growth" && (
        <CrmMarketingReportsTab state={state} onChangeState={setState} />
      )}
    </div>
  );
}
