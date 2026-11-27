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
  Pencil,
  Phone,
  Pin,
  Send,
  Target,
  Trash2,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { PillButton } from "@/components/ui/PillButton";
import type { CrmInteraction, CrmRecord, CrmStage } from "@/types/workspace";
import { CRM_STAGES, getFolderMeta, getStageMeta } from "./constants";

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
    <div className="flex h-full flex-col justify-between gap-5">
      <div className="space-y-5">
        {/* Top Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                style={{
                  backgroundColor: `${folderMeta.accent}1A`,
                  color: folderMeta.accent,
                }}
              >
                {folderMeta.shortTitle}
              </span>
              <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
                {record.track}
              </span>
            </div>
            <h3 className="mt-2 truncate text-xl font-semibold text-[var(--text-primary)]">
              {record.name}
            </h3>
            {(record.company || record.role) && (
              <p className="mt-0.5 flex items-center gap-1.5 text-sm text-[var(--text-secondary)]">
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
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Stage, Value, Follow-up quick bar */}
        <div className="grid grid-cols-2 gap-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5">
          <div>
            <label className="block text-[10px] font-semibold tracking-wider text-[var(--text-secondary)] uppercase">
              Pipeline Stage
            </label>
            <select
              value={record.stage}
              onChange={(e) =>
                onChangeStage(record.id, e.target.value as CrmStage)
              }
              style={{ color: stageMeta.color }}
              className="mt-1 w-full bg-transparent text-xs font-semibold focus:outline-none"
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
            <p className="text-[10px] font-semibold tracking-wider text-[var(--text-secondary)] uppercase">
              Value / Goal
            </p>
            <p className="mt-1 truncate text-xs font-semibold text-[var(--text-primary)]">
              {record.estimatedValue || "—"}
            </p>
          </div>

          {record.followUpDate && (
            <div className="col-span-2 flex items-center gap-1.5 border-t border-[var(--border-subtle)] pt-2 text-xs text-[var(--text-secondary)]">
              <Calendar className="h-3.5 w-3.5 text-[#FF9F0A]" aria-hidden="true" />
              <span>Follow-up:</span>
              <span className="tabular-nums font-medium text-[var(--text-primary)]">
                {record.followUpDate}
              </span>
            </div>
          )}
        </div>

        {/* Target Audience & ICP */}
        {(record.audienceSegment ||
          record.industry ||
          record.persona ||
          record.location ||
          record.painPoints ||
          record.pitchAngle) && (
          <div className="space-y-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
              <Target className="h-3.5 w-3.5 text-[#FF6B4A]" aria-hidden="true" />
              <span>Target Audience &amp; Strategy</span>
            </p>
            {record.audienceSegment && (
              <p className="text-xs text-[var(--text-secondary)]">
                <strong className="text-[var(--text-primary)]">Segment:</strong>{" "}
                {record.audienceSegment}
              </p>
            )}
            {record.industry && (
              <p className="text-xs text-[var(--text-secondary)]">
                <strong className="text-[var(--text-primary)]">Industry:</strong>{" "}
                {record.industry}
              </p>
            )}
            {record.location && (
              <p className="flex items-center gap-1 text-xs text-[var(--text-secondary)]">
                <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>{record.location}</span>
              </p>
            )}
            {record.painPoints && (
              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                <strong className="text-[var(--text-primary)]">Needs:</strong>{" "}
                {record.painPoints}
              </p>
            )}
            {record.pitchAngle && (
              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                <strong className="text-[var(--text-primary)]">Angle:</strong>{" "}
                {record.pitchAngle}
              </p>
            )}
          </div>
        )}

        {/* Contact Info */}
        {(record.email || record.phone || record.website || record.socialHandle) && (
          <div className="space-y-2">
            <p className="text-[11px] font-semibold tracking-wider text-[var(--text-secondary)] uppercase">
              Contact Info
            </p>
            <div className="space-y-1.5 text-xs">
              {record.email && (
                <button
                  type="button"
                  onClick={() => copyText("email", record.email)}
                  className="flex w-full items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-left hover:border-[var(--border-strong)]"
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
                  className="flex w-full items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-left hover:border-[var(--border-strong)]"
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

              {record.socialHandle && (
                <div className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-[var(--text-primary)]">
                  <span className="truncate">{record.socialHandle}</span>
                </div>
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
                  className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-[#FF9F0A] hover:border-[var(--border-strong)]"
                >
                  <span className="truncate">{record.website}</span>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                </a>
              )}
            </div>
          </div>
        )}

        {/* Custom Fields */}
        {record.customFields.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold tracking-wider text-[var(--text-secondary)] uppercase">
              Custom Details
            </p>
            <div className="grid grid-cols-1 gap-1.5">
              {record.customFields.map((cf) => (
                <div
                  key={cf.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs"
                >
                  <span className="text-[var(--text-secondary)]">{cf.label}</span>
                  <span className="font-medium text-[var(--text-primary)]">
                    {cf.value}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Notes */}
        {record.notes && (
          <div>
            <p className="text-[11px] font-semibold tracking-wider text-[var(--text-secondary)] uppercase">
              Notes
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
              {record.notes}
            </p>
          </div>
        )}

        {/* Interaction Log */}
        <div className="border-t border-[var(--border-subtle)] pt-3">
          <p className="text-[11px] font-semibold tracking-wider text-[var(--text-secondary)] uppercase">
            Activity &amp; Outreach Log
          </p>

          <form onSubmit={handleLogSubmit} className="mt-2 flex gap-1.5">
            <select
              value={logChannel}
              onChange={(e) =>
                setLogChannel(e.target.value as CrmInteraction["channel"])
              }
              aria-label="Interaction type"
              className="h-9 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs text-[var(--text-primary)]"
            >
              <option value="note">Note</option>
              <option value="call">Call</option>
              <option value="dm">DM</option>
              <option value="email">Email</option>
              <option value="meeting">Meet</option>
            </select>
            <input
              value={logNote}
              onChange={(e) => setLogNote(e.target.value)}
              placeholder="Log outreach..."
              className="h-9 min-w-0 flex-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs text-[var(--text-primary)]"
            />
            <button
              type="submit"
              aria-label="Add activity note"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FF9F0A] text-white"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </form>

          {record.interactions.length > 0 && (
            <ul className="mt-2.5 space-y-1.5">
              {record.interactions.slice(0, 5).map((item) => (
                <li
                  key={item.id}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs"
                >
                  <div className="flex items-center justify-between text-[10px] text-[var(--text-secondary)] uppercase">
                    <span className="font-semibold text-[#FF9F0A]">
                      {item.channel}
                    </span>
                    <span className="tabular-nums">
                      {new Date(item.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[var(--text-primary)]">
                    {item.note}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Bottom Actions */}
      <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-3">
        <div className="flex items-center gap-2">
          <PillButton
            variant="glass"
            size="sm"
            onClick={() => onTogglePin(record.id)}
          >
            <Pin
              className={`h-3.5 w-3.5 ${
                record.pinned ? "text-[#FF6B4A]" : ""
              }`}
              aria-hidden="true"
            />
            <span>{record.pinned ? "Pinned" : "Pin"}</span>
          </PillButton>
          <PillButton
            variant="outline"
            size="sm"
            onClick={() => onEdit(record)}
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Edit</span>
          </PillButton>
        </div>

        <button
          type="button"
          onClick={() => onDelete(record.id)}
          className="inline-flex h-8 items-center gap-1 rounded-full px-3 text-xs font-medium text-[#FF375F] hover:bg-[#FF375F]/10"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Delete</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop right CRM inspector */}
      <aside className="hidden w-96 shrink-0 rounded-[24px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-bento)] xl:block">
        {content}
      </aside>

      {/* Mobile & tablet frosted bottom sheet */}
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
            className="relative z-10 max-h-[88vh] w-full max-w-xl overflow-y-auto rounded-t-[28px] border border-[var(--border-glass)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-glass)]"
          >
            {content}
          </motion.div>
        </div>
      </AnimatePresence>
    </>
  );
}
