"use client";

import React, { useState } from "react";
import { Plus, RotateCcw, Save, Search } from "lucide-react";
import { chunkText, retrieveKnowledge } from "@/lib/crm/agents/memoryGuardrail";
import { generateId } from "@/lib/utils";
import type { CrmBrandProfile, CrmPlatformState } from "@/types/crmPlatform";

interface CrmBrandMemoryTabProps {
  state: CrmPlatformState;
  onChangeState: (next: CrmPlatformState) => void;
}

export function CrmBrandMemoryTab({
  state,
  onChangeState,
}: CrmBrandMemoryTabProps) {
  const b = state.brandProfile;
  const [companyName, setCompanyName] = useState(b.companyName);
  const [pricingRules, setPricingRules] = useState(b.pricingRules);
  const [refundPolicy, setRefundPolicy] = useState(b.policies.refund);
  const [slaPolicy, setSlaPolicy] = useState(b.policies.sla);
  const [tone, setTone] = useState(b.voice.tone);
  const [bannedWords, setBannedWords] = useState(b.voice.bannedWords.join(", "));
  const [signature, setSignature] = useState(b.voice.signature);
  const [geminiApiKey, setGeminiApiKey] = useState(() =>
    typeof window !== "undefined"
      ? window.localStorage.getItem("mango_gemini_api_key") ?? ""
      : ""
  );
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const [docTitle, setDocTitle] = useState("");
  const [docContent, setDocContent] = useState("");
  const [ragQuery, setRagQuery] = useState("pricing");

  const ragResults = retrieveKnowledge(ragQuery, state.knowledgeDocs, 2);

  const handleSaveVersion = (e: React.FormEvent) => {
    e.preventDefault();
    const now = new Date().toISOString();
    const nextVersion: CrmBrandProfile = {
      ...b,
      id: `brand_v${b.version + 1}`,
      version: b.version + 1,
      companyName: companyName.trim() || b.companyName,
      industry: b.industry,
      pricingRules: pricingRules.trim(),
      policies: {
        ...b.policies,
        refund: refundPolicy.trim(),
        sla: slaPolicy.trim(),
      },
      voice: {
        ...b.voice,
        tone,
        bannedWords: bannedWords
          .split(",")
          .map((w) => w.trim())
          .filter(Boolean),
        signature,
      },
      updatedAt: now,
      updatedBy: "Admin",
    };

    if (typeof window !== "undefined") {
      if (geminiApiKey.trim()) {
        window.localStorage.setItem("mango_gemini_api_key", geminiApiKey.trim());
      } else {
        window.localStorage.removeItem("mango_gemini_api_key");
      }
    }

    onChangeState({
      ...state,
      brandHistory: [b, ...state.brandHistory].slice(0, 10),
      brandProfile: nextVersion,
    });
    setSavedNotice(`Saved v${nextVersion.version}`);
  };

  const handleRollback = (oldVersion: CrmBrandProfile) => {
    onChangeState({
      ...state,
      brandHistory: [b, ...state.brandHistory].slice(0, 10),
      brandProfile: {
        ...oldVersion,
        version: b.version + 1,
        updatedAt: new Date().toISOString(),
        updatedBy: `Rollback v${oldVersion.version}`,
      },
    });
    setCompanyName(oldVersion.companyName);
    setPricingRules(oldVersion.pricingRules);
  };

  const handleAddKnowledgeDoc = (e: React.FormEvent) => {
    e.preventDefault();
    if (!docTitle.trim() || !docContent.trim()) return;
    onChangeState({
      ...state,
      knowledgeDocs: [
        {
          id: generateId("kdoc"),
          title: docTitle.trim(),
          sourceType: "upload",
          sourceRef: "manual",
          content: docContent.trim(),
          chunkCount: chunkText(docContent).length,
          updatedAt: new Date().toISOString(),
        },
        ...state.knowledgeDocs,
      ],
    });
    setDocTitle("");
    setDocContent("");
  };

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      <form
        onSubmit={handleSaveVersion}
        className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 lg:col-span-7"
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-[var(--text-primary)]">
            Brand Voice &amp; Rules · v{b.version}
          </span>
          <div className="flex items-center gap-2">
            {savedNotice && (
              <span className="text-[11px] font-medium text-[#30D158]">
                {savedNotice}
              </span>
            )}
            <button
              type="submit"
              className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#FF9F0A] px-3 text-xs font-semibold text-white"
            >
              <Save className="h-3.5 w-3.5" aria-hidden="true" />
              Save
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div>
            <label className="text-[11px] text-[var(--text-secondary)]">Company</label>
            <input
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              className="mt-1 h-8 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs"
            />
          </div>
          <div>
            <label className="text-[11px] text-[var(--text-secondary)]">Tone</label>
            <select
              value={tone}
              onChange={(e) => setTone(e.target.value as CrmBrandProfile["voice"]["tone"])}
              className="mt-1 h-8 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs"
            >
              <option value="friendly-human">Friendly</option>
              <option value="consultative">Consultative</option>
              <option value="formal">Formal</option>
              <option value="energetic">Energetic</option>
            </select>
          </div>
        </div>

        <div>
          <label className="text-[11px] text-[var(--text-secondary)]">Pricing</label>
          <textarea
            rows={2}
            value={pricingRules}
            onChange={(e) => setPricingRules(e.target.value)}
            className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2 text-xs"
          />
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div>
            <label className="text-[11px] text-[var(--text-secondary)]">Refund</label>
            <input
              value={refundPolicy}
              onChange={(e) => setRefundPolicy(e.target.value)}
              className="mt-1 h-8 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs"
            />
          </div>
          <div>
            <label className="text-[11px] text-[var(--text-secondary)]">SLA</label>
            <input
              value={slaPolicy}
              onChange={(e) => setSlaPolicy(e.target.value)}
              className="mt-1 h-8 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div>
            <label className="text-[11px] text-[var(--text-secondary)]">Banned Words</label>
            <input
              value={bannedWords}
              onChange={(e) => setBannedWords(e.target.value)}
              className="mt-1 h-8 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs"
            />
          </div>
          <div>
            <label className="text-[11px] text-[var(--text-secondary)]">Signature</label>
            <input
              value={signature}
              onChange={(e) => setSignature(e.target.value)}
              className="mt-1 h-8 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs"
            />
          </div>
        </div>

        <div>
          <label className="text-[11px] text-[var(--text-secondary)]">
            Gemini API Key (gemini-3.5-flash-lite override)
          </label>
          <input
            type="password"
            value={geminiApiKey}
            onChange={(e) => setGeminiApiKey(e.target.value)}
            placeholder="Uses server GEMINI_API_KEY if blank (AQ... or AIza...)"
            className="mt-1 h-8 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs"
          />
        </div>

        {state.brandHistory.length > 0 && (
          <div className="flex flex-wrap gap-2 border-t border-[var(--border-subtle)] pt-2">
            {state.brandHistory.slice(0, 3).map((ver) => (
              <button
                key={ver.id}
                type="button"
                onClick={() => handleRollback(ver)}
                className="inline-flex items-center gap-1 rounded bg-[var(--bg-canvas)] px-2 py-1 text-[11px] text-[var(--text-secondary)] hover:text-[#FF9F0A]"
              >
                <RotateCcw className="h-3 w-3" />
                Restore v{ver.version}
              </button>
            ))}
          </div>
        )}
      </form>

      <div className="space-y-3 lg:col-span-5">
        <form
          onSubmit={handleAddKnowledgeDoc}
          className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
        >
          <span className="text-xs font-semibold text-[var(--text-primary)]">
            Knowledge Docs ({state.knowledgeDocs.length})
          </span>
          <input
            required
            value={docTitle}
            onChange={(e) => setDocTitle(e.target.value)}
            placeholder="Title *"
            className="h-8 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs"
          />
          <textarea
            required
            rows={2}
            value={docContent}
            onChange={(e) => setDocContent(e.target.value)}
            placeholder="Paste FAQ, doc, or URL content..."
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2 text-xs"
          />
          <button
            type="submit"
            className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#1D1D1F] px-3 text-xs font-semibold text-white dark:bg-[#F5F5F7] dark:text-[#0B0B0F]"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Doc
          </button>

          <div className="space-y-1 pt-1">
            {state.knowledgeDocs.map((d) => (
              <div
                key={d.id}
                className="flex items-center justify-between rounded bg-[var(--bg-canvas)] px-2.5 py-1.5 text-[11px]"
              >
                <span className="truncate">{d.title}</span>
                <span className="text-[var(--text-secondary)]">{d.chunkCount} chunks</span>
              </div>
            ))}
          </div>
        </form>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-secondary)]" />
            <input
              value={ragQuery}
              onChange={(e) => setRagQuery(e.target.value)}
              placeholder="Test RAG search..."
              className="h-8 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] pr-3 pl-8 text-xs"
            />
          </div>
          <div className="mt-2 space-y-1.5">
            {ragResults.map((hit) => (
              <div key={hit.id} className="rounded bg-[var(--bg-canvas)] p-2 text-[11px]">
                <span className="font-semibold text-[#FF9F0A]">{hit.docTitle}</span>
                <p className="mt-0.5 line-clamp-2 text-[var(--text-secondary)]">
                  {hit.content}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
