"use client";

import React, { useState } from "react";
import { BookOpen, History, Plus, RotateCcw, Save, Search } from "lucide-react";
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
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  // Knowledge doc uploader & RAG search test
  const [docTitle, setDocTitle] = useState("");
  const [docSource, setDocSource] = useState("");
  const [docContent, setDocContent] = useState("");
  const [ragQuery, setRagQuery] = useState("pricing discount Instagram webhook");

  const ragResults = retrieveKnowledge(ragQuery, state.knowledgeDocs, 3);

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

    onChangeState({
      ...state,
      brandHistory: [b, ...state.brandHistory].slice(0, 15),
      brandProfile: nextVersion,
    });
    setSavedNotice(`Saved Brand Memory v${nextVersion.version}. All AI agents read this immediately.`);
  };

  const handleRollback = (oldVersion: CrmBrandProfile) => {
    onChangeState({
      ...state,
      brandHistory: [b, ...state.brandHistory].slice(0, 15),
      brandProfile: {
        ...oldVersion,
        version: b.version + 1,
        updatedAt: new Date().toISOString(),
        updatedBy: `Rollback from v${oldVersion.version}`,
      },
    });
    setCompanyName(oldVersion.companyName);
    setPricingRules(oldVersion.pricingRules);
    setSavedNotice(`Rolled back to snapshot from v${oldVersion.version}.`);
  };

  const handleAddKnowledgeDoc = (e: React.FormEvent) => {
    e.preventDefault();
    if (!docTitle.trim() || !docContent.trim()) return;
    const chunks = chunkText(docContent);
    onChangeState({
      ...state,
      knowledgeDocs: [
        {
          id: generateId("kdoc"),
          title: docTitle.trim(),
          sourceType: docSource.startsWith("http") ? "url" : "upload",
          sourceRef: docSource.trim() || "manual-entry",
          content: docContent.trim(),
          chunkCount: chunks.length,
          updatedAt: new Date().toISOString(),
        },
        ...state.knowledgeDocs,
      ],
    });
    setDocTitle("");
    setDocSource("");
    setDocContent("");
  };

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* Left: Brand Profile & Voice Versioning */}
      <form
        onSubmit={handleSaveVersion}
        className="space-y-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 lg:col-span-7"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Brand &amp; Voice Memory (v{b.version})
            </h2>
            <p className="text-[11px] text-[var(--text-secondary)]">
              Every email, WhatsApp &amp; IG reply reads these rules first and refuses ungrounded claims.
            </p>
          </div>
          <button
            type="submit"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#FF9F0A] px-3 text-xs font-semibold text-white"
          >
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            Save v{b.version + 1}
          </button>
        </div>

        {savedNotice && (
          <p className="rounded-lg bg-[#30D158]/10 px-3 py-2 text-xs text-[#248A3D] dark:text-[#30D158]">
            {savedNotice}
          </p>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="text-[11px] font-medium text-[var(--text-secondary)]">
              Company Name
            </label>
            <input
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              className="mt-1 h-9 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs"
            />
          </div>
          <div>
            <label className="text-[11px] font-medium text-[var(--text-secondary)]">
              Voice Tone
            </label>
            <select
              value={tone}
              onChange={(e) => setTone(e.target.value as CrmBrandProfile["voice"]["tone"])}
              className="mt-1 h-9 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs"
            >
              <option value="friendly-human">Friendly &amp; Human</option>
              <option value="consultative">Consultative Expert</option>
              <option value="formal">Formal Executive</option>
              <option value="energetic">Energetic Creator/D2C</option>
            </select>
          </div>
        </div>

        <div>
          <label className="text-[11px] font-medium text-[var(--text-secondary)]">
            Pricing &amp; Discount Rules
          </label>
          <textarea
            rows={2}
            value={pricingRules}
            onChange={(e) => setPricingRules(e.target.value)}
            className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5 text-xs"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="text-[11px] font-medium text-[var(--text-secondary)]">
              Refund Policy
            </label>
            <input
              value={refundPolicy}
              onChange={(e) => setRefundPolicy(e.target.value)}
              className="mt-1 h-9 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs"
            />
          </div>
          <div>
            <label className="text-[11px] font-medium text-[var(--text-secondary)]">
              SLA Policy
            </label>
            <input
              value={slaPolicy}
              onChange={(e) => setSlaPolicy(e.target.value)}
              className="mt-1 h-9 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="text-[11px] font-medium text-[var(--text-secondary)]">
              Banned Words (comma-separated)
            </label>
            <input
              value={bannedWords}
              onChange={(e) => setBannedWords(e.target.value)}
              className="mt-1 h-9 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs"
            />
          </div>
          <div>
            <label className="text-[11px] font-medium text-[var(--text-secondary)]">
              Email Signature
            </label>
            <input
              value={signature}
              onChange={(e) => setSignature(e.target.value)}
              className="mt-1 h-9 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs"
            />
          </div>
        </div>

        {state.brandHistory.length > 0 && (
          <div className="border-t border-[var(--border-subtle)] pt-3">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-secondary)]">
              <History className="h-3.5 w-3.5" aria-hidden="true" />
              Version History
            </p>
            <div className="mt-2 space-y-1.5">
              {state.brandHistory.slice(0, 3).map((ver) => (
                <div
                  key={ver.id}
                  className="flex items-center justify-between rounded-lg bg-[var(--bg-canvas)] px-3 py-1.5 text-[11px]"
                >
                  <span>
                    v{ver.version} · {ver.companyName} ({ver.voice.tone})
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRollback(ver)}
                    className="inline-flex items-center gap-1 font-semibold text-[#FF9F0A]"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Restore
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </form>

      {/* Right: RAG Knowledge Base + Vector Search Tester */}
      <div className="space-y-4 lg:col-span-5">
        <form
          onSubmit={handleAddKnowledgeDoc}
          className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
        >
          <p className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
            <BookOpen className="h-4 w-4 text-[#FF9F0A]" aria-hidden="true" />
            Knowledge Base (Auto-Chunked for RAG)
          </p>
          <input
            required
            value={docTitle}
            onChange={(e) => setDocTitle(e.target.value)}
            placeholder="Doc / FAQ / PDF Title *"
            className="h-8 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs"
          />
          <input
            value={docSource}
            onChange={(e) => setDocSource(e.target.value)}
            placeholder="URL or filename (optional)"
            className="h-8 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs"
          />
          <textarea
            required
            rows={3}
            value={docContent}
            onChange={(e) => setDocContent(e.target.value)}
            placeholder="Paste product specs, playbooks, PDF text, or URL notes..."
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5 text-xs"
          />
          <button
            type="submit"
            className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#1D1D1F] px-3 text-xs font-semibold text-white dark:bg-[#F5F5F7] dark:text-[#0B0B0F]"
          >
            <Plus className="h-3.5 w-3.5" />
            Chunk &amp; Index Doc
          </button>

          <div className="space-y-1.5 border-t border-[var(--border-subtle)] pt-2">
            {state.knowledgeDocs.map((d) => (
              <div
                key={d.id}
                className="flex items-center justify-between rounded-lg bg-[var(--bg-canvas)] px-2.5 py-1.5 text-[11px]"
              >
                <span className="truncate font-medium text-[var(--text-primary)]">
                  {d.title}
                </span>
                <span className="shrink-0 text-[var(--text-secondary)]">
                  {d.chunkCount} chunk(s)
                </span>
              </div>
            ))}
          </div>
        </form>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
          <p className="text-xs font-semibold text-[var(--text-primary)]">
            Test RAG Retrieval
          </p>
          <div className="relative mt-2">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-secondary)]" />
            <input
              value={ragQuery}
              onChange={(e) => setRagQuery(e.target.value)}
              className="h-8 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] pr-3 pl-8 text-xs"
            />
          </div>
          <div className="mt-2.5 space-y-2">
            {ragResults.map((hit) => (
              <div
                key={hit.id}
                className="rounded-lg bg-[var(--bg-canvas)] p-2.5 text-[11px]"
              >
                <div className="flex justify-between font-semibold text-[#FF9F0A]">
                  <span>{hit.docTitle}</span>
                  <span>score {hit.score}</span>
                </div>
                <p className="mt-1 text-[var(--text-secondary)]">{hit.content}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
