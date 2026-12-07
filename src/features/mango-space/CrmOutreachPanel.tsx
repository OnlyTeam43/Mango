"use client";

import React, { useMemo, useState } from "react";
import {
  Calendar,
  Mail,
  MapPin,
  MessageCircle,
  Send,
} from "lucide-react";
import type { CrmInteraction, CrmRecord } from "@/types/workspace";
import { OUTREACH_TEMPLATES, formatInrCompact } from "./constants";

interface CrmOutreachPanelProps {
  records: CrmRecord[];
  onSelectRecord: (id: string) => void;
  onLogOutreach: (
    id: string,
    channel: CrmInteraction["channel"],
    note: string
  ) => void;
}

function interpolateTemplate(text: string, rec: CrmRecord): string {
  return text
    .replaceAll("{name}", rec.name || "there")
    .replaceAll("{company}", rec.company || "your team")
    .replaceAll("{location}", rec.location || "your region")
    .replaceAll("{track}", rec.track || "Real Estate")
    .replaceAll("{propertyType}", rec.propertyType || "Real Estate");
}

function normalizePhoneForWa(raw: string): string {
  return raw.replace(/[^\d]/g, "");
}

export function CrmOutreachPanel({
  records,
  onSelectRecord,
  onLogOutreach,
}: CrmOutreachPanelProps) {
  const todayStr = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const [selectedId, setSelectedId] = useState<string>(records[0]?.id ?? "");
  const [templateId, setTemplateId] = useState<string>(OUTREACH_TEMPLATES[0].id);
  const [customSubject, setCustomSubject] = useState<string>("");
  const [customBody, setCustomBody] = useState<string>("");

  const activeRecord =
    records.find((r) => r.id === selectedId) ?? records[0] ?? null;

  const selectedTemplate =
    OUTREACH_TEMPLATES.find((t) => t.id === templateId) ??
    OUTREACH_TEMPLATES[0];

  const resolvedSubject = activeRecord
    ? customSubject || interpolateTemplate(selectedTemplate.subject, activeRecord)
    : "";
  const resolvedBody = activeRecord
    ? customBody || interpolateTemplate(selectedTemplate.body, activeRecord)
    : "";

  const followUpQueue = useMemo(() => {
    return [...records]
      .filter((r) => r.stage !== "won" && (r.followUpDate || r.siteVisitDate))
      .sort((a, b) => {
        const da = a.siteVisitDate || a.followUpDate || "9999-12-31";
        const db = b.siteVisitDate || b.followUpDate || "9999-12-31";
        return da.localeCompare(db);
      });
  }, [records]);

  const handleSelectLead = (rec: CrmRecord) => {
    setSelectedId(rec.id);
    setCustomSubject("");
    setCustomBody("");
  };

  const handleTemplateChange = (nextId: string) => {
    setTemplateId(nextId);
    setCustomSubject("");
    setCustomBody("");
  };

  const handleSendWhatsApp = () => {
    if (!activeRecord) return;
    const digits = normalizePhoneForWa(
      activeRecord.whatsappNumber || activeRecord.phone
    );
    const encoded = encodeURIComponent(resolvedBody);
    const url = digits
      ? `https://wa.me/${digits}?text=${encoded}`
      : `https://wa.me/?text=${encoded}`;
    window.open(url, "_blank", "noopener,noreferrer");
    onLogOutreach(
      activeRecord.id,
      "whatsapp",
      `WhatsApp sent (${selectedTemplate.label})`
    );
  };

  const handleSendEmail = () => {
    if (!activeRecord) return;
    const to = activeRecord.email || "";
    const url = `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(
      resolvedSubject
    )}&body=${encodeURIComponent(resolvedBody)}`;
    window.open(url, "_blank", "noopener,noreferrer");
    onLogOutreach(
      activeRecord.id,
      "email",
      `Email drafted: "${resolvedSubject}"`
    );
  };

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* Left: Follow-Up & Site Visit Queue */}
      <div className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] lg:col-span-6">
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            Follow-Up &amp; Site Visit Queue ({followUpQueue.length})
          </span>
          <span className="text-[11px] text-[var(--text-secondary)]">
            Click to compose
          </span>
        </div>

        <div className="divide-y divide-[var(--border-subtle)]">
          {followUpQueue.length === 0 ? (
            <p className="p-6 text-center text-xs text-[var(--text-secondary)]">
              No pending follow-ups. Add follow-up or site visit dates to any lead.
            </p>
          ) : (
            followUpQueue.map((rec) => {
              const targetDate = rec.siteVisitDate || rec.followUpDate;
              const isOverdue = Boolean(targetDate && targetDate < todayStr);
              const isToday = targetDate === todayStr;
              const isSelected = activeRecord?.id === rec.id;

              return (
                <div
                  key={rec.id}
                  onClick={() => handleSelectLead(rec)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      handleSelectLead(rec);
                    }
                  }}
                  className={`flex cursor-pointer items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-[var(--bg-canvas)]/60 ${
                    isSelected ? "bg-[#FF9F0A]/8" : ""
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                        {rec.name}
                      </p>
                      {rec.dealValueNumeric > 0 && (
                        <span className="text-[11px] font-medium text-[#FF9F0A]">
                          {formatInrCompact(rec.dealValueNumeric)}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-xs text-[var(--text-secondary)]">
                      {rec.company || rec.track}
                      {rec.siteVisitDate ? ` · Site Visit: ${rec.siteVisitDate}` : ""}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                        isOverdue
                          ? "bg-[#FF375F]/15 text-[#FF375F]"
                          : isToday
                          ? "bg-[#FF9F0A]/15 text-[#FF9F0A]"
                          : "bg-[var(--bg-canvas)] text-[var(--text-secondary)]"
                      }`}
                    >
                      <Calendar className="h-3 w-3" aria-hidden="true" />
                      {isOverdue
                        ? `Overdue (${targetDate})`
                        : isToday
                        ? "Due Today"
                        : targetDate}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectRecord(rec.id);
                      }}
                      className="rounded-md border border-[var(--border-subtle)] px-2 py-1 text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    >
                      Open
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Right: 1-Click WhatsApp & Email Outreach Composer */}
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 lg:col-span-6">
        {activeRecord ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-2.5">
              <div>
                <p className="text-sm font-semibold text-[var(--text-primary)]">
                  Outreach: {activeRecord.name}
                </p>
                <p className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                  <span>{activeRecord.company || activeRecord.track}</span>
                  {activeRecord.location && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3 w-3" aria-hidden="true" />
                      {activeRecord.location}
                    </span>
                  )}
                </p>
              </div>

              <select
                value={templateId}
                onChange={(e) => handleTemplateChange(e.target.value)}
                aria-label="Outreach template"
                className="h-8 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs font-medium text-[var(--text-primary)]"
              >
                {OUTREACH_TEMPLATES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                Email Subject
              </label>
              <input
                value={resolvedSubject}
                onChange={(e) => setCustomSubject(e.target.value)}
                className="h-9 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs text-[var(--text-primary)] focus:border-[#FF9F0A] focus:outline-none"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                Message (WhatsApp / Email)
              </label>
              <textarea
                rows={6}
                value={resolvedBody}
                onChange={(e) => setCustomBody(e.target.value)}
                className="w-full resize-y rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs leading-relaxed text-[var(--text-primary)] focus:border-[#FF9F0A] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <span className="text-[11px] text-[var(--text-secondary)]">
                Sending automatically logs activity in CRM history.
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSendEmail}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)]"
                >
                  <Mail className="h-3.5 w-3.5 text-[#FF9F0A]" aria-hidden="true" />
                  <span>Send Email</span>
                </button>
                <button
                  type="button"
                  onClick={handleSendWhatsApp}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#25D366] px-3 text-xs font-semibold text-white transition hover:brightness-95"
                >
                  <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Send WhatsApp</span>
                  <Send className="h-3 w-3" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        ) : (
          <p className="py-12 text-center text-xs text-[var(--text-secondary)]">
            Select a lead from the queue to draft WhatsApp or Email outreach.
          </p>
        )}
      </div>
    </div>
  );
}
