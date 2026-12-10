"use client";

import React, { useState } from "react";
import { Check, Plus, Sparkles, X } from "lucide-react";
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
  const [subTab, setSubTab] = useState<"rules" | "approvals" | "tickets">("rules");
  const [ruleName, setRuleName] = useState("");
  const [ruleTrigger, setRuleTrigger] =
    useState<CrmPlatformState["automations"][number]["trigger"]>("lead_captured");
  const [ticketSubject, setTicketSubject] = useState("");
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
                  approvedBy: "Approved",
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
          toolName: target?.toolName ?? "approval",
          targetSummary: `${decision.toUpperCase()} AI draft`,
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
          conditionSummary: "All channels",
          channelScope: "all",
          actions: ["ai_draft_reply"],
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
          contactId: state.contacts[0]?.id ?? "",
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
      instruction: subject,
    });
    setSuggestedTicketReply((prev) => ({ ...prev, [ticketId]: drafted.reply }));
  };

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        {(
          [
            ["rules", `Rules (${state.automations.length})`],
            ["approvals", `Approvals (${pendingApprovals.length})`],
            ["tickets", `Tickets (${state.tickets.length})`],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setSubTab(id)}
            className={`h-8 rounded-lg px-3 text-xs font-medium ${
              subTab === id
                ? "bg-[#1D1D1F] text-white dark:bg-[#F5F5F7] dark:text-[#0B0B0F]"
                : "border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {subTab === "rules" && (
        <div className="space-y-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
          <form onSubmit={handleAddRule} className="flex flex-wrap gap-2">
            <input
              required
              value={ruleName}
              onChange={(e) => setRuleName(e.target.value)}
              placeholder="New rule name..."
              className="h-8 min-w-[180px] flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs"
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
              <option value="lead_captured">Lead Captured</option>
              <option value="inbound_message">Inbound Message</option>
              <option value="no_reply_3d">No Reply 3d</option>
              <option value="stage_changed">Stage Changed</option>
            </select>
            <button
              type="submit"
              className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#FF9F0A] px-3 text-xs font-semibold text-white"
            >
              <Plus className="h-3.5 w-3.5" />
              Add
            </button>
          </form>

          {state.automations.map((rule) => (
            <div
              key={rule.id}
              className="flex items-center justify-between rounded-lg bg-[var(--bg-canvas)] px-3 py-2 text-xs"
            >
              <div>
                <p className="font-medium text-[var(--text-primary)]">{rule.name}</p>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  {rule.trigger} → {rule.actions.join(", ")}
                </p>
              </div>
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
                {rule.active ? "On" : "Off"}
              </button>
            </div>
          ))}
        </div>
      )}

      {subTab === "approvals" && (
        <div className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
          {pendingApprovals.length === 0 ? (
            <p className="text-xs text-[var(--text-secondary)]">All caught up.</p>
          ) : (
            pendingApprovals.map((apr) => (
              <div
                key={apr.id}
                className="space-y-2 rounded-lg bg-[var(--bg-canvas)] p-3 text-xs"
              >
                <p className="text-[var(--text-primary)]">{apr.previewText}</p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleApprovalDecision(apr.id, "approved")}
                    className="inline-flex h-7 items-center gap-1 rounded bg-[#30D158] px-2.5 text-[11px] font-semibold text-white"
                  >
                    <Check className="h-3 w-3" />
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApprovalDecision(apr.id, "rejected")}
                    className="inline-flex h-7 items-center gap-1 rounded border border-[var(--border-subtle)] px-2.5 text-[11px] text-[var(--text-secondary)]"
                  >
                    <X className="h-3 w-3" />
                    Reject
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {subTab === "tickets" && (
        <div className="space-y-2.5">
          <form
            onSubmit={handleCreateTicket}
            className="flex gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3"
          >
            <input
              required
              value={ticketSubject}
              onChange={(e) => setTicketSubject(e.target.value)}
              placeholder="New support ticket..."
              className="h-8 flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs"
            />
            <button
              type="submit"
              className="h-8 rounded-lg bg-[#FF9F0A] px-3 text-xs font-semibold text-white"
            >
              Add
            </button>
          </form>

          {state.tickets.map((t) => {
            const contact = state.contacts.find((c) => c.id === t.contactId);
            const draft = suggestedTicketReply[t.id];
            return (
              <div
                key={t.id}
                className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[var(--text-primary)]">
                    {t.subject} · {contact?.name ?? "Customer"}
                  </span>
                  <select
                    value={t.status}
                    onChange={(e) =>
                      onChangeState({
                        ...state,
                        tickets: state.tickets.map((item) =>
                          item.id === t.id
                            ? { ...item, status: e.target.value as typeof t.status }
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
                <button
                  type="button"
                  onClick={() =>
                    void handleSuggestTicketReply(t.id, t.contactId, t.subject)
                  }
                  className="inline-flex h-7 items-center gap-1 rounded border border-[#FF9F0A]/40 bg-[#FF9F0A]/10 px-2.5 text-[11px] font-semibold text-[#FF9F0A]"
                >
                  <Sparkles className="h-3 w-3" />
                  Suggest Reply
                </button>
                {draft && (
                  <p className="rounded bg-[var(--bg-canvas)] p-2.5 text-[11px] text-[var(--text-primary)]">
                    {draft}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
