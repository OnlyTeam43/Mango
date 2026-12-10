"use client";

import React, { useState } from "react";
import {
  Check,
  Clock,
  LifeBuoy,
  Plus,
  Sparkles,
  Workflow,
  X,
} from "lucide-react";
import { generateGroundedHumanReply } from "@/lib/crm/agents/memoryGuardrail";
import { generateId } from "@/lib/utils";
import type { CrmPlatformState } from "@/types/crmPlatform";

interface CrmAutomationSupportTabProps {
  state: CrmPlatformState;
  onChangeState: (next: CrmPlatformState) => void;
}

export function CrmAutomationSupportTab({
  state,
  onChangeState,
}: CrmAutomationSupportTabProps) {
  const [subTab, setSubTab] = useState<"automation" | "support">("automation");
  const [ruleName, setRuleName] = useState("");
  const [ruleTrigger, setRuleTrigger] =
    useState<CrmPlatformState["automations"][number]["trigger"]>("lead_captured");
  const [ruleCondition, setRuleCondition] = useState("Source = Instagram DM or WhatsApp");
  const [ticketSubject, setTicketSubject] = useState("");
  const [ticketContactId, setTicketContactId] = useState(state.contacts[0]?.id ?? "");
  const [suggestedTicketReply, setSuggestedTicketReply] = useState<Record<string, string>>({});

  const pendingApprovals = state.approvals.filter((a) => a.status === "pending");

  const handleApprovalDecision = (
    approvalId: string,
    decision: "approved" | "rejected"
  ) => {
    const target = state.approvals.find((a) => a.id === approvalId);
    const now = new Date().toISOString();
    let updatedContacts = state.contacts;

    if (decision === "approved" && target?.contactId) {
      updatedContacts = state.contacts.map((c) =>
        c.id === target.contactId
          ? {
              ...c,
              updatedAt: now,
              messages: [
                ...c.messages,
                {
                  id: generateId("msg"),
                  sender: "ai_agent",
                  channel: target.channel ?? c.source,
                  text: target.previewText,
                  createdAt: now,
                  approvedBy: "Human Approved",
                  groundedFromMemory: true,
                },
              ],
            }
          : c
      );
    }

    onChangeState({
      ...state,
      contacts: updatedContacts,
      approvals: state.approvals.map((a) =>
        a.id === approvalId
          ? { ...a, status: decision, decidedAt: now, decidedBy: "Admin" }
          : a
      ),
      auditLogs: [
        {
          id: generateId("aud"),
          actorType: "user" as const,
          actorId: "Admin",
          toolName: target?.toolName ?? "approval_decision",
          targetSummary: `${decision.toUpperCase()} outbound AI draft`,
          approvalStatus: decision,
          piiRedacted: true,
          createdAt: now,
        },
        ...state.auditLogs,
      ].slice(0, 100),
    });
  };

  const handleAddRule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ruleName.trim()) return;
    onChangeState({
      ...state,
      automations: [
        {
          id: generateId("auto"),
          name: ruleName.trim(),
          active: true,
          trigger: ruleTrigger,
          conditionSummary: ruleCondition,
          channelScope: "all",
          actions: ["ai_draft_reply", "create_task"],
          requireHumanApproval: true,
          runsCount: 0,
        },
        ...state.automations,
      ],
    });
    setRuleName("");
  };

  const handleCreateTicket = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticketSubject.trim()) return;
    const now = new Date().toISOString();
    onChangeState({
      ...state,
      tickets: [
        {
          id: generateId("tkt"),
          subject: ticketSubject.trim(),
          contactId: ticketContactId,
          channel: "whatsapp",
          priority: "high",
          status: "open",
          assignedToId: "tm_sara",
          slaFirstResponseDueAt: new Date(Date.now() + 2 * 3600000).toISOString(),
          slaResolutionDueAt: new Date(Date.now() + 24 * 3600000).toISOString(),
          messages: [
            {
              id: generateId("tmsg"),
              sender: "customer",
              body: ticketSubject.trim(),
              createdAt: now,
            },
          ],
          createdAt: now,
          updatedAt: now,
        },
        ...state.tickets,
      ],
    });
    setTicketSubject("");
  };

  const handleSuggestTicketReply = async (ticketId: string, contactId: string, subject: string) => {
    const contact = state.contacts.find((c) => c.id === contactId) ?? state.contacts[0];
    if (!contact) return;
    const drafted = await generateGroundedHumanReply({
      brand: state.brandProfile,
      contact,
      docs: state.knowledgeDocs,
      channel: contact.source,
      instruction: `Help resolve customer support ticket: "${subject}" using SLA and Refund policies.`,
    });
    setSuggestedTicketReply((prev) => ({ ...prev, [ticketId]: drafted.reply }));
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setSubTab("automation")}
          className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold ${
            subTab === "automation"
              ? "bg-[#1D1D1F] text-white dark:bg-[#F5F5F7] dark:text-[#0B0B0F]"
              : "border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
          }`}
        >
          <Workflow className="h-3.5 w-3.5" />
          Automation &amp; Approval Queue ({pendingApprovals.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab("support")}
          className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold ${
            subTab === "support"
              ? "bg-[#1D1D1F] text-white dark:bg-[#F5F5F7] dark:text-[#0B0B0F]"
              : "border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
          }`}
        >
          <LifeBuoy className="h-3.5 w-3.5" />
          Customer Support Desk ({state.tickets.length})
        </button>
      </div>

      {subTab === "automation" ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Visual Trigger -> Condition -> Action Rule Builder */}
          <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 lg:col-span-7">
            <p className="text-xs font-semibold text-[var(--text-primary)]">
              Visual Rule Builder (Trigger → Condition → Action)
            </p>
            <form onSubmit={handleAddRule} className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <input
                required
                value={ruleName}
                onChange={(e) => setRuleName(e.target.value)}
                placeholder="Rule name (e.g. IG Ad Drip) *"
                className="h-8 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs"
              />
              <select
                value={ruleTrigger}
                onChange={(e) =>
                  setRuleTrigger(
                    e.target.value as CrmPlatformState["automations"][number]["trigger"]
                  )
                }
                className="h-8 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 text-xs"
              >
                <option value="lead_captured">Trigger: Lead Captured</option>
                <option value="inbound_message">Trigger: Inbound DM/WA</option>
                <option value="no_reply_3d">Trigger: No Reply (3d)</option>
                <option value="stage_changed">Trigger: Stage Changed</option>
              </select>
              <button
                type="submit"
                className="inline-flex h-8 items-center justify-center gap-1 rounded-lg bg-[#FF9F0A] px-3 text-xs font-semibold text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Rule
              </button>
              <input
                value={ruleCondition}
                onChange={(e) => setRuleCondition(e.target.value)}
                placeholder="Condition"
                className="h-8 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs sm:col-span-3"
              />
            </form>

            <div className="space-y-2 pt-1">
              {state.automations.map((rule) => (
                <div
                  key={rule.id}
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[var(--text-primary)]">
                      {rule.name}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onChangeState({
                          ...state,
                          automations: state.automations.map((a) =>
                            a.id === rule.id ? { ...a, active: !a.active } : a
                          ),
                        })
                      }
                      className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                        rule.active
                          ? "bg-[#30D158]/15 text-[#248A3D] dark:text-[#30D158]"
                          : "bg-[var(--bg-surface)] text-[var(--text-secondary)]"
                      }`}
                    >
                      {rule.active ? "Active" : "Paused"}
                    </button>
                  </div>
                  <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
                    <strong>{rule.trigger}</strong> → {rule.conditionSummary} →{" "}
                    {rule.actions.join(", ")}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Human Approval Queue */}
          <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 lg:col-span-5">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
              <Clock className="h-4 w-4 text-[#FF9F0A]" />
              Human-in-the-Loop Approval Queue
            </p>
            {pendingApprovals.length === 0 ? (
              <p className="text-xs text-[var(--text-secondary)]">
                No high-risk drafts waiting for approval.
              </p>
            ) : (
              pendingApprovals.map((apr) => (
                <div
                  key={apr.id}
                  className="space-y-2 rounded-lg border border-[#FF9F0A]/30 bg-[#FF9F0A]/8 p-3 text-xs"
                >
                  <p className="text-[11px] font-semibold text-[#FF9F0A]">
                    {apr.toolName} · {apr.riskReason}
                  </p>
                  <p className="rounded bg-[var(--bg-surface)] p-2 text-[11px] text-[var(--text-primary)]">
                    &ldquo;{apr.previewText}&rdquo;
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleApprovalDecision(apr.id, "approved")}
                      className="inline-flex h-7 items-center gap-1 rounded bg-[#30D158] px-2.5 text-[11px] font-semibold text-white"
                    >
                      <Check className="h-3 w-3" />
                      Approve &amp; Send
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApprovalDecision(apr.id, "rejected")}
                      className="inline-flex h-7 items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[11px] text-[var(--text-secondary)]"
                    >
                      <X className="h-3 w-3" />
                      Reject
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <form
            onSubmit={handleCreateTicket}
            className="flex flex-wrap gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
          >
            <select
              value={ticketContactId}
              onChange={(e) => setTicketContactId(e.target.value)}
              className="h-9 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs"
            >
              {state.contacts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <input
              required
              value={ticketSubject}
              onChange={(e) => setTicketSubject(e.target.value)}
              placeholder="New ticket subject / complaint..."
              className="h-9 min-w-[220px] flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs"
            />
            <button
              type="submit"
              className="h-9 rounded-lg bg-[#FF9F0A] px-3.5 text-xs font-semibold text-white"
            >
              Log Ticket
            </button>
          </form>

          {state.tickets.map((t) => {
            const contact = state.contacts.find((c) => c.id === t.contactId);
            const draft = suggestedTicketReply[t.id];
            return (
              <div
                key={t.id}
                className="space-y-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold text-[var(--text-primary)]">{t.subject}</p>
                    <p className="text-[11px] text-[var(--text-secondary)]">
                      Customer: {contact?.name ?? "Unknown"} · History:{" "}
                      {contact?.memory.summary}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-[#FF9F0A]/15 px-2 py-0.5 text-[10px] font-semibold uppercase text-[#FF9F0A]">
                      {t.priority} · SLA {t.slaFirstResponseDueAt.slice(11, 16)} UTC
                    </span>
                    <select
                      value={t.status}
                      onChange={(e) =>
                        onChangeState({
                          ...state,
                          tickets: state.tickets.map((item) =>
                            item.id === t.id
                              ? {
                                  ...item,
                                  status: e.target.value as typeof t.status,
                                  updatedAt: new Date().toISOString(),
                                }
                              : item
                          ),
                        })
                      }
                      className="h-7 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 text-[11px]"
                    >
                      <option value="open">Open</option>
                      <option value="in_progress">In Progress</option>
                      <option value="escalated">Escalated</option>
                      <option value="resolved">Resolved</option>
                    </select>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      void handleSuggestTicketReply(t.id, t.contactId, t.subject)
                    }
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#FF9F0A]/40 bg-[#FF9F0A]/10 px-3 text-[11px] font-semibold text-[#FF9F0A]"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    AI Suggested Reply (Brand Memory)
                  </button>
                </div>

                {draft && (
                  <div className="rounded-lg bg-[var(--bg-canvas)] p-3 text-[11px] text-[var(--text-primary)]">
                    <p className="font-semibold text-[#FF9F0A]">Suggested Reply:</p>
                    <p className="mt-1">{draft}</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
