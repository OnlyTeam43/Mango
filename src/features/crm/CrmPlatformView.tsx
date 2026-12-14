"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Bot,
  Brain,
  Cloud,
  Inbox,
  Kanban,
  ListFilter,
  Plug,
  RefreshCw,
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
import { CrmScrapperTab } from "./CrmScrapperTab";

type CrmPlatformTab =
  | "inbox"
  | "contacts"
  | "pipeline"
  | "memory"
  | "automation"
  | "scrapper"
  | "channels";

export function CrmPlatformView() {
  const [state, setState] = useState<CrmPlatformState>(() => loadCrmPlatformState());
  const [tab, setTab] = useState<CrmPlatformTab>("inbox");
  const [selectedContactId, setSelectedContactId] = useState<string | null>(
    state.contacts[0]?.id ?? null
  );
  const [cloudStatus, setCloudStatus] = useState<"local" | "synced" | "syncing">("local");
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const skipNextSaveRef = useRef(true);

  const pullCloud = useCallback(async () => {
    setCloudStatus("syncing");
    try {
      const res = await fetch("/api/crm/state");
      if (res.ok) {
        const data = (await res.json()) as {
          persisted?: boolean;
          state?: CrmPlatformState;
        };
        if (data.persisted && data.state) {
          skipNextSaveRef.current = true;
          setState(data.state);
          setCloudStatus("synced");
          return;
        }
      }
      setCloudStatus("local");
    } catch {
      setCloudStatus("local");
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/crm/state")
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: { persisted?: boolean; state?: CrmPlatformState } | null
        ) => {
          if (!active) return;
          if (data?.persisted && data.state) {
            skipNextSaveRef.current = true;
            setState(data.state);
            setCloudStatus("synced");
          } else {
            setCloudStatus("local");
          }
        }
      )
      .catch(() => {
        if (active) setCloudStatus("local");
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    saveCrmPlatformState(state);
    if (skipNextSaveRef.current) {
      skipNextSaveRef.current = false;
      return;
    }
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      fetch("/api/crm/state", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ state }),
      })
        .then((r) => {
          if (r.ok) setCloudStatus("synced");
        })
        .catch(() => {});
    }, 650);
  }, [state]);

  const pendingApprovals = state.approvals.filter((a) => a.status === "pending").length;

  return (
    <div className="space-y-4">
      {/* Minimal Single-Row Header & Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-3">
        <div className="flex items-center gap-1 overflow-x-auto">
          {(
            [
              ["inbox", "Inbox", Inbox],
              ["contacts", "Contacts", Users],
              ["pipeline", "Pipeline", Kanban],
              ["scrapper", "Scrapper", ListFilter],
              ["memory", "Memory", Brain],
              ["automation", pendingApprovals > 0 ? `Automation (${pendingApprovals})` : "Automation", Workflow],
              ["channels", "Channels", Plug],
            ] as const
          ).map(([id, label, Icon]) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition ${
                  active
                    ? "bg-[#1D1D1F] text-white dark:bg-[#F5F5F7] dark:text-[#0B0B0F]"
                    : "text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 text-[11px] text-[var(--text-secondary)]">
          <span className="hidden items-center gap-1.5 sm:inline-flex">
            <Bot className="h-3.5 w-3.5 text-[#FF9F0A]" aria-hidden="true" />
            <span className="tabular-nums">
              {state.contacts.length} leads ·{" "}
              {state.deals.filter((d) => d.stageId !== "lost").length} deals
            </span>
          </span>
          <button
            type="button"
            onClick={() => void pullCloud()}
            title="Sync with Cloud DB"
            className="inline-flex h-7 items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-[11px]"
          >
            {cloudStatus === "syncing" ? (
              <RefreshCw className="h-3 w-3 animate-spin text-[#FF9F0A]" />
            ) : (
              <Cloud
                className={`h-3 w-3 ${
                  cloudStatus === "synced" ? "text-[#30D158]" : "text-[var(--text-secondary)]"
                }`}
              />
            )}
            <span>{cloudStatus === "synced" ? "Synced" : "Sync"}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              const fresh = cloneStarterCrmState();
              setState(fresh);
              setSelectedContactId(fresh.contacts[0]?.id ?? null);
            }}
            title="Clear CRM workspace"
            className="inline-flex h-7 items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            <span>Clear</span>
          </button>
        </div>
      </div>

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

      {tab === "scrapper" && (
        <CrmScrapperTab state={state} onChangeState={setState} />
      )}

      {tab === "memory" && (
        <CrmBrandMemoryTab state={state} onChangeState={setState} />
      )}

      {tab === "automation" && (
        <CrmAutomationSupportTab state={state} onChangeState={setState} />
      )}

      {tab === "channels" && (
        <CrmMarketingReportsTab state={state} onChangeState={setState} />
      )}
    </div>
  );
}
