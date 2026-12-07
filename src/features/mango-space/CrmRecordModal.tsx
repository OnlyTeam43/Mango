"use client";

import React, { useState } from "react";
import { Plus, Trash2, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { PillButton } from "@/components/ui/PillButton";
import { generateId } from "@/lib/utils";
import {
  CrmRecordSchema,
  type CrmCustomField,
  type CrmFolder,
  type CrmRecord,
  type CrmRecordKind,
  type CrmStage,
  type FocusTaskPriority,
} from "@/types/workspace";
import {
  CRM_FOLDERS,
  CRM_KINDS,
  CRM_PROPERTY_TYPES,
  CRM_STAGES,
  getStageMeta,
} from "./constants";

interface CrmRecordModalProps {
  open: boolean;
  defaultFolder: CrmFolder;
  editingRecord: CrmRecord | null;
  onClose: () => void;
  onSave: (record: CrmRecord) => void;
}

type ModalTab = "basics" | "audience" | "notes";

function CrmRecordForm({
  defaultFolder,
  editingRecord,
  onClose,
  onSave,
}: Omit<CrmRecordModalProps, "open">) {
  const [tab, setTab] = useState<ModalTab>("basics");
  const [folder, setFolder] = useState<CrmFolder>(
    editingRecord?.folder ?? defaultFolder
  );
  const [track, setTrack] = useState<string>(
    editingRecord?.track ??
      (defaultFolder === "empire" ? "Builders & Owners" : "Web App / Vibecoding")
  );
  const [kind, setKind] = useState<CrmRecordKind>(
    editingRecord?.kind ?? "contact"
  );
  const [name, setName] = useState(editingRecord?.name ?? "");
  const [company, setCompany] = useState(editingRecord?.company ?? "");
  const [role, setRole] = useState(editingRecord?.role ?? "");
  const [stage, setStage] = useState<CrmStage>(editingRecord?.stage ?? "lead");
  const [priority, setPriority] = useState<FocusTaskPriority>(
    editingRecord?.priority ?? "medium"
  );
  const [estimatedValue, setEstimatedValue] = useState(
    editingRecord?.estimatedValue ?? ""
  );
  const [dealValueNumeric, setDealValueNumeric] = useState<string>(
    editingRecord?.dealValueNumeric ? String(editingRecord.dealValueNumeric) : ""
  );
  const [probability, setProbability] = useState<number>(
    editingRecord?.probability ?? getStageMeta(editingRecord?.stage ?? "lead").defaultProbability
  );
  const [propertyType, setPropertyType] = useState<string>(
    editingRecord?.propertyType ?? CRM_PROPERTY_TYPES[0]
  );
  const [followUpDate, setFollowUpDate] = useState(
    editingRecord?.followUpDate ?? ""
  );
  const [siteVisitDate, setSiteVisitDate] = useState(
    editingRecord?.siteVisitDate ?? ""
  );
  const [assignedTo, setAssignedTo] = useState(
    editingRecord?.assignedTo ?? "Owner"
  );

  // Target Audience & Contact
  const [audienceSegment, setAudienceSegment] = useState(
    editingRecord?.audienceSegment ?? ""
  );
  const [industry, setIndustry] = useState(editingRecord?.industry ?? "");
  const [persona, setPersona] = useState(editingRecord?.persona ?? "");
  const [location, setLocation] = useState(editingRecord?.location ?? "");
  const [painPoints, setPainPoints] = useState(editingRecord?.painPoints ?? "");
  const [pitchAngle, setPitchAngle] = useState(editingRecord?.pitchAngle ?? "");
  const [email, setEmail] = useState(editingRecord?.email ?? "");
  const [phone, setPhone] = useState(editingRecord?.phone ?? "");
  const [whatsappNumber, setWhatsappNumber] = useState(
    editingRecord?.whatsappNumber ?? ""
  );
  const [website, setWebsite] = useState(editingRecord?.website ?? "");
  const [socialHandle, setSocialHandle] = useState(
    editingRecord?.socialHandle ?? ""
  );

  // Notes & Custom Fields
  const [notes, setNotes] = useState(editingRecord?.notes ?? "");
  const [tagsInput, setTagsInput] = useState(
    editingRecord ? editingRecord.tags.join(", ") : ""
  );
  const [customFields, setCustomFields] = useState<CrmCustomField[]>(
    editingRecord?.customFields ?? []
  );
  const [error, setError] = useState<string | null>(null);

  const folderMeta = CRM_FOLDERS.find((f) => f.id === folder) ?? CRM_FOLDERS[0];

  const handleFolderSwitch = (nextFolder: CrmFolder) => {
    setFolder(nextFolder);
    const meta = CRM_FOLDERS.find((f) => f.id === nextFolder) ?? CRM_FOLDERS[0];
    if (!meta.tracks.includes(track)) {
      setTrack(meta.tracks[0]);
    }
  };

  const addCustomField = () => {
    setCustomFields((prev) => [
      ...prev,
      {
        id: generateId("cf"),
        label: "",
        value: "",
      },
    ]);
  };

  const updateCustomField = (
    id: string,
    patch: Partial<CrmCustomField>
  ) => {
    setCustomFields((prev) =>
      prev.map((cf) => (cf.id === id ? { ...cf, ...patch } : cf))
    );
  };

  const removeCustomField = (id: string) => {
    setCustomFields((prev) => prev.filter((cf) => cf.id !== id));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const now = new Date().toISOString();
    const cleanedCustom = customFields
      .map((cf) => ({
        ...cf,
        label: cf.label.trim(),
        value: cf.value.trim(),
      }))
      .filter((cf) => cf.label.length > 0);

    const tags = tagsInput
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 8);

    const numericVal = Math.max(0, Number(dealValueNumeric.replace(/[^\d]/g, "")) || 0);
    const candidate = {
      id: editingRecord?.id ?? generateId("crm"),
      folder,
      track: track.trim() || folderMeta.tracks[0],
      kind,
      name: name.trim(),
      company: company.trim(),
      role: role.trim(),
      stage,
      priority,
      estimatedValue: estimatedValue.trim(),
      dealValueNumeric: numericVal,
      probability: Math.min(100, Math.max(0, Number(probability) || 0)),
      propertyType: propertyType.trim() || "Land & Plots",
      followUpDate: followUpDate.trim(),
      siteVisitDate: siteVisitDate.trim(),
      expectedCloseDate: editingRecord?.expectedCloseDate ?? "",
      assignedTo: assignedTo.trim() || "Owner",
      audienceSegment: audienceSegment.trim(),
      industry: industry.trim(),
      persona: persona.trim(),
      location: location.trim(),
      painPoints: painPoints.trim(),
      pitchAngle: pitchAngle.trim(),
      email: email.trim(),
      phone: phone.trim(),
      whatsappNumber:
        whatsappNumber.trim() || phone.replace(/[^\d]/g, ""),
      website: website.trim(),
      socialHandle: socialHandle.trim(),
      notes: notes.trim(),
      tags,
      customFields: cleanedCustom,
      interactions: editingRecord?.interactions ?? [],
      pinned: editingRecord?.pinned ?? false,
      createdAt: editingRecord?.createdAt ?? now,
      updatedAt: now,
    };

    const parsed = CrmRecordSchema.safeParse(candidate);
    if (!parsed.success) {
      setError(
        parsed.error.issues[0]?.message ?? "Please fill in the required fields."
      );
      return;
    }

    onSave(parsed.data);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center p-3 sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="crm-modal-title"
    >
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 bg-black/50 backdrop-blur-md"
      />

      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 12, scale: 0.97 }}
        transition={{ type: "spring", stiffness: 360, damping: 30 }}
        className="relative z-10 flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-[28px] border border-[var(--border-glass)] bg-[var(--bg-surface)] shadow-[var(--shadow-glass)]"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-6 py-4">
          <div>
            <h2
              id="crm-modal-title"
              className="text-xl font-semibold tracking-tight text-[var(--text-primary)]"
            >
              {editingRecord ? "Edit Mango Space Record" : "Create in Mango Space"}
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Add a person, target audience, or deal to your CRM
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Clean 3-tab switcher */}
        <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60 px-6 py-2.5">
          <div className="flex gap-1.5">
            {(
              [
                { id: "basics", label: "1. Basics & Folder" },
                { id: "audience", label: "2. Audience & Contact" },
                { id: "notes", label: "3. Notes & Custom" },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                  tab === item.id
                    ? "bg-[#1D1D1F] text-[#F5F5F7] dark:bg-[#F5F5F7] dark:text-[#0B0B0F]"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex-1 space-y-4 overflow-y-auto px-6 py-5"
        >
          {tab === "basics" && (
            <>
              {/* Dual Folder Selector */}
              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] uppercase">
                  Folder Pillar
                </label>
                <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {CRM_FOLDERS.map((item) => {
                    const active = folder === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleFolderSwitch(item.id)}
                        className={`rounded-2xl border p-3.5 text-left transition ${
                          active
                            ? "border-[#FF9F0A] bg-[#FF9F0A]/10"
                            : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:border-[var(--border-strong)]"
                        }`}
                      >
                        <p className="text-sm font-semibold text-[var(--text-primary)]">
                          {item.title}
                        </p>
                        <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                          {item.subtitle}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Track & Type */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)]">
                    Category / Track
                  </label>
                  <select
                    value={track}
                    onChange={(e) => setTrack(e.target.value)}
                    className="mt-1.5 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5 text-sm text-[var(--text-primary)]"
                  >
                    {folderMeta.tracks.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)]">
                    Record Type
                  </label>
                  <select
                    value={kind}
                    onChange={(e) => setKind(e.target.value as CrmRecordKind)}
                    className="mt-1.5 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5 text-sm text-[var(--text-primary)]"
                  >
                    {CRM_KINDS.map((k) => (
                      <option key={k.id} value={k.id}>
                        {k.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Core Identity */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)]">
                    Name / Audience Title *
                  </label>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Rajesh Patel or SaaS Founders"
                    className="mt-1.5 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5 text-sm text-[var(--text-primary)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)]">
                    Company / Channel / Org
                  </label>
                  <input
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    placeholder="e.g. Apex Builders"
                    className="mt-1.5 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5 text-sm text-[var(--text-primary)]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)]">
                    Role / Title
                  </label>
                  <input
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    placeholder="Owner, Creator..."
                    className="mt-1.5 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5 text-sm text-[var(--text-primary)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)]">
                    Pipeline Stage
                  </label>
                  <select
                    value={stage}
                    onChange={(e) => {
                      const nextStage = e.target.value as CrmStage;
                      setStage(nextStage);
                      setProbability(getStageMeta(nextStage).defaultProbability);
                    }}
                    className="mt-1.5 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5 text-sm text-[var(--text-primary)]"
                  >
                    {CRM_STAGES.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)]">
                    Priority
                  </label>
                  <select
                    value={priority}
                    onChange={(e) =>
                      setPriority(e.target.value as FocusTaskPriority)
                    }
                    className="mt-1.5 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5 text-sm text-[var(--text-primary)]"
                  >
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)]">
                    Property / Vertical Type
                  </label>
                  <select
                    value={propertyType}
                    onChange={(e) => setPropertyType(e.target.value)}
                    className="mt-1.5 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5 text-sm text-[var(--text-primary)]"
                  >
                    {CRM_PROPERTY_TYPES.map((pt) => (
                      <option key={pt} value={pt}>
                        {pt}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)]">
                    Deal Value (INR ₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={dealValueNumeric}
                    onChange={(e) => setDealValueNumeric(e.target.value)}
                    placeholder="e.g. 25000000"
                    className="mt-1.5 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5 text-sm text-[var(--text-primary)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)]">
                    Win Probability (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={probability}
                    onChange={(e) => setProbability(Number(e.target.value) || 0)}
                    className="mt-1.5 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5 text-sm text-[var(--text-primary)]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)]">
                    Display Value Label
                  </label>
                  <input
                    value={estimatedValue}
                    onChange={(e) => setEstimatedValue(e.target.value)}
                    placeholder="e.g. ₹2.5 Cr JV or ₹1.5L Retainer"
                    className="mt-1.5 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5 text-sm text-[var(--text-primary)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)]">
                    Assigned Owner / Broker
                  </label>
                  <input
                    value={assignedTo}
                    onChange={(e) => setAssignedTo(e.target.value)}
                    placeholder="Owner or team member"
                    className="mt-1.5 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5 text-sm text-[var(--text-primary)]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)]">
                    Next Follow-Up Date
                  </label>
                  <input
                    type="date"
                    value={followUpDate}
                    onChange={(e) => setFollowUpDate(e.target.value)}
                    className="mt-1.5 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2.5 text-sm text-[var(--text-primary)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)]">
                    Site Visit Date
                  </label>
                  <input
                    type="date"
                    value={siteVisitDate}
                    onChange={(e) => setSiteVisitDate(e.target.value)}
                    className="mt-1.5 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2.5 text-sm text-[var(--text-primary)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)]">
                    WhatsApp Number
                  </label>
                  <input
                    value={whatsappNumber}
                    onChange={(e) => setWhatsappNumber(e.target.value)}
                    placeholder="9198..."
                    className="mt-1.5 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2.5 text-sm text-[var(--text-primary)]"
                  />
                </div>
              </div>
            </>
          )}

          {tab === "audience" && (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)]">
                    Target Audience Segment
                  </label>
                  <input
                    value={audienceSegment}
                    onChange={(e) => setAudienceSegment(e.target.value)}
                    placeholder="e.g. Tier-1 Real Estate Builders"
                    className="mt-1.5 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5 text-sm text-[var(--text-primary)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)]">
                    Industry / Niche
                  </label>
                  <input
                    value={industry}
                    onChange={(e) => setIndustry(e.target.value)}
                    placeholder="e.g. Real Estate, SaaS, YouTube"
                    className="mt-1.5 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5 text-sm text-[var(--text-primary)]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)]">
                    Persona / Decision Maker
                  </label>
                  <input
                    value={persona}
                    onChange={(e) => setPersona(e.target.value)}
                    placeholder="Who they are & what they care about"
                    className="mt-1.5 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5 text-sm text-[var(--text-primary)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)]">
                    Location / Market
                  </label>
                  <input
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="e.g. Bengaluru / Remote"
                    className="mt-1.5 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5 text-sm text-[var(--text-primary)]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)]">
                  Their Pain Points / Needs
                </label>
                <textarea
                  rows={2}
                  value={painPoints}
                  onChange={(e) => setPainPoints(e.target.value)}
                  placeholder="What bottleneck or goal do they have?"
                  className="mt-1.5 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5 text-sm text-[var(--text-primary)]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)]">
                  My Pitch / Value Angle
                </label>
                <textarea
                  rows={2}
                  value={pitchAngle}
                  onChange={(e) => setPitchAngle(e.target.value)}
                  placeholder="How you can help, collaborate, or learn from them..."
                  className="mt-1.5 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5 text-sm text-[var(--text-primary)]"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 border-t border-[var(--border-subtle)] pt-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)]">
                    Email
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@company.com"
                    className="mt-1.5 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5 text-sm text-[var(--text-primary)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)]">
                    Phone / WhatsApp
                  </label>
                  <input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 ..."
                    className="mt-1.5 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5 text-sm text-[var(--text-primary)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)]">
                    Website
                  </label>
                  <input
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                    placeholder="https://..."
                    className="mt-1.5 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5 text-sm text-[var(--text-primary)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)]">
                    Socials (LinkedIn / YouTube / X)
                  </label>
                  <input
                    value={socialHandle}
                    onChange={(e) => setSocialHandle(e.target.value)}
                    placeholder="@handle or profile URL"
                    className="mt-1.5 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5 text-sm text-[var(--text-primary)]"
                  />
                </div>
              </div>
            </>
          )}

          {tab === "notes" && (
            <>
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)]">
                  Strategy &amp; Research Notes
                </label>
                <textarea
                  rows={4}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Key takeaways, next steps, script hooks, or deal notes..."
                  className="mt-1.5 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5 text-sm text-[var(--text-primary)]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)]">
                  Tags (comma-separated)
                </label>
                <input
                  value={tagsInput}
                  onChange={(e) => setTagsInput(e.target.value)}
                  placeholder="Builder, High Ticket, YouTube, MVP"
                  className="mt-1.5 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5 text-sm text-[var(--text-primary)]"
                />
              </div>

              <div className="border-t border-[var(--border-subtle)] pt-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-[var(--text-secondary)] uppercase">
                    Custom CRM Fields
                  </label>
                  <PillButton
                    variant="glass"
                    size="sm"
                    onClick={addCustomField}
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Add Field</span>
                  </PillButton>
                </div>

                {customFields.length === 0 ? (
                  <p className="mt-2 text-xs text-[var(--text-secondary)]">
                    Add any extra info—like Channel Subscribers, Property Size,
                    Budget, or Tech Stack.
                  </p>
                ) : (
                  <div className="mt-2.5 space-y-2">
                    {customFields.map((cf) => (
                      <div key={cf.id} className="flex items-center gap-2">
                        <input
                          value={cf.label}
                          onChange={(e) =>
                            updateCustomField(cf.id, { label: e.target.value })
                          }
                          placeholder="Field name"
                          className="w-2/5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-primary)]"
                        />
                        <input
                          value={cf.value}
                          onChange={(e) =>
                            updateCustomField(cf.id, { value: e.target.value })
                          }
                          placeholder="Value"
                          className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-primary)]"
                        />
                        <button
                          type="button"
                          onClick={() => removeCustomField(cf.id)}
                          aria-label="Remove custom field"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[#FF375F]/10 hover:text-[#FF375F]"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}

          {error && (
            <p className="rounded-xl bg-[#FF375F]/10 px-3 py-2 text-xs font-medium text-[#FF375F]">
              {error}
            </p>
          )}

          {/* Footer inside form */}
          <div className="flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-4">
            <div className="text-xs text-[var(--text-secondary)]">
              {tab === "basics"
                ? "Step 1 of 3 · Optional tabs for deeper CRM info"
                : tab === "audience"
                ? "Target Audience & Contact Details"
                : "Notes & Custom Fields"}
            </div>
            <div className="flex items-center gap-2">
              <PillButton variant="ghost" size="md" onClick={onClose}>
                Cancel
              </PillButton>
              <PillButton type="submit" variant="mango" size="md">
                {editingRecord ? "Save Record" : "Create Record"}
              </PillButton>
            </div>
          </div>
        </form>
      </motion.div>
    </div>
  );
}

export function CrmRecordModal({
  open,
  defaultFolder,
  editingRecord,
  onClose,
  onSave,
}: CrmRecordModalProps) {
  return (
    <AnimatePresence>
      {open && (
        <CrmRecordForm
          key={editingRecord?.id ?? `new-${defaultFolder}`}
          defaultFolder={defaultFolder}
          editingRecord={editingRecord}
          onClose={onClose}
          onSave={onSave}
        />
      )}
    </AnimatePresence>
  );
}
