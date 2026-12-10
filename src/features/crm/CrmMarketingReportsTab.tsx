"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, Lock, Plus, Send } from "lucide-react";
import { answerNaturalLanguageReport } from "@/lib/crm/agents/tools";
import { generateId } from "@/lib/utils";
import type { CrmPlatformState, CrmRole } from "@/types/crmPlatform";

interface CrmMarketingReportsTabProps {
  state: CrmPlatformState;
  onChangeState: (next: CrmPlatformState) => void;
}

interface NodeStatusDto {
  id: string;
  title: string;
  featureFlagEnv: string;
  enabled: boolean;
}

export function CrmMarketingReportsTab({
  state,
  onChangeState,
}: CrmMarketingReportsTabProps) {
  const [view, setView] = useState<"channels" | "campaigns" | "reports" | "team">(
    "channels"
  );
  const [nlQuery, setNlQuery] = useState("show me lost deals by reason");
  const [noteBody, setNoteBody] = useState("");
  const [campName, setCampName] = useState("");
  const [campVarA, setCampVarA] = useState("");
  const [nodes, setNodes] = useState<NodeStatusDto[]>([]);
  const [providerDefault, setProviderDefault] = useState("sandbox");

  useEffect(() => {
    let active = true;
    fetch("/api/crm/agents/nodes")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data) return;
        if (Array.isArray(data.nodes)) setNodes(data.nodes);
        if (data.providers?.activeDefault) setProviderDefault(data.providers.activeDefault);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const report = answerNaturalLanguageReport(state, nlQuery);

  const handleQueueCampaign = (campaignId: string) => {
    const camp = state.campaigns.find((c) => c.id === campaignId);
    if (!camp) return;
    onChangeState({
      ...state,
      approvals: [
        {
          id: generateId("apr"),
          toolName: "send_mass_campaign",
          riskReason: "Bulk campaign",
          proposedPayload: { campaignId: camp.id },
          previewText: `Send "${camp.name}" (${camp.channel})`,
          status: "pending",
          requestedAt: new Date().toISOString(),
        },
        ...state.approvals,
      ],
    });
  };

  const handleCreateCampaign = (e: React.FormEvent) => {
    e.preventDefault();
    if (!campName.trim() || !campVarA.trim()) return;
    onChangeState({
      ...state,
      campaigns: [
        {
          id: generateId("cmp"),
          name: campName.trim(),
          channel: "whatsapp",
          segmentId: state.segments[0]?.id ?? "seg_hot_ig_wa",
          status: "draft",
          subjectOrHook: campName.trim(),
          variantA: campVarA.trim(),
          sentCount: 0,
          openRate: 0,
          clickRate: 0,
          conversions: 0,
          attributedRevenue: 0,
          createdAt: new Date().toISOString(),
        },
        ...state.campaigns,
      ],
    });
    setCampName("");
    setCampVarA("");
  };

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteBody.trim()) return;
    onChangeState({
      ...state,
      notes: [
        {
          id: generateId("note"),
          entityType: "contact",
          entityId: state.contacts[0]?.id ?? "general",
          authorId: "tm_aarav",
          body: noteBody.trim(),
          mentions: [],
          createdAt: new Date().toISOString(),
        },
        ...state.notes,
      ],
    });
    setNoteBody("");
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {(
          [
            ["channels", "Channels & Nodes"],
            ["campaigns", "Campaigns"],
            ["reports", "Reports"],
            ["team", "Team & Audit"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setView(id)}
            className={`h-8 rounded-lg px-3 text-xs font-medium ${
              view === id
                ? "bg-[#1D1D1F] text-white dark:bg-[#F5F5F7] dark:text-[#0B0B0F]"
                : "border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {view === "channels" && (
        <div className="space-y-4">
          {/* 4-Agent Status Grid */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            <div className="flex items-center justify-between rounded-xl border border-[#30D158]/40 bg-[#30D158]/8 px-3.5 py-2.5 text-xs">
              <div>
                <p className="font-semibold">Main Agent</p>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  Active · {providerDefault}
                </p>
              </div>
              <CheckCircle2 className="h-4 w-4 text-[#30D158]" />
            </div>

            {nodes.map((n) => (
              <div
                key={n.id}
                className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-xs"
              >
                <div>
                  <p className="font-semibold">{n.title.replace(" Agent", "")}</p>
                  <p className="text-[11px] text-[var(--text-secondary)]">
                    {n.enabled ? "Active" : "Locked"}
                  </p>
                </div>
                <Lock className="h-3.5 w-3.5 text-[#FF9F0A]" />
              </div>
            ))}
          </div>

          {/* Integrations Grid */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {state.integrations.map((int) => (
              <div
                key={int.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-3 text-xs"
              >
                <div className="min-w-0">
                  <p className="truncate font-semibold text-[var(--text-primary)]">
                    {int.name.split(" (")[0]}
                  </p>
                  <p className="font-mono text-[10px] text-[var(--text-secondary)]">
                    {int.leadsCapturedCount} leads
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onChangeState({
                      ...state,
                      integrations: state.integrations.map((item) =>
                        item.id === int.id
                          ? { ...item, connected: !item.connected }
                          : item
                      ),
                    })
                  }
                  className={`shrink-0 rounded px-2 py-0.5 text-[10px] font-semibold ${
                    int.connected
                      ? "bg-[#30D158]/15 text-[#248A3D] dark:text-[#30D158]"
                      : "bg-[var(--bg-canvas)] text-[var(--text-secondary)]"
                  }`}
                >
                  {int.connected ? "On" : "Off"}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {view === "campaigns" && (
        <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
          <form onSubmit={handleCreateCampaign} className="flex flex-wrap gap-2">
            <input
              required
              value={campName}
              onChange={(e) => setCampName(e.target.value)}
              placeholder="Campaign name *"
              className="h-8 flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs"
            />
            <input
              required
              value={campVarA}
              onChange={(e) => setCampVarA(e.target.value)}
              placeholder="Message *"
              className="h-8 flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs"
            />
            <button
              type="submit"
              className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#FF9F0A] px-3 text-xs font-semibold text-white"
            >
              <Plus className="h-3.5 w-3.5" />
              Add
            </button>
          </form>

          {state.campaigns.map((cmp) => (
            <div
              key={cmp.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--bg-canvas)] px-3 py-2.5 text-xs"
            >
              <div>
                <p className="font-semibold">{cmp.name}</p>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  Sent {cmp.sentCount} · ROI ₹{cmp.attributedRevenue.toLocaleString("en-IN")}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleQueueCampaign(cmp.id)}
                className="inline-flex h-7 items-center gap-1 rounded bg-[#1D1D1F] px-2.5 text-[11px] font-semibold text-white dark:bg-[#FF9F0A] dark:text-black"
              >
                <Send className="h-3 w-3" />
                Queue Send
              </button>
            </div>
          ))}
        </div>
      )}

      {view === "reports" && (
        <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
          <input
            value={nlQuery}
            onChange={(e) => setNlQuery(e.target.value)}
            placeholder="Ask a report question..."
            className="h-9 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs"
          />
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {report.rows.map((row) => (
              <div
                key={row.label}
                className="flex items-center justify-between rounded-lg bg-[var(--bg-canvas)] px-3 py-2 text-xs"
              >
                <span className="text-[var(--text-secondary)]">{row.label}</span>
                <span className="font-semibold tabular-nums">{row.value}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {view === "team" && (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          <div className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
            {state.team.map((tm) => (
              <div
                key={tm.id}
                className="flex items-center justify-between rounded-lg bg-[var(--bg-canvas)] px-3 py-2 text-xs"
              >
                <span className="font-medium">{tm.name}</span>
                <select
                  value={tm.role}
                  onChange={(e) =>
                    onChangeState({
                      ...state,
                      team: state.team.map((m) =>
                        m.id === tm.id ? { ...m, role: e.target.value as CrmRole } : m
                      ),
                    })
                  }
                  className="h-7 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-[11px]"
                >
                  <option value="admin">Admin</option>
                  <option value="manager">Manager</option>
                  <option value="sales">Sales</option>
                  <option value="marketing">Marketing</option>
                  <option value="support">Support</option>
                </select>
              </div>
            ))}
            <form onSubmit={handleAddNote} className="flex gap-2 pt-1">
              <input
                value={noteBody}
                onChange={(e) => setNoteBody(e.target.value)}
                placeholder="Internal note (@mention)..."
                className="h-8 flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs"
              />
              <button
                type="submit"
                className="h-8 rounded-lg bg-[#FF9F0A] px-3 text-xs font-semibold text-white"
              >
                Post
              </button>
            </form>
          </div>

          <div className="space-y-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
            {state.auditLogs.slice(0, 8).map((log) => (
              <div
                key={log.id}
                className="flex items-center justify-between rounded-lg bg-[var(--bg-canvas)] px-3 py-2 text-[11px]"
              >
                <span className="truncate">{log.targetSummary}</span>
                <span className="shrink-0 font-mono text-[10px] text-[#FF9F0A]">
                  {log.toolName}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
