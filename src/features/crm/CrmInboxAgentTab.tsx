"use client";

import React, { useMemo, useState } from "react";
import {
  Bot,
  Brain,
  Clock,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import {
  generateGroundedHumanReply,
  refreshLeadMemoryFromMessage,
} from "@/lib/crm/agents/memoryGuardrail";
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
  const [showAgentResult, setShowAgentResult] = useState(false);
  const [showMemory, setShowMemory] = useState(false);
  const [draftText, setDraftText] = useState("");
  const [draftBadge, setDraftBadge] = useState<string | null>(null);
  const [draftBusy, setDraftBusy] = useState(false);
  const [simulateText, setSimulateText] = useState("");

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

  const getBrowserGeminiHeaders = (): Record<string, string> => {
    const key =
      typeof window !== "undefined"
        ? window.localStorage.getItem("mango_gemini_api_key")?.trim() || ""
        : "";
    return key
      ? { "Content-Type": "application/json", "x-gemini-api-key": key }
      : { "Content-Type": "application/json" };
  };

  const handleRunAgent = async (e: React.FormEvent) => {
    e.preventDefault();
    const prompt = agentPrompt.trim();
    if (!prompt || agentBusy) return;
    setAgentBusy(true);
    try {
      const res = await fetch("/api/crm/agent/chat", {
        method: "POST",
        headers: getBrowserGeminiHeaders(),
        body: JSON.stringify({ mode: "command", prompt, state }),
      });
      if (res.ok) {
        const data = (await res.json()) as { nextState: CrmPlatformState };
        onChangeState(data.nextState);
      } else {
        const localOut = await runMainAgentCommand({ prompt, state });
        onChangeState(localOut.nextState);
      }
      setAgentPrompt("");
      setShowAgentResult(true);
    } catch {
      const localOut = await runMainAgentCommand({ prompt, state });
      onChangeState(localOut.nextState);
      setAgentPrompt("");
      setShowAgentResult(true);
    } finally {
      setAgentBusy(false);
    }
  };

  const handleDraftHumanReply = async () => {
    if (!activeContact || draftBusy) return;
    setDraftBusy(true);
    setDraftBadge(null);
    try {
      const res = await fetch("/api/crm/agent/chat", {
        method: "POST",
        headers: getBrowserGeminiHeaders(),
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
        };
        setDraftText(data.reply);
        setDraftBadge(`Brand Memory · ${data.providerUsed}`);
      } else {
        const fallback = await generateGroundedHumanReply({
          brand: state.brandProfile,
          contact: activeContact,
          docs: state.knowledgeDocs,
          channel: activeContact.source,
        });
        setDraftText(fallback.reply);
        setDraftBadge(`Brand Memory · ${fallback.providerUsed}`);
      }
    } catch {
      const fallback = await generateGroundedHumanReply({
        brand: state.brandProfile,
        contact: activeContact,
        docs: state.knowledgeDocs,
        channel: activeContact.source,
      });
      setDraftText(fallback.reply);
      setDraftBadge(`Brand Memory · ${fallback.providerUsed}`);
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
            riskReason: "Manual approval",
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
      setDraftBadge("Queued for approval");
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
                  sender: draftBadge ? "ai_agent" : "human_teammate",
                  channel: c.source,
                  text,
                  createdAt: now,
                  approvedBy: draftBadge ? "Approved" : "Team",
                  groundedFromMemory: Boolean(draftBadge),
                },
              ],
            }
          : c
      ),
      auditLogs: [
        {
          id: generateId("aud"),
          actorType: (draftBadge ? "main_agent" : "user") as "main_agent" | "user",
          actorId: draftBadge ? "Main Agent" : "Team",
          toolName: "send_message",
          targetSummary: `Replied to ${activeContact.name} (${activeContact.source})`,
          approvalStatus: "approved" as const,
          piiRedacted: true,
          createdAt: now,
        },
        ...state.auditLogs,
      ].slice(0, 100),
    });

    setDraftText("");
    setDraftBadge(null);
  };

  const handleSimulateLeadReply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeContact || !simulateText.trim()) return;
    const now = new Date().toISOString();
    const text = simulateText.trim();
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
    setSimulateText("");
  };

  return (
    <div className="space-y-3">
      {/* Compact 1-Line AI Command Bar */}
      <form
        onSubmit={(e) => void handleRunAgent(e)}
        className="flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2"
      >
        <Bot className="h-4 w-4 shrink-0 text-[#FF9F0A]" aria-hidden="true" />
        <input
          type="text"
          value={agentPrompt}
          onChange={(e) => setAgentPrompt(e.target.value)}
          placeholder="Ask Main Agent... (e.g. Follow up silent 3d leads, Re-score leads, Lost deals)"
          className="h-8 min-w-0 flex-1 bg-transparent text-xs text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none"
        />
        <button
          type="submit"
          disabled={agentBusy}
          className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#FF9F0A] px-3 text-xs font-semibold text-white transition hover:brightness-105 disabled:opacity-60"
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{agentBusy ? "..." : "Run"}</span>
        </button>
      </form>

      {showAgentResult && latestAgentReply && (
        <div className="flex items-start justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 text-xs">
          <p className="whitespace-pre-line text-[var(--text-primary)]">
            {latestAgentReply.content.replace(/\*\*/g, "")}
          </p>
          <button
            type="button"
            onClick={() => setShowAgentResult(false)}
            aria-label="Close agent output"
            className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Clean 2-Column Inbox */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left: Minimal Conversation List */}
        <div className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] lg:col-span-4">
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-3.5 py-2.5">
            <span className="text-xs font-semibold text-[var(--text-primary)]">
              Messages ({filteredContacts.length})
            </span>
            <select
              value={channelFilter}
              onChange={(e) =>
                setChannelFilter(e.target.value as CrmChannelSource | "all")
              }
              aria-label="Filter by channel"
              className="h-7 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 text-[11px] text-[var(--text-primary)]"
            >
              <option value="all">All</option>
              <option value="instagram_dm">Instagram</option>
              <option value="whatsapp">WhatsApp</option>
              <option value="facebook_ad">Meta Ads</option>
              <option value="website_chat">Website</option>
            </select>
          </div>

          <div className="divide-y divide-[var(--border-subtle)]">
            {filteredContacts.length === 0 && (
              <div className="px-4 py-8 text-center text-xs text-[var(--text-secondary)]">
                No conversations yet. Add a lead in Contacts or open WhatsApp/IG with the Bot enabled.
              </div>
            )}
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
                    setDraftBadge(null);
                  }}
                  className={`w-full px-3.5 py-3 text-left transition hover:bg-[var(--bg-canvas)]/60 ${
                    isSelected ? "bg-[#FF9F0A]/8" : ""
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: meta.color }}
                      />
                      <span className="truncate text-xs font-semibold text-[var(--text-primary)]">
                        {c.name}
                      </span>
                    </div>
                    <span className="text-[11px] font-semibold tabular-nums text-[#FF9F0A]">
                      {c.aiScore}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate pl-4 text-[11px] text-[var(--text-secondary)]">
                    {lastMsg ? lastMsg.text : c.company || meta.label}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Clean Chat Window + Optional Memory Drawer */}
        <div className="flex flex-col overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] lg:col-span-8">
          {!activeContact ? (
            <div className="p-10 text-center text-xs text-[var(--text-secondary)]">
              Select a conversation
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-4 py-3">
                <div className="flex items-center gap-2">
                  <span
                    className="rounded px-1.5 py-0.5 text-[10px] font-semibold text-white"
                    style={{ backgroundColor: CHANNEL_META[activeContact.source].color }}
                  >
                    {CHANNEL_META[activeContact.source].short}
                  </span>
                  <span className="text-sm font-semibold text-[var(--text-primary)]">
                    {activeContact.name}
                  </span>
                  {activeContact.company && (
                    <span className="text-xs text-[var(--text-secondary)]">
                      · {activeContact.company}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowMemory((v) => !v)}
                    className={`inline-flex h-7 items-center gap-1 rounded-md border px-2 text-[11px] font-medium ${
                      showMemory
                        ? "border-[#FF9F0A] bg-[#FF9F0A]/10 text-[#FF9F0A]"
                        : "border-[var(--border-subtle)] text-[var(--text-secondary)]"
                    }`}
                  >
                    <Brain className="h-3 w-3" />
                    Memory
                  </button>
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
                    className={`h-7 rounded-md px-2 text-[11px] font-medium ${
                      activeContact.autoReplyEnabled
                        ? "bg-[#30D158]/15 text-[#248A3D] dark:text-[#30D158]"
                        : "bg-[var(--bg-canvas)] text-[var(--text-secondary)]"
                    }`}
                  >
                    {activeContact.autoReplyEnabled ? "Auto" : "Manual"}
                  </button>
                </div>
              </div>

              {showMemory && (
                <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 px-4 py-2.5 text-[11px]">
                  <p className="text-[var(--text-primary)]">
                    <strong>Memory:</strong> {activeContact.memory.summary}
                  </p>
                  <p className="mt-1 text-[var(--text-secondary)]">
                    Score {activeContact.aiScore}/100 ·{" "}
                    {activeContact.memory.preferences.join(", ") || "No prefs"}
                  </p>
                </div>
              )}

              {/* Thread */}
              <div className="max-h-[360px] flex-1 space-y-2.5 overflow-y-auto p-4">
                {activeContact.messages.map((m) => {
                  const isLead = m.sender === "lead";
                  return (
                    <div
                      key={m.id}
                      className={`flex ${isLead ? "justify-start" : "justify-end"}`}
                    >
                      <div
                        className={`max-w-[82%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed ${
                          isLead
                            ? "border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                            : "bg-[#1D1D1F] text-[#F5F5F7] dark:bg-[#FF9F0A] dark:text-black"
                        }`}
                      >
                        <p className="whitespace-pre-line">{m.text}</p>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Quick Lead Message Simulator */}
              <form
                onSubmit={handleSimulateLeadReply}
                className="flex gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)]/40 px-4 py-2"
              >
                <input
                  type="text"
                  value={simulateText}
                  onChange={(e) => setSimulateText(e.target.value)}
                  placeholder={`Simulate message from ${activeContact.name.split(" ")[0]}...`}
                  className="h-7 flex-1 bg-transparent text-[11px] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none"
                />
                <button
                  type="submit"
                  className="text-[11px] font-semibold text-[#FF9F0A]"
                >
                  + Receive
                </button>
              </form>

              {/* Composer */}
              <div className="space-y-2 border-t border-[var(--border-subtle)] p-3">
                {draftBadge && (
                  <p className="text-[11px] font-medium text-[#FF9F0A]">{draftBadge}</p>
                )}
                <textarea
                  rows={2}
                  value={draftText}
                  onChange={(e) => setDraftText(e.target.value)}
                  placeholder="Write a reply..."
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5 text-xs text-[var(--text-primary)] focus:border-[#FF9F0A] focus:outline-none"
                />
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => void handleDraftHumanReply()}
                    disabled={draftBusy}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#FF9F0A]/40 bg-[#FF9F0A]/10 px-3 text-xs font-semibold text-[#FF9F0A]"
                  >
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{draftBusy ? "Drafting..." : "AI Draft"}</span>
                  </button>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleSendReply(true)}
                      disabled={!draftText.trim()}
                      title="Queue for approval"
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2.5 text-[11px] text-[var(--text-secondary)] disabled:opacity-40"
                    >
                      <Clock className="h-3 w-3" />
                      Queue
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSendReply(false)}
                      disabled={!draftText.trim()}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#FF9F0A] px-3.5 text-xs font-semibold text-white disabled:opacity-40"
                    >
                      <Send className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Send</span>
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
