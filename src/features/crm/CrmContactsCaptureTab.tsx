"use client";

import React, { useMemo, useState } from "react";
import {
  Download,
  GitMerge,
  MessageCircle,
  Plus,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import {
  captureInboundLead,
  findDuplicatePairs,
  mergeTwoContacts,
} from "@/lib/crm/agents/tools";
import { CHANNEL_META } from "@/lib/crm/seedData";
import { generateId } from "@/lib/utils";
import type { CrmChannelSource, CrmPlatformState } from "@/types/crmPlatform";

interface CrmContactsCaptureTabProps {
  state: CrmPlatformState;
  onChangeState: (next: CrmPlatformState) => void;
  onOpenInboxFor: (contactId: string) => void;
}

export function CrmContactsCaptureTab({
  state,
  onChangeState,
  onOpenInboxFor,
}: CrmContactsCaptureTabProps) {
  const [query, setQuery] = useState("");
  const [captureOpen, setCaptureOpen] = useState(false);
  const [capName, setCapName] = useState("");
  const [capPhone, setCapPhone] = useState("");
  const [capIg, setCapIg] = useState("");
  const [capAbout, setCapAbout] = useState("");
  const [capPrice, setCapPrice] = useState("");
  const [capSource, setCapSource] = useState<CrmChannelSource>("instagram_dm");

  const duplicates = useMemo(
    () => findDuplicatePairs(state.contacts),
    [state.contacts]
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return state.contacts;
    return state.contacts.filter((c) =>
      `${c.name} ${c.email} ${c.phone} ${c.instagramHandle ?? ""} ${c.about ?? ""} ${c.company} ${c.source}`
        .toLowerCase()
        .includes(q)
    );
  }, [state.contacts, query]);

  const handleSimulateCapture = (e: React.FormEvent) => {
    e.preventDefault();
    if (!capName.trim()) return;
    const approxDealPrice = Number(capPrice.replace(/[^\d]/g, "")) || undefined;
    const out = captureInboundLead(state, {
      name: capName,
      phone: capPhone,
      instagramHandle: capIg,
      about: capAbout,
      approxDealPrice,
      source: capSource,
      campaignName: CHANNEL_META[capSource].label,
      message: capAbout || undefined,
    });
    onChangeState(out.nextState);
    setCapName("");
    setCapPhone("");
    setCapIg("");
    setCapAbout("");
    setCapPrice("");
    setCaptureOpen(false);
  };

  const handleExportCsv = () => {
    const headers = ["Name", "Phone", "Social", "About", "Approx Price", "Tag", "Score"];
    const rows = state.contacts.map((c) => [
      c.name,
      c.phone,
      c.instagramHandle || c.email,
      c.about || c.memory.summary,
      String(c.approxDealPrice ?? ""),
      c.source,
      String(c.aiScore),
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "crm-contacts.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const lines = text.split(/\r?\n/).filter(Boolean).slice(1);
    let working = state;
    for (const line of lines) {
      const [name, phone, social, about, price, source] = line
        .split(",")
        .map((x) => x.replace(/^"|"$/g, "").trim());
      if (!name) continue;
      working = captureInboundLead(working, {
        name,
        phone,
        instagramHandle: social?.startsWith("@") ? social : undefined,
        email: social?.includes("@") && !social.startsWith("@") ? social : undefined,
        about,
        approxDealPrice: Number(price) || undefined,
        source: (source as CrmChannelSource) || "website_form",
      }).nextState;
    }
    onChangeState(working);
  };

  const handleErase = (contactId: string, name: string) => {
    onChangeState({
      ...state,
      contacts: state.contacts.filter((c) => c.id !== contactId),
      deals: state.deals.filter((d) => d.contactId !== contactId),
      auditLogs: [
        {
          id: generateId("aud"),
          actorType: "user" as const,
          actorId: "Admin",
          toolName: "dpdp_gdpr_erase",
          targetSummary: `Erased ${name.slice(0, 2)}***`,
          approvalStatus: "approved" as const,
          piiRedacted: true,
          createdAt: new Date().toISOString(),
        },
        ...state.auditLogs,
      ].slice(0, 100),
    });
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-secondary)]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search contacts..."
            className="h-9 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] pr-3 pl-8 text-xs focus:border-[#FF9F0A] focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-2">
          <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-medium">
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>CSV</span>
            <input type="file" accept=".csv" onChange={(e) => void handleImportCsv(e)} className="sr-only" />
          </label>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-medium"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Export</span>
          </button>
          <button
            type="button"
            onClick={() => setCaptureOpen((v) => !v)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#FF9F0A] px-3.5 text-xs font-semibold text-white"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add Contact</span>
          </button>
        </div>
      </div>

      {duplicates.length > 0 && (
        <div className="flex items-center justify-between rounded-lg border border-[#FF9F0A]/35 bg-[#FF9F0A]/10 px-3.5 py-2 text-xs">
          <span>Duplicate: {duplicates[0].reason}</span>
          <button
            type="button"
            onClick={() =>
              onChangeState({
                ...state,
                contacts: mergeTwoContacts(
                  state.contacts,
                  duplicates[0].primaryId,
                  duplicates[0].duplicateId
                ),
              })
            }
            className="inline-flex items-center gap-1 rounded bg-[#FF9F0A] px-2 py-0.5 font-semibold text-white"
          >
            <GitMerge className="h-3 w-3" />
            Merge
          </button>
        </div>
      )}

      {captureOpen && (
        <form
          onSubmit={handleSimulateCapture}
          className="grid grid-cols-1 gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:grid-cols-3"
        >
          <input
            required
            value={capName}
            onChange={(e) => setCapName(e.target.value)}
            placeholder="Name *"
            className="h-9 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs"
          />
          <input
            value={capPhone}
            onChange={(e) => setCapPhone(e.target.value)}
            placeholder="Phone Number"
            className="h-9 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs"
          />
          <input
            value={capIg}
            onChange={(e) => setCapIg(e.target.value)}
            placeholder="Social Media Detail (@instagram)"
            className="h-9 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs"
          />
          <input
            value={capAbout}
            onChange={(e) => setCapAbout(e.target.value)}
            placeholder="About / Notes"
            className="h-9 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs"
          />
          <input
            type="number"
            value={capPrice}
            onChange={(e) => setCapPrice(e.target.value)}
            placeholder="Approx Deal Price (₹)"
            className="h-9 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs"
          />
          <select
            value={capSource}
            onChange={(e) => setCapSource(e.target.value as CrmChannelSource)}
            className="h-9 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs"
          >
            <option value="instagram_dm">Tag: Instagram DM</option>
            <option value="whatsapp">Tag: WhatsApp</option>
            <option value="facebook_ad">Tag: Meta Lead Ad</option>
            <option value="google_ad">Tag: Google Ads</option>
            <option value="website_chat">Tag: Website</option>
          </select>
          <button
            type="submit"
            className="h-9 rounded-lg bg-[#FF9F0A] px-3 text-xs font-semibold text-white sm:col-span-3"
          >
            Save Contact
          </button>
        </form>
      )}

      <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <table className="w-full min-w-[680px] text-left text-xs">
          <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[11px] font-medium text-[var(--text-secondary)]">
            <tr>
              <th className="px-4 py-2.5">Contact</th>
              <th className="px-4 py-2.5">Tag</th>
              <th className="px-4 py-2.5">About</th>
              <th className="px-4 py-2.5">Approx Deal</th>
              <th className="px-4 py-2.5 text-right">Direct Message</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)]">
            {visible.map((c) => {
              const meta = CHANNEL_META[c.source];
              const waDigits = c.phone.replace(/[^\d]/g, "");
              const igClean = (c.instagramHandle || "").replace(/^@/, "").trim();
              return (
                <tr key={c.id} className="hover:bg-[var(--bg-canvas)]/50">
                  <td className="px-4 py-2.5">
                    <p className="font-semibold text-[var(--text-primary)]">{c.name}</p>
                    <p className="text-[11px] text-[var(--text-secondary)]">
                      {c.phone || c.instagramHandle || c.email}
                    </p>
                  </td>
                  <td className="px-4 py-2.5">
                    <span
                      className="inline-block rounded px-2 py-0.5 text-[10px] font-semibold text-white"
                      style={{ backgroundColor: meta.color }}
                    >
                      {meta.short}
                    </span>
                  </td>
                  <td className="max-w-[220px] truncate px-4 py-2.5 text-[var(--text-secondary)]">
                    {c.about || c.memory.summary}
                  </td>
                  <td className="px-4 py-2.5 font-semibold tabular-nums text-[var(--text-primary)]">
                    {c.approxDealPrice ? `₹${c.approxDealPrice.toLocaleString("en-IN")}` : "—"}
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      {waDigits && (
                        <a
                          href={`https://wa.me/${waDigits}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded bg-[#25D366]/15 px-2 py-1 text-[11px] font-semibold text-[#128C7E] dark:text-[#25D366]"
                        >
                          <MessageCircle className="h-3 w-3" />
                          WA
                        </a>
                      )}
                      {igClean && (
                        <a
                          href={`https://instagram.com/${igClean}`}
                          target="_blank"
                          rel="noreferrer"
                          className="rounded bg-[#E1306C]/15 px-2 py-1 text-[11px] font-semibold text-[#E1306C]"
                        >
                          IG
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => onOpenInboxFor(c.id)}
                        className="rounded border border-[var(--border-subtle)] px-2 py-1 text-[11px] font-medium hover:border-[#FF9F0A]"
                      >
                        Inbox
                      </button>
                      <button
                        type="button"
                        onClick={() => handleErase(c.id, c.name)}
                        aria-label={`Delete ${c.name}`}
                        className="rounded border border-[var(--border-subtle)] p-1 text-[var(--text-secondary)] hover:text-[#FF375F]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
