"use client";

import React, { useState } from "react";
import {
  Building2,
  Calendar,
  Check,
  Copy,
  ExternalLink,
  Mail,
  MapPin,
  MessageCircle,
  Pencil,
  Phone,
  Pin,
  Send,
  Trash2,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import type { CrmInteraction, CrmRecord, CrmStage } from "@/types/workspace";
import {
  CRM_STAGES,
  formatInrCompact,
  getFolderMeta,
  getStageMeta,
} from "./constants";

interface CrmInspectorPanelProps {
  record: CrmRecord | null;
  onClose: () => void;
  onEdit: (record: CrmRecord) => void;
  onDelete: (id: string) => void;
  onTogglePin: (id: string) => void;
  onChangeStage: (id: string, stage: CrmStage) => void;
  onAddInteraction: (
    id: string,
    channel: CrmInteraction["channel"],
    note: string
  ) => void;
}

export function CrmInspectorPanel({
  record,
  onClose,
  onEdit,
  onDelete,
  onTogglePin,
  onChangeStage,
  onAddInteraction,
}: CrmInspectorPanelProps) {
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [logNote, setLogNote] = useState("");
  const [logChannel, setLogChannel] =
    useState<CrmInteraction["channel"]>("note");

  if (!record) return null;

  const folderMeta = getFolderMeta(record.folder);
  const stageMeta = getStageMeta(record.stage);

  const copyText = async (label: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(label);
      window.setTimeout(() => setCopiedField(null), 1500);
    } catch {
      // Ignore clipboard restrictions
    }
  };

  const handleLogSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = logNote.trim();
    if (!trimmed) return;
    onAddInteraction(record.id, logChannel, trimmed);
    setLogNote("");
  };

  const content = (
    <div className="flex h-full flex-col justify-between gap-4">
      <div className="divide-y divide-[var(--border-subtle)]">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 pb-4">
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-[var(--text-secondary)]">
              {folderMeta.shortTitle} · {record.track}
            </p>
            <h3 className="mt-1 truncate text-lg font-semibold text-[var(--text-primary)]">
              {record.name}
            </h3>
            {(record.company || record.role) && (
              <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
                <Building2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">
                  {[record.role, record.company].filter(Boolean).join(" · ")}
                </span>
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close inspector"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Stage & Key Details */}
        <div className="grid grid-cols-2 gap-3 py-3.5 text-xs">
          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              Stage
            </label>
            <select
              value={record.stage}
              onChange={(e) =>
                onChangeStage(record.id, e.target.value as CrmStage)
              }
              style={{ color: stageMeta.color }}
              className="mt-1 w-full bg-transparent font-semibold focus:outline-none"
            >
              {CRM_STAGES.map((s) => (
                <option
                  key={s.id}
                  value={s.id}
                  className="bg-[var(--bg-surface)] text-[var(--text-primary)]"
                >
                  {s.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              Value / Forecast
            </p>
            <p className="mt-1 truncate font-semibold text-[var(--text-primary)]">
              {record.dealValueNumeric > 0
                ? `${formatInrCompact(record.dealValueNumeric)} · ${record.probability}%`
                : record.estimatedValue || "—"}
            </p>
          </div>

          <div className="col-span-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--text-secondary)]">
            <span>
              Property:{" "}
              <strong className="text-[var(--text-primary)]">
                {record.propertyType || "Real Estate"}
              </strong>
            </span>
            {record.assignedTo && (
              <span>
                Owner:{" "}
                <strong className="text-[var(--text-primary)]">
                  {record.assignedTo}
                </strong>
              </span>
            )}
          </div>

          {(record.followUpDate || record.siteVisitDate) && (
            <div className="col-span-2 flex flex-wrap items-center gap-3 text-xs text-[var(--text-secondary)]">
              {record.followUpDate && (
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5 text-[#FF9F0A]" aria-hidden="true" />
                  <span>Follow-up:</span>
                  <span className="tabular-nums font-medium text-[var(--text-primary)]">
                    {record.followUpDate}
                  </span>
                </span>
              )}
              {record.siteVisitDate && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-[#30D158]" aria-hidden="true" />
                  <span>Site Visit:</span>
                  <span className="tabular-nums font-medium text-[var(--text-primary)]">
                    {record.siteVisitDate}
                  </span>
                </span>
              )}
            </div>
          )}
        </div>

        {/* Audience & Strategy */}
        {(record.audienceSegment ||
          record.industry ||
          record.location ||
          record.painPoints ||
          record.pitchAngle) && (
          <div className="space-y-2 py-3.5 text-xs">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              Target Audience &amp; Strategy
            </p>
            {record.audienceSegment && (
              <p className="text-[var(--text-secondary)]">
                <strong className="text-[var(--text-primary)]">Segment:</strong>{" "}
                {record.audienceSegment}
              </p>
            )}
            {record.industry && (
              <p className="text-[var(--text-secondary)]">
                <strong className="text-[var(--text-primary)]">Industry:</strong>{" "}
                {record.industry}
              </p>
            )}
            {record.location && (
              <p className="flex items-center gap-1 text-[var(--text-secondary)]">
                <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>{record.location}</span>
              </p>
            )}
            {record.painPoints && (
              <p className="leading-relaxed text-[var(--text-secondary)]">
                <strong className="text-[var(--text-primary)]">Needs:</strong>{" "}
                {record.painPoints}
              </p>
            )}
            {record.pitchAngle && (
              <p className="leading-relaxed text-[var(--text-secondary)]">
                <strong className="text-[var(--text-primary)]">Angle:</strong>{" "}
                {record.pitchAngle}
              </p>
            )}
          </div>
        )}

        {/* Contact Links */}
        {(record.email || record.phone || record.website || record.socialHandle) && (
          <div className="space-y-1.5 py-3.5 text-xs">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              Contact
            </p>
            {record.email && (
              <button
                type="button"
                onClick={() => copyText("email", record.email)}
                className="flex w-full items-center justify-between py-1 text-left hover:text-[#FF9F0A]"
              >
                <span className="flex min-w-0 items-center gap-2 truncate text-[var(--text-primary)]">
                  <Mail className="h-3.5 w-3.5 shrink-0 text-[#FF9F0A]" aria-hidden="true" />
                  <span className="truncate">{record.email}</span>
                </span>
                {copiedField === "email" ? (
                  <Check className="h-3.5 w-3.5 text-[#30D158]" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5 text-[var(--text-secondary)]" aria-hidden="true" />
                )}
              </button>
            )}
            {record.phone && (
              <button
                type="button"
                onClick={() => copyText("phone", record.phone)}
                className="flex w-full items-center justify-between py-1 text-left hover:text-[#FF9F0A]"
              >
                <span className="flex min-w-0 items-center gap-2 truncate text-[var(--text-primary)]">
                  <Phone className="h-3.5 w-3.5 shrink-0 text-[#FF6B4A]" aria-hidden="true" />
                  <span className="truncate">{record.phone}</span>
                </span>
                {copiedField === "phone" ? (
                  <Check className="h-3.5 w-3.5 text-[#30D158]" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5 text-[var(--text-secondary)]" aria-hidden="true" />
                )}
              </button>
            )}
            {record.website && (
              <a
                href={
                  /^https?:\/\//i.test(record.website)
                    ? record.website
                    : `https://${record.website}`
                }
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between py-1 text-[#FF9F0A] hover:underline"
              >
                <span className="truncate">{record.website}</span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </a>
            )}
          </div>
        )}

        {/* Quick Outreach + Notes & Activity */}
        <div className="space-y-3 py-3.5 text-xs">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                const digits = (record.whatsappNumber || record.phone).replace(/[^\d]/g, "");
                const msg = encodeURIComponent(
                  `Hi ${record.name}, quick follow-up from Mango People regarding ${record.company || record.track}.`
                );
                window.open(
                  digits ? `https://wa.me/${digits}?text=${msg}` : `https://wa.me/?text=${msg}`,
                  "_blank",
                  "noopener,noreferrer"
                );
                onAddInteraction(record.id, "whatsapp", "Opened quick WhatsApp outreach");
              }}
              className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#25D366]/15 px-2.5 text-xs font-semibold text-[#128C7E] dark:text-[#25D366]"
            >
              <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>WhatsApp</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const sub = encodeURIComponent(`Following up — ${record.company || record.name}`);
                window.open(
                  `mailto:${encodeURIComponent(record.email || "")}?subject=${sub}`,
                  "_blank",
                  "noopener,noreferrer"
                );
                onAddInteraction(record.id, "email", "Opened quick Email outreach");
              }}
              className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs font-medium text-[var(--text-primary)]"
            >
              <Mail className="h-3.5 w-3.5 text-[#FF9F0A]" aria-hidden="true" />
              <span>Email</span>
            </button>
          </div>

          {record.notes && (
            <p className="leading-relaxed text-[var(--text-secondary)]">
              <strong className="text-[var(--text-primary)]">Notes:</strong>{" "}
              {record.notes}
            </p>
          )}

          <form onSubmit={handleLogSubmit} className="flex gap-1.5">
            <select
              value={logChannel}
              onChange={(e) =>
                setLogChannel(e.target.value as CrmInteraction["channel"])
              }
              aria-label="Interaction type"
              className="h-8 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 text-xs text-[var(--text-primary)]"
            >
              <option value="note">Note</option>
              <option value="whatsapp">WhatsApp</option>
              <option value="call">Call</option>
              <option value="dm">DM</option>
              <option value="email">Email</option>
              <option value="meeting">Meet</option>
            </select>
            <input
              value={logNote}
              onChange={(e) => setLogNote(e.target.value)}
              placeholder="Log outreach..."
              className="h-8 min-w-0 flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs text-[var(--text-primary)]"
            />
            <button
              type="submit"
              aria-label="Add activity note"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#FF9F0A] text-white"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </form>

          {record.interactions.length > 0 && (
            <ul className="space-y-1.5">
              {record.interactions.slice(0, 4).map((item) => (
                <li
                  key={item.id}
                  className="border-l-2 border-[#FF9F0A]/40 pl-2.5 text-xs"
                >
                  <span className="font-semibold uppercase text-[#FF9F0A]">
                    {item.channel}
                  </span>{" "}
                  <span className="text-[10px] text-[var(--text-secondary)]">
                    · {new Date(item.createdAt).toLocaleDateString()}
                  </span>
                  <p className="text-[var(--text-primary)]">{item.note}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Bottom Actions */}
      <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-3">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onTogglePin(record.id)}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2.5 text-xs font-medium text-[var(--text-primary)]"
          >
            <Pin
              className={`h-3.5 w-3.5 ${
                record.pinned ? "text-[#FF6B4A]" : ""
              }`}
              aria-hidden="true"
            />
            <span>{record.pinned ? "Pinned" : "Pin"}</span>
          </button>
          <button
            type="button"
            onClick={() => onEdit(record)}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2.5 text-xs font-medium text-[var(--text-primary)]"
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Edit</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => onDelete(record.id)}
          className="inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-medium text-[#FF375F] hover:bg-[#FF375F]/10"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Delete</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop docked flat commercial inspector */}
      <aside className="hidden w-96 shrink-0 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 xl:block">
        {content}
      </aside>

      {/* Mobile & tablet bottom sheet */}
      <AnimatePresence>
        <div className="fixed inset-0 z-50 flex items-end justify-center xl:hidden">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/40 backdrop-blur-sm"
          />
          <motion.div
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", stiffness: 360, damping: 32 }}
            className="relative z-10 max-h-[88vh] w-full max-w-xl overflow-y-auto rounded-t-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
          >
            {content}
          </motion.div>
        </div>
      </AnimatePresence>
    </>
  );
}
