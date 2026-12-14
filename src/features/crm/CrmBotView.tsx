"use client";

import React, { useState } from "react";
import {
  Bot,
  Check,
  Copy,
  KeyRound,
  Monitor,
  Smartphone,
  Sparkles,
} from "lucide-react";

interface CrmBotViewProps {
  botBubbleEnabled: boolean;
  onToggleBotBubble: (next: boolean) => void;
  onSyncedNewLead?: () => void;
}

export function CrmBotView({
  botBubbleEnabled,
  onToggleBotBubble,
  onSyncedNewLead,
}: CrmBotViewProps) {
  const [pairingToken, setPairingToken] = useState<string | null>(null);
  const [tokenBusy, setTokenBusy] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Interactive Screen-Bot Copilot Tester
  const [sampleName, setSampleName] = useState("Priya Kapoor");
  const [samplePhone, setSamplePhone] = useState("+91 98201 55890");
  const [sampleChannel, setSampleChannel] = useState<"whatsapp" | "instagram_dm">(
    "whatsapp"
  );
  const [sampleChat, setSampleChat] = useState(
    "Hey! How much is Scale Pro and do you integrate with Instagram DMs?"
  );
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    score: number;
    sentiment: string;
    draftedReply: string;
    persistedToCloud: boolean;
  } | null>(null);

  const origin =
    typeof window !== "undefined"
      ? window.location.origin
      : "https://mangoleads.vercel.app";

  const copyValue = async (id: string, val: string) => {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleGeneratePairingToken = async () => {
    setTokenBusy(true);
    try {
      const res = await fetch("/api/mcp/keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          label: `MangoLeads Bot (${new Date().toISOString().slice(0, 10)})`,
          scopes: ["read", "write"],
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { rawToken?: string };
        if (data.rawToken) {
          setPairingToken(data.rawToken);
        }
      }
    } finally {
      setTokenBusy(false);
    }
  };

  const handleTestAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sampleName.trim() || !sampleChat.trim()) return;
    setTesting(true);
    try {
      const res = await fetch("/api/crm/copilot/analyze", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(pairingToken ? { Authorization: `Bearer ${pairingToken}` } : {}),
        },
        body: JSON.stringify({
          contactName: sampleName.trim(),
          phone: samplePhone.trim(),
          channel: sampleChannel,
          visibleMessages: [{ sender: "lead", text: sampleChat.trim() }],
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          persistedToCloud: boolean;
          contact: { aiScore: number; sentiment: string };
          draftedReply: string;
        };
        setTestResult({
          score: data.contact.aiScore,
          sentiment: data.contact.sentiment,
          draftedReply: data.draftedReply,
          persistedToCloud: data.persistedToCloud,
        });
        onSyncedNewLead?.();
      }
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Master Bot Control Card */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
        <div className="flex items-center gap-3">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#FF9F0A] to-[#FF6B4A] text-white">
            <Bot className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              MangoLeads Bot Copilot
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Reads open WhatsApp / Instagram chats, syncs contacts to Website CRM, and drafts Brand-Memory replies for your review.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onToggleBotBubble(!botBubbleEnabled)}
          className={`inline-flex h-9 items-center gap-2 rounded-full px-4 text-xs font-semibold transition ${
            botBubbleEnabled
              ? "bg-[#30D158] text-white"
              : "border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
          }`}
        >
          <span className="h-2 w-2 rounded-full bg-current" />
          <span>{botBubbleEnabled ? "Floating Bot: ON" : "Floating Bot: OFF"}</span>
        </button>
      </div>

      {/* Pairing Key + Platforms */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 lg:col-span-6">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
              <KeyRound className="h-4 w-4 text-[#FF9F0A]" aria-hidden="true" />
              1. Pair Android App or Chrome Extension
            </span>
            <button
              type="button"
              onClick={() => void handleGeneratePairingToken()}
              disabled={tokenBusy}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#FF9F0A] px-3 text-xs font-semibold text-white disabled:opacity-50"
            >
              {tokenBusy ? "Generating..." : "Create Bot Key"}
            </button>
          </div>

          <div className="rounded-lg bg-[var(--bg-canvas)] p-3 text-xs">
            <p className="text-[11px] text-[var(--text-secondary)]">API Endpoint</p>
            <div className="mt-1 flex items-center justify-between gap-2">
              <code className="truncate font-mono text-[11px] text-[var(--text-primary)]">
                {origin}/api/crm/copilot/analyze
              </code>
              <button
                type="button"
                onClick={() =>
                  void copyValue("endpoint", `${origin}/api/crm/copilot/analyze`)
                }
                className="inline-flex items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-[10px]"
              >
                {copiedId === "endpoint" ? (
                  <Check className="h-3 w-3 text-[#30D158]" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
                Copy
              </button>
            </div>
          </div>

          {pairingToken && (
            <div className="rounded-lg border border-[#30D158]/40 bg-[#30D158]/10 p-3 text-xs">
              <p className="text-[11px] font-semibold text-[#248A3D] dark:text-[#30D158]">
                Copy this Pairing Token once into Android App / Chrome Extension:
              </p>
              <div className="mt-1.5 flex items-center justify-between gap-2">
                <code className="truncate font-mono text-[11px] text-[var(--text-primary)]">
                  {pairingToken}
                </code>
                <button
                  type="button"
                  onClick={() => void copyValue("token", pairingToken)}
                  className="inline-flex items-center gap-1 rounded bg-[#1D1D1F] px-2.5 py-1 text-[10px] font-semibold text-white"
                >
                  {copiedId === "token" ? "Copied" : "Copy Key"}
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-2.5 pt-1 sm:grid-cols-2">
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
                  <Smartphone className="h-3.5 w-3.5 text-[#FF9F0A]" />
                  Android Floating Bot
                </p>
                <a
                  href="/downloads/mangoleads-bot.apk"
                  download="mangoleads-bot.apk"
                  className="rounded bg-[#FF9F0A] px-2 py-0.5 text-[10px] font-semibold text-white"
                >
                  Download APK
                </a>
              </div>
              <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
                Folder: <code>android-app/</code> · Accessibility + Overlay Bubble + Unread Badge.
              </p>
            </div>
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs">
              <p className="flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
                <Monitor className="h-3.5 w-3.5 text-[#FF9F0A]" />
                Chrome Extension Bot
              </p>
              <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
                Folder: <code>chrome-extension/</code> · WhatsApp Web &amp; Instagram Web Bubble.
              </p>
            </div>
          </div>
        </div>

        {/* Live Copilot Simulator */}
        <form
          onSubmit={(e) => void handleTestAnalyze(e)}
          className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 lg:col-span-6"
        >
          <p className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
            <Sparkles className="h-4 w-4 text-[#FF9F0A]" aria-hidden="true" />
            2. Test Bot Screen Analysis &amp; Draft
          </p>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <input
              required
              value={sampleName}
              onChange={(e) => setSampleName(e.target.value)}
              placeholder="Name"
              className="h-8 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs"
            />
            <input
              value={samplePhone}
              onChange={(e) => setSamplePhone(e.target.value)}
              placeholder="Phone / @"
              className="h-8 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs"
            />
            <select
              value={sampleChannel}
              onChange={(e) =>
                setSampleChannel(e.target.value as "whatsapp" | "instagram_dm")
              }
              className="h-8 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 text-xs"
            >
              <option value="whatsapp">WhatsApp</option>
              <option value="instagram_dm">Instagram DM</option>
            </select>
          </div>

          <textarea
            rows={2}
            value={sampleChat}
            onChange={(e) => setSampleChat(e.target.value)}
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5 text-xs"
          />

          <button
            type="submit"
            disabled={testing}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#1D1D1F] px-3.5 text-xs font-semibold text-white dark:bg-[#F5F5F7] dark:text-[#0B0B0F]"
          >
            <Bot className="h-3.5 w-3.5" />
            <span>{testing ? "Analyzing..." : "Sync Lead & Draft Reply"}</span>
          </button>

          {testResult && (
            <div className="space-y-1.5 rounded-lg bg-[var(--bg-canvas)] p-3 text-xs">
              <div className="flex items-center justify-between text-[11px] font-semibold">
                <span className="text-[#FF9F0A]">
                  Score {testResult.score}/100 · {testResult.sentiment}
                </span>
                <span className="text-[#30D158]">
                  {testResult.persistedToCloud ? "Saved to Website DB" : "Analyzed"}
                </span>
              </div>
              <p className="text-[var(--text-primary)]">{testResult.draftedReply}</p>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
