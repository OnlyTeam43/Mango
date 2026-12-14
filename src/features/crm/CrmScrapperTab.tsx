"use client";

import React, { useMemo, useState } from "react";
import {
  Check,
  Copy,
  Download,
  FileSpreadsheet,
  ListFilter,
  Plus,
  Trash2,
  UserPlus,
} from "lucide-react";
import { captureInboundLead } from "@/lib/crm/agents/tools";
import {
  extractPhoneNumbersFromText,
  mergeGroupScrape,
  normalizeDigits,
} from "@/lib/crm/scrapperUtils";
import type { CrmPlatformState, CrmScrapedGroup } from "@/types/crmPlatform";

interface CrmScrapperTabProps {
  state: CrmPlatformState;
  onChangeState: (next: CrmPlatformState) => void;
}

export function CrmScrapperTab({ state, onChangeState }: CrmScrapperTabProps) {
  const groups = useMemo(() => state.scrapedGroups ?? [], [state.scrapedGroups]);
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(
    groups[0]?.id ?? null
  );
  const [groupNameInput, setGroupNameInput] = useState("");
  const [rawTextInput, setRawTextInput] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const activeGroup: CrmScrapedGroup | null = useMemo(() => {
    return groups.find((g) => g.id === selectedGroupId) ?? groups[0] ?? null;
  }, [groups, selectedGroupId]);

  const handleExtractAndSave = (e: React.FormEvent) => {
    e.preventDefault();
    const gName = groupNameInput.trim();
    if (!gName || !rawTextInput.trim()) return;
    const extracted = extractPhoneNumbersFromText(rawTextInput);
    if (extracted.length === 0) {
      setNotice("No valid phone numbers found in pasted text.");
      return;
    }

    const merged = mergeGroupScrape(groups, {
      groupName: gName,
      source: "text_import",
      members: extracted,
    });

    onChangeState({
      ...state,
      scrapedGroups: merged.nextGroups,
    });
    setSelectedGroupId(merged.group.id);
    setRawTextInput("");
    setNotice(
      `Saved ${merged.addedCount} new number(s) to "${merged.group.groupName}" (${merged.group.members.length} total).`
    );
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setRawTextInput((prev) => (prev ? `${prev}\n${text}` : text));
    if (!groupNameInput.trim()) {
      setGroupNameInput(file.name.replace(/\.[^.]+$/, ""));
    }
    e.target.value = "";
  };

  const handleCopy = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      setNotice("Copy failed — browser clipboard permission required.");
    }
  };

  const handleExportCsv = (group: CrmScrapedGroup) => {
    const rows = [
      ["Group Name", "Phone Number", "Display Name", "Captured At"],
      ...group.members.map((m) => [
        group.groupName,
        m.phone,
        m.displayName ?? "",
        m.capturedAt,
      ]),
    ];
    const csv = rows
      .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${group.groupName.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-numbers.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePushGroupToContacts = (group: CrmScrapedGroup) => {
    let workingState = state;
    let createdCount = 0;
    for (const m of group.members) {
      const captured = captureInboundLead(workingState, {
        name: m.displayName?.trim() || `${group.groupName} (${m.phone})`,
        phone: m.phone,
        source: "whatsapp",
        campaignName: `WhatsApp Group: ${group.groupName}`,
        about: `Scraped from WhatsApp group "${group.groupName}"`,
      });
      if (!captured.deduplicated) createdCount += 1;
      workingState = captured.nextState;
    }
    onChangeState(workingState);
    setNotice(
      `Imported ${group.members.length} numbers from "${group.groupName}" into Contacts (${createdCount} new).`
    );
  };

  const handleRemoveMember = (groupId: string, phone: string) => {
    const targetDigits = normalizeDigits(phone);
    onChangeState({
      ...state,
      scrapedGroups: groups.map((g) =>
        g.id === groupId
          ? {
              ...g,
              members: g.members.filter(
                (m) => normalizeDigits(m.phone) !== targetDigits
              ),
            }
          : g
      ),
    });
  };

  const handleDeleteGroup = (groupId: string) => {
    const remaining = groups.filter((g) => g.id !== groupId);
    onChangeState({
      ...state,
      scrapedGroups: remaining,
    });
    setSelectedGroupId(remaining[0]?.id ?? null);
  };

  const totalNumbers = groups.reduce((sum, g) => sum + g.members.length, 0);

  return (
    <div className="space-y-4">
      {notice && (
        <div className="rounded-lg border border-[#FF9F0A]/30 bg-[#FF9F0A]/10 px-3 py-2 text-xs text-[var(--text-primary)]">
          {notice}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left Column: Extractor + Group List */}
        <div className="space-y-4 lg:col-span-5">
          <form
            onSubmit={handleExtractAndSave}
            className="space-y-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                <ListFilter className="h-3.5 w-3.5 text-[#FF9F0A]" />
                WhatsApp Group Number Scrapper
              </span>
              <span className="text-[11px] tabular-nums text-[var(--text-secondary)]">
                {groups.length} groups · {totalNumbers} numbers
              </span>
            </div>

            <input
              required
              value={groupNameInput}
              onChange={(e) => setGroupNameInput(e.target.value)}
              placeholder="WhatsApp Group Name *"
              className="h-8 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs"
            />

            <textarea
              rows={4}
              value={rawTextInput}
              onChange={(e) => setRawTextInput(e.target.value)}
              placeholder="Paste WhatsApp group member list, copied text, or mobile chat dump to extract phone numbers..."
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5 text-xs"
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
                <FileSpreadsheet className="h-3.5 w-3.5" />
                <span>Import .txt / .csv</span>
                <input
                  type="file"
                  accept=".txt,.csv,text/plain,text/csv"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>

              <button
                type="submit"
                className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#FF9F0A] px-3 text-xs font-semibold text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                Extract &amp; Save
              </button>
            </div>
            <p className="text-[11px] text-[var(--text-secondary)]">
              Open WhatsApp Group Info on the MangoLeads Android app and tap{" "}
              <strong>Scrape</strong> on the floating bubble to sync group numbers here automatically.
            </p>
          </form>

          <div className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            <div className="border-b border-[var(--border-subtle)] px-3.5 py-2.5 text-xs font-semibold text-[var(--text-primary)]">
              Scraped Groups ({groups.length})
            </div>
            {groups.length === 0 ? (
              <div className="p-6 text-center text-xs text-[var(--text-secondary)]">
                No WhatsApp groups scraped yet.
              </div>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)]">
                {groups.map((g) => {
                  const selected = activeGroup?.id === g.id;
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setSelectedGroupId(g.id)}
                      className={`flex w-full items-center justify-between px-3.5 py-2.5 text-left text-xs transition hover:bg-[var(--bg-canvas)]/60 ${
                        selected ? "bg-[#FF9F0A]/10" : ""
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-[var(--text-primary)]">
                          {g.groupName}
                        </p>
                        <p className="text-[11px] text-[var(--text-secondary)]">
                          {g.source === "whatsapp_group" ? "Android WhatsApp Capture" : "Text / File Import"}
                        </p>
                      </div>
                      <span className="ml-2 rounded-full bg-[#FF9F0A]/15 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-[#D97706] dark:text-[#FF9F0A]">
                        {g.members.length}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Group Numbers Table */}
        <div className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] lg:col-span-7">
          {!activeGroup ? (
            <div className="p-12 text-center text-xs text-[var(--text-secondary)]">
              Select a scraped WhatsApp group to view, copy, export, or add its numbers to Contacts.
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-4 py-3">
                <div>
                  <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                    {activeGroup.groupName}
                  </h3>
                  <p className="text-[11px] text-[var(--text-secondary)]">
                    {activeGroup.members.length} unique number(s)
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      void handleCopy(
                        activeGroup.members.map((m) => m.phone).join("\n"),
                        `all_${activeGroup.id}`
                      )
                    }
                    className="inline-flex h-7 items-center gap-1 rounded-md border border-[var(--border-subtle)] px-2 text-[11px]"
                  >
                    {copiedId === `all_${activeGroup.id}` ? (
                      <Check className="h-3 w-3 text-[#30D158]" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    Copy All
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExportCsv(activeGroup)}
                    className="inline-flex h-7 items-center gap-1 rounded-md border border-[var(--border-subtle)] px-2 text-[11px]"
                  >
                    <Download className="h-3 w-3" />
                    CSV
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePushGroupToContacts(activeGroup)}
                    className="inline-flex h-7 items-center gap-1 rounded-md bg-[#FF9F0A] px-2.5 text-[11px] font-semibold text-white"
                  >
                    <UserPlus className="h-3 w-3" />
                    Add to Contacts
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteGroup(activeGroup.id)}
                    title="Delete group"
                    className="inline-flex h-7 items-center rounded-md border border-[var(--border-subtle)] px-2 text-[11px] text-[#FF375F]"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>

              <div className="max-h-[460px] divide-y divide-[var(--border-subtle)] overflow-y-auto">
                {activeGroup.members.map((m, idx) => {
                  const rowKey = `${activeGroup.id}_${m.phone}`;
                  return (
                    <div
                      key={rowKey}
                      className="flex items-center justify-between gap-3 px-4 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-medium tabular-nums text-[var(--text-primary)]">
                          <span className="mr-2 text-[11px] text-[var(--text-secondary)]">
                            {idx + 1}.
                          </span>
                          {m.phone}
                        </p>
                        {m.displayName && (
                          <p className="truncate pl-5 text-[11px] text-[var(--text-secondary)]">
                            {m.displayName}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleCopy(m.phone, rowKey)}
                          className="rounded border border-[var(--border-subtle)] px-2 py-0.5 text-[11px]"
                        >
                          {copiedId === rowKey ? "Copied" : "Copy"}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveMember(activeGroup.id, m.phone)}
                          className="rounded px-1.5 py-0.5 text-[11px] text-[#FF375F]"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
