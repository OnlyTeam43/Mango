"use client";

import React, { useEffect, useState } from "react";
import {
  BarChart3,
  Bot,
  CheckCircle2,
  Link2,
  Lock,
  Megaphone,
  MessageSquare,
  Plus,
  Send,
  Shield,
  Users,
} from "lucide-react";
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
  department: string;
  description: string;
  featureFlagEnv: string;
  enabled: boolean;
  status: "active" | "locked";
  allowedTools: string[];
}

export function CrmMarketingReportsTab({
  state,
  onChangeState,
}: CrmMarketingReportsTabProps) {
  const [view, setView] = useState<"marketing" | "reports" | "collab" | "channels">(
    "marketing"
  );
  const [nlQuery, setNlQuery] = useState("show me last month's lost deals by reason");
  const [noteBody, setNoteBody] = useState("");
  const [campName, setCampName] = useState("");
  const [campVarA, setCampVarA] = useState("");
  const [campVarB, setCampVarB] = useState("");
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
          riskReason: "High-risk mass outbound campaign requires human approval",
          proposedPayload: { campaignId: camp.id, channel: camp.channel },
          previewText: `Launch "${camp.name}" (${camp.channel}) with Variant A/B split.`,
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
          variantB: campVarB.trim() || undefined,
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
    setCampVarB("");
  };

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteBody.trim()) return;
    const mentions = Array.from(noteBody.matchAll(/@([A-Za-z0-9_]+)/g)).map(
      (m) => m[1]
    );
    onChangeState({
      ...state,
      notes: [
        {
          id: generateId("note"),
          entityType: "contact",
          entityId: state.contacts[0]?.id ?? "general",
          authorId: "tm_aarav",
          body: noteBody.trim(),
          mentions,
          createdAt: new Date().toISOString(),
        },
        ...state.notes,
      ],
    });
    setNoteBody("");
  };

  const embedSnippet = `<script src="https://mangoleads.vercel.app/crm-widget.js" data-webhook="/api/crm/leads/capture" async></script>`;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {(
          [
            ["marketing", "Marketing & A/B", Megaphone],
            ["reports", "NL Reports & Forecast", BarChart3],
            ["collab", "Team, RBAC & Audit", Users],
            ["channels", "Channels, Nodes & API", Bot],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setView(id)}
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold ${
              view === id
                ? "bg-[#1D1D1F] text-white dark:bg-[#F5F5F7] dark:text-[#0B0B0F]"
                : "border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
            }`}
          >
            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {view === "marketing" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 lg:col-span-5">
            <p className="text-xs font-semibold text-[var(--text-primary)]">
              Audience Segments &amp; New A/B Campaign
            </p>
            {state.segments.map((seg) => (
              <div
                key={seg.id}
                className="flex items-center justify-between rounded-lg bg-[var(--bg-canvas)] px-3 py-2 text-xs"
              >
                <div>
                  <p className="font-semibold text-[var(--text-primary)]">{seg.name}</p>
                  <p className="text-[11px] text-[var(--text-secondary)]">
                    {seg.description}
                  </p>
                </div>
                <span className="font-bold tabular-nums text-[#FF9F0A]">
                  {seg.matchCount}
                </span>
              </div>
            ))}

            <form
              onSubmit={handleCreateCampaign}
              className="space-y-2 border-t border-[var(--border-subtle)] pt-3"
            >
              <input
                required
                value={campName}
                onChange={(e) => setCampName(e.target.value)}
                placeholder="Campaign name *"
                className="h-8 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs"
              />
              <input
                required
                value={campVarA}
                onChange={(e) => setCampVarA(e.target.value)}
                placeholder="Variant A message (human Brand Voice) *"
                className="h-8 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs"
              />
              <input
                value={campVarB}
                onChange={(e) => setCampVarB(e.target.value)}
                placeholder="Variant B (optional A/B split test)"
                className="h-8 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs"
              />
              <button
                type="submit"
                className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#FF9F0A] px-3 text-xs font-semibold text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                Save A/B Campaign
              </button>
            </form>
          </div>

          <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 lg:col-span-7">
            <p className="text-xs font-semibold text-[var(--text-primary)]">
              Campaigns &amp; Revenue Attribution
            </p>
            {state.campaigns.map((cmp) => (
              <div
                key={cmp.id}
                className="space-y-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[var(--text-primary)]">
                    {cmp.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleQueueCampaign(cmp.id)}
                    className="inline-flex h-7 items-center gap-1 rounded bg-[#1D1D1F] px-2.5 text-[11px] font-semibold text-white dark:bg-[#FF9F0A] dark:text-black"
                  >
                    <Send className="h-3 w-3" />
                    Queue Bulk Send
                  </button>
                </div>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  Variant A: {cmp.variantA}
                </p>
                {cmp.variantB && (
                  <p className="text-[11px] text-[var(--text-secondary)]">
                    Variant B: {cmp.variantB}
                  </p>
                )}
                <div className="grid grid-cols-4 gap-2 border-t border-[var(--border-subtle)] pt-2 text-[11px]">
                  <span>Sent: {cmp.sentCount}</span>
                  <span>Opens: {cmp.openRate}%</span>
                  <span>Clicks: {cmp.clickRate}%</span>
                  <span className="font-semibold text-[#30D158]">
                    ROI: ₹{cmp.attributedRevenue.toLocaleString("en-IN")}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {view === "reports" && (
        <div className="space-y-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <div>
            <p className="text-xs font-semibold text-[var(--text-primary)]">
              Natural-Language Analytics &amp; Revenue Forecast
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <input
                value={nlQuery}
                onChange={(e) => setNlQuery(e.target.value)}
                className="h-9 min-w-[240px] flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs"
              />
              {[
                "show me lost deals by reason",
                "leads by channel",
                "support ticket sla",
                "pipeline forecast",
              ].map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => setNlQuery(q)}
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
            <p className="text-sm font-semibold text-[var(--text-primary)]">
              {report.headline}
            </p>
            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {report.rows.map((row) => (
                <div
                  key={row.label}
                  className="flex items-center justify-between rounded-lg bg-[var(--bg-surface)] px-3 py-2 text-xs"
                >
                  <span className="text-[var(--text-secondary)]">{row.label}</span>
                  <span className="font-semibold tabular-nums text-[var(--text-primary)]">
                    {row.value}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {view === "collab" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 lg:col-span-6">
            <p className="text-xs font-semibold text-[var(--text-primary)]">
              Team RBAC &amp; Internal @Mention Notes
            </p>
            <div className="space-y-1.5">
              {state.team.map((tm) => (
                <div
                  key={tm.id}
                  className="flex items-center justify-between rounded-lg bg-[var(--bg-canvas)] px-3 py-2 text-xs"
                >
                  <div>
                    <p className="font-semibold">{tm.name}</p>
                    <p className="text-[11px] text-[var(--text-secondary)]">
                      {tm.skills.join(", ")}
                    </p>
                  </div>
                  <select
                    value={tm.role}
                    onChange={(e) =>
                      onChangeState({
                        ...state,
                        team: state.team.map((m) =>
                          m.id === tm.id
                            ? { ...m, role: e.target.value as CrmRole }
                            : m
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
            </div>

            <form onSubmit={handleAddNote} className="flex gap-2 pt-2">
              <input
                value={noteBody}
                onChange={(e) => setNoteBody(e.target.value)}
                placeholder="Write internal handoff note with @mention..."
                className="h-8 flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs"
              />
              <button
                type="submit"
                className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#FF9F0A] px-3 text-xs font-semibold text-white"
              >
                <MessageSquare className="h-3 w-3" />
                Post
              </button>
            </form>

            {state.notes.map((n) => (
              <div
                key={n.id}
                className="rounded-lg bg-[var(--bg-canvas)] px-3 py-2 text-[11px]"
              >
                {n.body}
              </div>
            ))}
          </div>

          <div className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 lg:col-span-6">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
              <Shield className="h-4 w-4 text-[#30D158]" />
              PII-Redacted Agent Audit Trail
            </p>
            <div className="max-h-[300px] space-y-2 overflow-y-auto">
              {state.auditLogs.map((log) => (
                <div
                  key={log.id}
                  className="rounded-lg bg-[var(--bg-canvas)] p-2.5 text-[11px]"
                >
                  <div className="flex items-center justify-between font-semibold">
                    <span className="text-[#FF9F0A]">{log.toolName}</span>
                    <span className="uppercase text-[var(--text-secondary)]">
                      {log.approvalStatus}
                    </span>
                  </div>
                  <p className="mt-1 text-[var(--text-primary)]">{log.targetSummary}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {view === "channels" && (
        <div className="space-y-4">
          {/* 4-Agent Architecture Cards */}
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[var(--text-primary)]">
                4-Agent Architecture (LLM Default: {providerDefault})
              </p>
              <a
                href="/api/crm/openapi.json"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#FF9F0A] underline"
              >
                <Link2 className="h-3 w-3" />
                OpenAPI 3.1 Spec
              </a>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-[#30D158]/40 bg-[#30D158]/8 p-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">CRM Main Agent</span>
                  <CheckCircle2 className="h-4 w-4 text-[#30D158]" />
                </div>
                <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
                  Active Phase 1 Orchestrator handling all workflows end-to-end.
                </p>
              </div>

              {nodes.map((n) => (
                <div
                  key={n.id}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">{n.title}</span>
                    <Lock className="h-3.5 w-3.5 text-[#FF9F0A]" />
                  </div>
                  <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
                    {n.enabled ? "Active" : "Locked / Coming soon"} ({n.featureFlagEnv}=
                    {String(n.enabled)})
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Connected Platforms & Website Embed */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {state.integrations.map((int) => (
              <div
                key={int.id}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[var(--text-primary)]">
                    {int.name}
                  </span>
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
                    className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                      int.connected
                        ? "bg-[#30D158]/15 text-[#248A3D] dark:text-[#30D158]"
                        : "bg-[var(--bg-canvas)] text-[var(--text-secondary)]"
                    }`}
                  >
                    {int.connected ? "Connected" : "Connect"}
                  </button>
                </div>
                <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
                  {int.configSummary}
                </p>
                <p className="mt-2 font-mono text-[10px] text-[#FF9F0A]">
                  {int.webhookPath} · {int.leadsCapturedCount} captured
                </p>
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 text-xs">
            <p className="font-semibold text-[var(--text-primary)]">
              Website Lead Capture Embed Snippet
            </p>
            <code className="mt-2 block overflow-x-auto rounded-lg bg-[var(--bg-canvas)] p-2.5 font-mono text-[11px] text-[var(--text-primary)]">
              {embedSnippet}
            </code>
          </div>
        </div>
      )}
    </div>
  );
}
