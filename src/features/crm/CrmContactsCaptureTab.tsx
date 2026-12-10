"use client";

import React, { useMemo, useState } from "react";
import {
  Download,
  GitMerge,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
} from "lucide-react";
import { captureInboundLead, findDuplicatePairs, mergeTwoContacts } from "@/lib/crm/agents/tools";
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
  const [capEmail, setCapEmail] = useState("");
  const [capPhone, setCapPhone] = useState("");
  const [capIg, setCapIg] = useState("");
  const [capCompany, setCapCompany] = useState("");
  const [capSource, setCapSource] = useState<CrmChannelSource>("instagram_dm");
  const [capMsg, setCapMsg] = useState("");
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  const duplicates = useMemo(
    () => findDuplicatePairs(state.contacts),
    [state.contacts]
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return state.contacts;
    return state.contacts.filter((c) =>
      `${c.name} ${c.email} ${c.phone} ${c.company} ${c.source} ${c.tags.join(" ")}`
        .toLowerCase()
        .includes(q)
    );
  }, [state.contacts, query]);

  const handleSimulateCapture = (e: React.FormEvent) => {
    e.preventDefault();
    if (!capName.trim()) return;
    const out = captureInboundLead(state, {
      name: capName,
      email: capEmail,
      phone: capPhone,
      instagramHandle: capIg,
      company: capCompany,
      source: capSource,
      campaignName: `Live ${CHANNEL_META[capSource].label} Capture`,
      message: capMsg,
    });
    onChangeState(out.nextState);
    setStatusBanner(
      out.deduplicated
        ? `Matched existing contact (${out.contact.name}) and merged new ${CHANNEL_META[capSource].label} message.`
        : `Captured ${out.contact.name} from ${CHANNEL_META[capSource].label}, scored ${out.contact.aiScore}/100, and auto-assigned.`
    );
    setCapName("");
    setCapEmail("");
    setCapPhone("");
    setCapIg("");
    setCapCompany("");
    setCapMsg("");
    setCaptureOpen(false);
  };

  const handleExportCsv = () => {
    const headers = ["Name", "Email", "Phone", "Company", "Source", "AI Score", "Consent"];
    const rows = state.contacts.map((c) => [
      c.name,
      c.email,
      c.phone,
      c.company,
      c.source,
      String(c.aiScore),
      c.consentMarketing ? "Yes" : "No",
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "mango-crm-contacts.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const lines = text.split(/\r?\n/).filter(Boolean).slice(1);
    let working = state;
    let count = 0;
    for (const line of lines) {
      const [name, email, phone, company, source] = line
        .split(",")
        .map((x) => x.replace(/^"|"$/g, "").trim());
      if (!name) continue;
      const res = captureInboundLead(working, {
        name,
        email,
        phone,
        company,
        source: (source as CrmChannelSource) || "website_form",
      });
      working = res.nextState;
      count += 1;
    }
    onChangeState(working);
    setStatusBanner(`Imported & validated ${count} contact row(s) from CSV.`);
  };

  const handleEraseDpdp = (contactId: string, name: string) => {
    const now = new Date().toISOString();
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
          targetSummary: `Erased contact record (${name.slice(0, 2)}***) per DPDP/GDPR deletion request`,
          approvalStatus: "approved" as const,
          piiRedacted: true,
          createdAt: now,
        },
        ...state.auditLogs,
      ].slice(0, 100),
    });
    setStatusBanner("DPDP/GDPR erasure completed and recorded in PII-redacted Audit Log.");
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-secondary)]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search contacts, IG handles, phones..."
            className="h-9 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] pr-3 pl-8 text-xs text-[var(--text-primary)] focus:border-[#FF9F0A] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)]">
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Import CSV</span>
            <input type="file" accept=".csv" onChange={(e) => void handleImportCsv(e)} className="sr-only" />
          </label>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)]"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => setCaptureOpen((v) => !v)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#FF9F0A] px-3.5 text-xs font-semibold text-white"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Capture / Test Lead</span>
          </button>
        </div>
      </div>

      {statusBanner && (
        <div className="rounded-lg border border-[#30D158]/35 bg-[#30D158]/10 px-3.5 py-2 text-xs text-[var(--text-primary)]">
          {statusBanner}
        </div>
      )}

      {/* Duplicate Alert */}
      {duplicates.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#FF9F0A]/35 bg-[#FF9F0A]/10 px-4 py-2.5 text-xs">
          <span>
            Duplicate detected: <strong>{duplicates[0].reason}</strong>
          </span>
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
            className="inline-flex items-center gap-1 rounded-md bg-[#FF9F0A] px-2.5 py-1 font-semibold text-white"
          >
            <GitMerge className="h-3.5 w-3.5" aria-hidden="true" />
            Merge Now
          </button>
        </div>
      )}

      {/* Multi-Channel Lead Capture Form */}
      {captureOpen && (
        <form
          onSubmit={handleSimulateCapture}
          className="grid grid-cols-1 gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:grid-cols-3"
        >
          <input
            required
            value={capName}
            onChange={(e) => setCapName(e.target.value)}
            placeholder="Lead Name *"
            className="h-9 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs"
          />
          <select
            value={capSource}
            onChange={(e) => setCapSource(e.target.value as CrmChannelSource)}
            className="h-9 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs"
          >
            <option value="instagram_dm">Instagram DM</option>
            <option value="instagram_comment">Instagram Comment</option>
            <option value="whatsapp">WhatsApp Business</option>
            <option value="facebook_ad">Meta Lead Ad</option>
            <option value="google_ad">Google Ads Form</option>
            <option value="website_chat">Website Live Chat</option>
            <option value="website_form">Website Form</option>
            <option value="linkedin">LinkedIn</option>
            <option value="email">Email</option>
          </select>
          <input
            value={capCompany}
            onChange={(e) => setCapCompany(e.target.value)}
            placeholder="Company / Brand"
            className="h-9 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs"
          />
          <input
            value={capPhone}
            onChange={(e) => setCapPhone(e.target.value)}
            placeholder="Phone / WhatsApp"
            className="h-9 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs"
          />
          <input
            value={capEmail}
            onChange={(e) => setCapEmail(e.target.value)}
            placeholder="Email"
            className="h-9 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs"
          />
          <input
            value={capIg}
            onChange={(e) => setCapIg(e.target.value)}
            placeholder="Instagram @handle"
            className="h-9 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs"
          />
          <input
            value={capMsg}
            onChange={(e) => setCapMsg(e.target.value)}
            placeholder="First inbound DM / Ad question..."
            className="h-9 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs sm:col-span-2"
          />
          <button
            type="submit"
            className="h-9 rounded-lg bg-[#FF9F0A] px-3 text-xs font-semibold text-white"
          >
            Capture, Dedupe &amp; Score
          </button>
        </form>
      )}

      {/* Contacts Table */}
      <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <table className="w-full min-w-[700px] text-left text-xs">
          <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            <tr>
              <th className="px-4 py-2.5">Contact</th>
              <th className="px-4 py-2.5">Channel</th>
              <th className="px-4 py-2.5">Owner</th>
              <th className="px-4 py-2.5">AI Score</th>
              <th className="px-4 py-2.5">DPDP / Consent</th>
              <th className="px-4 py-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)]">
            {visible.map((c) => {
              const owner = state.team.find((t) => t.id === c.assignedToId);
              const meta = CHANNEL_META[c.source];
              return (
                <tr key={c.id} className="hover:bg-[var(--bg-canvas)]/50">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-[var(--text-primary)]">{c.name}</p>
                    <p className="text-[11px] text-[var(--text-secondary)]">
                      {c.company || "Individual"} · {c.email || c.phone || c.instagramHandle}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className="inline-block rounded px-2 py-0.5 text-[10px] font-semibold text-white"
                      style={{ backgroundColor: meta.color }}
                    >
                      {meta.label}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-[var(--text-primary)]">
                    {owner?.name ?? "Unassigned"}
                  </td>
                  <td className="px-4 py-3 font-semibold tabular-nums text-[#FF9F0A]">
                    {c.aiScore}/100
                  </td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() =>
                        onChangeState({
                          ...state,
                          contacts: state.contacts.map((item) =>
                            item.id === c.id
                              ? {
                                  ...item,
                                  consentMarketing: !item.consentMarketing,
                                  consentUpdatedAt: new Date().toISOString(),
                                }
                              : item
                          ),
                        })
                      }
                      className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-semibold ${
                        c.consentMarketing
                          ? "bg-[#30D158]/15 text-[#248A3D] dark:text-[#30D158]"
                          : "bg-[var(--bg-canvas)] text-[var(--text-secondary)]"
                      }`}
                    >
                      <ShieldCheck className="h-3 w-3" />
                      {c.consentMarketing ? "Opted In" : "Withdrawn"}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onOpenInboxFor(c.id)}
                        className="rounded-md border border-[var(--border-subtle)] px-2 py-1 text-[11px] font-medium hover:border-[#FF9F0A]"
                      >
                        Chat
                      </button>
                      <button
                        type="button"
                        onClick={() => handleEraseDpdp(c.id, c.name)}
                        aria-label={`Erase ${c.name}`}
                        className="rounded-md border border-[var(--border-subtle)] p-1 text-[var(--text-secondary)] hover:text-[#FF375F]"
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
