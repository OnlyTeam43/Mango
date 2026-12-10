"use client";

import React, { useMemo, useState } from "react";
import {
  Bot,
  Brain,
  CheckCircle2,
  Clock,
  Lock,
  Send,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { generateGroundedHumanReply, refreshLeadMemoryFromMessage } from "@/lib/crm/agents/memoryGuardrail";
import { runMainAgentCommand } from "@/lib/crm/agents/mainAgent";
import { CHANNEL_META } from "@/lib/crm/seedData";
import { generateId } from "@/lib/utils";
import type {
  CrmChannelSource,
  CrmContact,
  CrmPlatformState,
} from "@/types/crmPlatform";

interface CrmInboxAgentTabProps {
  state: CrmPlatformState;
  onChangeState: (next: CrmPlatformState) => void;
  selectedContactId: string | null;
  onSelectContactId: (id: string) => void;
}

export function CrmInboxAgentTab({
  state,
  onChangeState,
  selectedContactId,
  onSelectContactId,
}: CrmInboxAgentTabProps) {
  const [channelFilter, setChannelFilter] = useState<CrmChannelSource | "all">("all");
  const [agentPrompt, setAgentPrompt] = useState("");
  const [agentBusy, setAgentBusy] = useState(false);
  const [draftText, setDraftText] = useState("");
  const [draftMeta, setDraftMeta] = useState<string | null>(null);
  const [draftBusy, setDraftBusy] = useState(false);
  const [simulateInboundText, setSimulateInboundText] = useState("");

  const filteredContacts = useMemo(() => {
    if (channelFilter === "all") return state.contacts;
    return state.contacts.filter((c) => c.source === channelFilter);
  }, [state.contacts, channelFilter]);

  const activeContact: CrmContact | null = useMemo(() => {
    return (
      filteredContacts.find((c) => c.id === selectedContactId) ??
      filteredContacts[0] ??
      null
    );
  }, [filteredContacts, selectedContactId]);

  const latestAgentReply = state.agentMessages[state.agentMessages.length - 1];

  const handleRunAgent = async (customPrompt?: string) => {
    const prompt = (customPrompt ?? agentPrompt).trim();
    if (!prompt || agentBusy) return;
    setAgentBusy(true);
    try {
      const res = await fetch("/api/crm/agent/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "command", prompt, state }),
      });
      if (res.ok) {
        const data = (await res.json()) as { nextState: CrmPlatformState };
        onChangeState(data.nextState);
      } else {
        const localOut = await runMainAgentCommand({ prompt, state });
        onChangeState(localOut.nextState);
      }
      if (!customPrompt) setAgentPrompt("");
    } catch {
      const localOut = await runMainAgentCommand({ prompt, state });
      onChangeState(localOut.nextState);
      if (!customPrompt) setAgentPrompt("");
    } finally {
      setAgentBusy(false);
    }
  };

  const handleDraftHumanReply = async () => {
    if (!activeContact || draftBusy) return;
    setDraftBusy(true);
    setDraftMeta(null);
    try {
      const res = await fetch("/api/crm/agent/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "draft_reply",
          contactId: activeContact.id,
          channel: activeContact.source,
          state,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          reply: string;
          providerUsed: string;
          knowledgeHits: { docTitle: string }[];
        };
        setDraftText(data.reply);
        setDraftMeta(
          `Grounded in Brand Memory v${state.brandProfile.version}${
            data.knowledgeHits.length
              ? ` + ${data.knowledgeHits[0].docTitle}`
              : ""
          } · ${data.providerUsed}`
        );
      } else {
        const fallback = await generateGroundedHumanReply({
          brand: state.brandProfile,
          contact: activeContact,
          docs: state.knowledgeDocs,
          channel: activeContact.source,
        });
        setDraftText(fallback.reply);
        setDraftMeta(
          `Grounded in Brand Memory v${state.brandProfile.version} · ${fallback.providerUsed}`
        );
      }
    } catch {
      const fallback = await generateGroundedHumanReply({
        brand: state.brandProfile,
        contact: activeContact,
        docs: state.knowledgeDocs,
        channel: activeContact.source,
      });
      setDraftText(fallback.reply);
      setDraftMeta(
        `Grounded in Brand Memory v${state.brandProfile.version} · ${fallback.providerUsed}`
      );
    } finally {
      setDraftBusy(false);
    }
  };

  const handleSendReply = (queueForApproval: boolean) => {
    if (!activeContact || !draftText.trim()) return;
    const now = new Date().toISOString();
    const text = draftText.trim();

    if (queueForApproval) {
      onChangeState({
        ...state,
        approvals: [
          {
            id: generateId("apr"),
            toolName: "send_human_reply",
            riskReason: "Manual review enabled before sending outbound reply",
            contactId: activeContact.id,
            channel: activeContact.source,
            proposedPayload: { contactId: activeContact.id, channel: activeContact.source },
            previewText: text,
            status: "pending",
            requestedAt: now,
          },
          ...state.approvals,
        ],
      });
      setDraftText("");
      setDraftMeta("Queued in Human Approval Queue (Automation tab).");
      return;
    }

    const updatedMemory = refreshLeadMemoryFromMessage(
      activeContact.memory,
      `Agent replied: ${text}`,
      activeContact.source
    );

    onChangeState({
      ...state,
      contacts: state.contacts.map((c) =>
        c.id === activeContact.id
          ? {
              ...c,
              updatedAt: now,
              memory: updatedMemory,
              messages: [
                ...c.messages,
                {
                  id: generateId("msg"),
                  sender: draftMeta ? "ai_agent" : "human_teammate",
                  channel: c.source,
                  text,
                  createdAt: now,
                  approvedBy: draftMeta ? "Human Approved" : "Teammate",
                  groundedFromMemory: Boolean(draftMeta),
                },
              ],
              timeline: [
                {
                  id: generateId("tl"),
                  type: c.source === "whatsapp" ? "whatsapp" : "instagram",
                  summary: `Sent ${CHANNEL_META[c.source].label} reply`,
                  createdAt: now,
                  actor: draftMeta ? "Main Agent" : "Teammate",
                },
                ...c.timeline,
              ],
            }
          : c
      ),
      auditLogs: [
        {
          id: generateId("aud"),
          actorType: (draftMeta ? "main_agent" : "user") as "main_agent" | "user",
          actorId: draftMeta ? "CRM Main Agent" : "Human Teammate",
          toolName: "send_message",
          targetSummary: `Sent ${activeContact.source} reply to ${activeContact.name}`,
          approvalStatus: "approved" as const,
          piiRedacted: true,
          createdAt: now,
        },
        ...state.auditLogs,
      ].slice(0, 100),
    });

    setDraftText("");
    setDraftMeta("Sent & Per-Lead Memory updated.");
  };

  const handleSimulateLeadReply = () => {
    if (!activeContact || !simulateInboundText.trim()) return;
    const now = new Date().toISOString();
    const text = simulateInboundText.trim();
    const updatedMemory = refreshLeadMemoryFromMessage(
      activeContact.memory,
      text,
      activeContact.source
    );

    onChangeState({
      ...state,
      contacts: state.contacts.map((c) =>
        c.id === activeContact.id
          ? {
              ...c,
              updatedAt: now,
              memory: updatedMemory,
              messages: [
                ...c.messages,
                {
                  id: generateId("msg"),
                  sender: "lead",
                  channel: c.source,
                  text,
                  createdAt: now,
                },
              ],
            }
          : c
      ),
    });
    setSimulateInboundText("");
  };

  return (
    <div className="space-y-4">
      {/* Main Agent Orchestrator Command Bar */}
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#FF9F0A]/15 text-[#FF9F0A]">
              <Bot className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <p className="text-xs font-semibold text-[var(--text-primary)]">
                CRM Main Agent · Active Orchestrator
              </p>
              <p className="text-[11px] text-[var(--text-secondary)]">
                Talk naturally to run follow-ups, score IG/WA leads, check SLAs, or query pipeline reports.
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-1 text-[10px] font-medium text-[var(--text-secondary)]">
            <Lock className="h-3 w-3 text-[#FF9F0A]" aria-hidden="true" />
            3 Node Agents Locked (Phase 2)
          </span>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleRunAgent();
          }}
          className="mt-3 flex flex-wrap gap-2"
        >
          <input
            type="text"
            value={agentPrompt}
            onChange={(e) => setAgentPrompt(e.target.value)}
            placeholder='Try: "Follow up with all leads who havent replied in 3 days" or "Show lost deals by reason"'
            className="h-9 min-w-[240px] flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:border-[#FF9F0A] focus:outline-none"
          />
          <button
            type="submit"
            disabled={agentBusy}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#FF9F0A] px-3.5 text-xs font-semibold text-white transition hover:brightness-105 disabled:opacity-60"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{agentBusy ? "Running..." : "Ask Main Agent"}</span>
          </button>
        </form>

        <div className="mt-2 flex flex-wrap gap-1.5">
          {[
            "Follow up with all leads who haven't replied in 3 days",
            "Re-score all Instagram and WhatsApp leads",
            "Show me lost deals by reason",
            "Check open support ticket SLA",
          ].map((quick) => (
            <button
              key={quick}
              type="button"
              onClick={() => void handleRunAgent(quick)}
              className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-1 text-[11px] text-[var(--text-secondary)] transition hover:border-[#FF9F0A]/50 hover:text-[var(--text-primary)]"
            >
              {quick}
            </button>
          ))}
        </div>

        {latestAgentReply && (
          <div className="mt-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs">
            <p className="whitespace-pre-line text-[var(--text-primary)]">
              {latestAgentReply.content.replace(/\*\*/g, "")}
            </p>
            {latestAgentReply.steps && latestAgentReply.steps.length > 0 && (
              <div className="mt-2 space-y-1 border-t border-[var(--border-subtle)] pt-2">
                {latestAgentReply.steps.map((s, idx) => (
                  <p
                    key={`${s.tool}_${idx}`}
                    className="flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)]"
                  >
                    <CheckCircle2 className="h-3 w-3 shrink-0 text-[#30D158]" />
                    <span className="font-mono text-[10px] text-[#FF9F0A]">
                      {s.tool}
                    </span>
                    <span>· {s.detail}</span>
                  </p>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* 3-Column Omnichannel Human-Like Conversation Workspace */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left: Channel Lead Feed */}
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] lg:col-span-3">
          <div className="border-b border-[var(--border-subtle)] p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[var(--text-primary)]">
                Omnichannel Inbox ({filteredContacts.length})
              </p>
              <select
                value={channelFilter}
                onChange={(e) =>
                  setChannelFilter(e.target.value as CrmChannelSource | "all")
                }
                aria-label="Filter inbox by channel"
                className="h-7 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 text-[11px] text-[var(--text-primary)]"
              >
                <option value="all">All Channels</option>
                <option value="instagram_dm">Instagram DM</option>
                <option value="whatsapp">WhatsApp</option>
                <option value="facebook_ad">Meta Lead Ad</option>
                <option value="website_chat">Website Chat</option>
              </select>
            </div>
          </div>

          <div className="divide-y divide-[var(--border-subtle)]">
            {filteredContacts.map((c) => {
              const meta = CHANNEL_META[c.source];
              const isSelected = activeContact?.id === c.id;
              const lastMsg = c.messages[c.messages.length - 1];
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    onSelectContactId(c.id);
                    setDraftText("");
                    setDraftMeta(null);
                  }}
                  className={`w-full p-3 text-left transition hover:bg-[var(--bg-canvas)]/70 ${
                    isSelected ? "bg-[#FF9F0A]/8" : ""
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-semibold text-[var(--text-primary)]">
                      {c.name}
                    </span>
                    <span className="shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold tabular-nums bg-[var(--bg-canvas)] text-[#FF9F0A]">
                      {c.aiScore}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center gap-1.5">
                    <span
                      className="rounded px-1.5 py-0.5 text-[10px] font-semibold text-white"
                      style={{ backgroundColor: meta.color }}
                    >
                      {meta.short}
                    </span>
                    <span className="truncate text-[11px] text-[var(--text-secondary)]">
                      {c.company || c.location}
                    </span>
                  </div>
                  {lastMsg && (
                    <p className="mt-1.5 line-clamp-2 text-[11px] text-[var(--text-secondary)]">
                      {lastMsg.text}
                    </p>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Center: Active Thread & Human-Like Brand-Memory Responder */}
        <div className="flex flex-col rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] lg:col-span-5">
          {!activeContact ? (
            <div className="p-8 text-center text-xs text-[var(--text-secondary)]">
              Select a conversation to inspect and reply.
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-4 py-3">
                <div>
                  <p className="text-sm font-semibold text-[var(--text-primary)]">
                    {activeContact.name}
                  </p>
                  <p className="text-[11px] text-[var(--text-secondary)]">
                    {CHANNEL_META[activeContact.source].label}
                    {activeContact.campaignName
                      ? ` · ${activeContact.campaignName}`
                      : ""}
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      onChangeState({
                        ...state,
                        contacts: state.contacts.map((c) =>
                          c.id === activeContact.id
                            ? { ...c, autoReplyEnabled: !c.autoReplyEnabled }
                            : c
                        ),
                      })
                    }
                    className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                      activeContact.autoReplyEnabled
                        ? "bg-[#30D158]/15 text-[#248A3D] dark:text-[#30D158]"
                        : "bg-[var(--bg-canvas)] text-[var(--text-secondary)]"
                    }`}
                  >
                    {activeContact.autoReplyEnabled
                      ? "Auto-Reply: ON"
                      : "Human Approval Mode"}
                  </button>
                </div>
              </div>

              {/* Conversation History */}
              <div className="max-h-[340px] flex-1 space-y-3 overflow-y-auto p-4">
                {activeContact.messages.map((m) => {
                  const isLead = m.sender === "lead";
                  return (
                    <div
                      key={m.id}
                      className={`flex flex-col ${
                        isLead ? "items-start" : "items-end"
                      }`}
                    >
                      <div
                        className={`max-w-[88%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed ${
                          isLead
                            ? "border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                            : "bg-[#1D1D1F] text-[#F5F5F7] dark:bg-[#FF9F0A] dark:text-black"
                        }`}
                      >
                        <p className="whitespace-pre-line">{m.text}</p>
                      </div>
                      <span className="mt-1 text-[10px] text-[var(--text-secondary)]">
                        {isLead
                          ? activeContact.name
                          : m.sender === "ai_agent"
                          ? `AI Agent · ${m.approvedBy || "Brand Memory"}`
                          : "Team"}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Simulate Lead Message Tester */}
              <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)]/50 px-4 py-2">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={simulateInboundText}
                    onChange={(e) => setSimulateInboundText(e.target.value)}
                    placeholder={`Test incoming ${CHANNEL_META[activeContact.source].short} reply from ${activeContact.name.split(" ")[0]}...`}
                    className="h-8 flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[11px] text-[var(--text-primary)] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleSimulateLeadReply}
                    className="h-8 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[11px] font-medium text-[var(--text-primary)] hover:border-[#FF9F0A]"
                  >
                    + Simulate Lead Msg
                  </button>
                </div>
              </div>

              {/* Composer */}
              <div className="space-y-2 border-t border-[var(--border-subtle)] p-3">
                {draftMeta && (
                  <p className="flex items-center gap-1.5 text-[11px] font-medium text-[#FF9F0A]">
                    <Brain className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{draftMeta}</span>
                  </p>
                )}

                <textarea
                  rows={3}
                  value={draftText}
                  onChange={(e) => setDraftText(e.target.value)}
                  placeholder="Write a reply or click 'AI Draft Human Reply' to generate from Brand + Lead Memory..."
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5 text-xs text-[var(--text-primary)] focus:border-[#FF9F0A] focus:outline-none"
                />

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => void handleDraftHumanReply()}
                    disabled={draftBusy}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#FF9F0A]/40 bg-[#FF9F0A]/10 px-3 text-xs font-semibold text-[#FF9F0A] transition hover:bg-[#FF9F0A]/20"
                  >
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {draftBusy
                        ? "Reading Memory..."
                        : "AI Draft Human Reply"}
                    </span>
                  </button>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleSendReply(true)}
                      disabled={!draftText.trim()}
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2.5 text-[11px] font-medium text-[var(--text-primary)] disabled:opacity-50"
                    >
                      <Clock className="h-3 w-3" aria-hidden="true" />
                      Queue Approval
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSendReply(false)}
                      disabled={!draftText.trim()}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#FF9F0A] px-3 text-xs font-semibold text-white disabled:opacity-50"
                    >
                      <Send className="h-3.5 w-3.5" aria-hidden="true" />
                      Send
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Right: Per-Lead Memory + AI Score + Timeline */}
        <div className="space-y-3 lg:col-span-4">
          {activeContact && (
            <>
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
                <div className="flex items-center justify-between">
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                    <Brain className="h-4 w-4 text-[#FF9F0A]" aria-hidden="true" />
                    Per-Lead Memory (Auto-Updated)
                  </p>
                  <span className="rounded bg-[var(--bg-canvas)] px-2 py-0.5 text-[10px] font-semibold uppercase text-[var(--text-secondary)]">
                    {activeContact.memory.sentiment}
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[var(--text-primary)]">
                  {activeContact.memory.summary}
                </p>

                <div className="mt-3 space-y-2 border-t border-[var(--border-subtle)] pt-2.5 text-[11px]">
                  <div>
                    <span className="font-semibold text-[var(--text-secondary)]">
                      Preferences:{" "}
                    </span>
                    <span className="text-[var(--text-primary)]">
                      {activeContact.memory.preferences.join(", ") || "Learning..."}
                    </span>
                  </div>
                  <div>
                    <span className="font-semibold text-[var(--text-secondary)]">
                      Objections:{" "}
                    </span>
                    <span className="text-[var(--text-primary)]">
                      {activeContact.memory.objections.join(", ") || "None noted"}
                    </span>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
                <div className="flex items-center justify-between">
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                    <UserCheck className="h-4 w-4 text-[#30D158]" aria-hidden="true" />
                    AI Intent Score
                  </p>
                  <span className="text-base font-bold tabular-nums text-[#FF9F0A]">
                    {activeContact.aiScore}/100
                  </span>
                </div>
                <p className="mt-1.5 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                  {activeContact.aiScoreBreakdown.explanation}
                </p>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
