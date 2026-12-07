"use client";

import React, { useRef, useState } from "react";
import { Download, Sparkles, Upload, X } from "lucide-react";
import { generateId } from "@/lib/utils";
import type { CrmFolder, CrmRecord } from "@/types/workspace";

interface CrmEnrichImportModalProps {
  open: boolean;
  defaultFolder: CrmFolder;
  existingRecords: CrmRecord[];
  onClose: () => void;
  onImportRecords: (newRecords: CrmRecord[]) => void;
}

export function CrmEnrichImportModal({
  open,
  defaultFolder,
  existingRecords,
  onClose,
  onImportRecords,
}: CrmEnrichImportModalProps) {
  const [tab, setTab] = useState<"enrich" | "csv">("enrich");
  const [rawText, setRawText] = useState("");
  const [enrichLoading, setEnrichLoading] = useState(false);
  const [previewRecord, setPreviewRecord] = useState<CrmRecord | null>(null);
  const [csvText, setCsvText] = useState(
    "Name,Company,Phone,Email,Property Type,Deal Value,Location\nKarthik Reddy,Deccan Landholdings,+91 98490 11223,karthik@deccan.example,Land & Plots,25000000,Hyderabad"
  );
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const handleEnrich = async () => {
    const trimmed = rawText.trim();
    if (!trimmed) return;
    setEnrichLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/crm/enrich", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rawText: trimmed, folder: defaultFolder }),
      });
      const json = await res.json();
      if (!res.ok || !json.record) {
        throw new Error(json.error ?? "Failed to enrich lead text.");
      }
      setPreviewRecord(json.record as CrmRecord);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Enrichment failed.");
    } finally {
      setEnrichLoading(false);
    }
  };

  const handleConfirmEnriched = () => {
    if (!previewRecord) return;
    onImportRecords([previewRecord]);
    setPreviewRecord(null);
    setRawText("");
    onClose();
  };

  const handleCsvImport = () => {
    setError(null);
    const lines = csvText
      .replace(/\r\n/g, "\n")
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length < 2) {
      setError("Provide a header row and at least 1 data row.");
      return;
    }

    const now = new Date().toISOString();
    const imported: CrmRecord[] = [];
    for (let i = 1; i < lines.length; i += 1) {
      const cols = lines[i].split(",").map((c) => c.trim());
      const name = cols[0];
      if (!name) continue;
      const numeric = Number((cols[5] ?? "").replace(/[^\d]/g, "")) || 0;
      imported.push({
        id: generateId("crm"),
        folder: defaultFolder,
        track: defaultFolder === "empire" ? "Builders & Owners" : "Quick Cashflow",
        kind: "contact",
        name,
        company: cols[1] ?? "",
        role: "Imported Lead",
        stage: "lead",
        priority: numeric >= 5_000_000 ? "high" : "medium",
        estimatedValue: numeric > 0 ? `₹${numeric.toLocaleString("en-IN")}` : cols[5] ?? "",
        dealValueNumeric: numeric,
        probability: 15,
        propertyType: cols[4] || "Land & Plots",
        followUpDate: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
        expectedCloseDate: "",
        siteVisitDate: "",
        assignedTo: "Owner",
        audienceSegment: "",
        industry: "Real Estate",
        persona: "",
        location: cols[6] ?? "",
        painPoints: "",
        pitchAngle: "",
        email: cols[3] ?? "",
        phone: cols[2] ?? "",
        whatsappNumber: (cols[2] ?? "").replace(/[^\d]/g, ""),
        website: "",
        socialHandle: "",
        notes: "Imported via CSV bulk importer",
        tags: ["CSV Import"],
        customFields: [],
        interactions: [],
        pinned: false,
        createdAt: now,
        updatedAt: now,
      });
    }

    if (imported.length === 0) {
      setError("No valid rows found.");
      return;
    }
    onImportRecords(imported);
    onClose();
  };

  const handleExportCsv = () => {
    const header = [
      "Name",
      "Company",
      "Role",
      "Folder",
      "Track",
      "Property Type",
      "Stage",
      "Deal Value INR",
      "Probability %",
      "Phone",
      "Email",
      "Location",
    ].join(",");
    const rows = existingRecords.map((r) =>
      [
        r.name,
        r.company,
        r.role,
        r.folder,
        r.track,
        r.propertyType,
        r.stage,
        r.dealValueNumeric,
        r.probability,
        r.phone,
        r.email,
        r.location,
      ]
        .map((v) => `"${String(v ?? "").replaceAll('"', '""')}"`)
        .join(",")
    );
    const blob = new Blob([[header, ...rows].join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "mango-crm-leads.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="AI Lead Enrichment and CSV Import"
    >
      <div
        onClick={onClose}
        className="fixed inset-0 bg-black/45 backdrop-blur-sm"
      />
      <div className="relative z-10 max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-xl">
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setTab("enrich")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                tab === "enrich"
                  ? "bg-[#1D1D1F] text-[#F5F5F7] dark:bg-[#F5F5F7] dark:text-[#0B0B0F]"
                  : "text-[var(--text-secondary)]"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5 text-[#FF9F0A]" aria-hidden="true" />
              <span>AI / Text Lead Enrich</span>
            </button>
            <button
              type="button"
              onClick={() => setTab("csv")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                tab === "csv"
                  ? "bg-[#1D1D1F] text-[#F5F5F7] dark:bg-[#F5F5F7] dark:text-[#0B0B0F]"
                  : "text-[var(--text-secondary)]"
              }`}
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>CSV Import / Export</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-subtle)] text-[var(--text-secondary)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {error && (
          <p className="mt-3 rounded-lg bg-[#FF375F]/10 px-3 py-2 text-xs text-[#FF375F]">
            {error}
          </p>
        )}

        {tab === "enrich" ? (
          <div className="mt-4 space-y-3">
            <p className="text-xs text-[var(--text-secondary)]">
              Paste any raw builder profile, property listing, WhatsApp intro, or LinkedIn snippet to auto-extract contact details, deal size, property type, and pitch angle.
            </p>
            <textarea
              rows={5}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder="e.g. Suresh Nair - Apex Infra Developers, Bengaluru. Launching 140 villa plots near Devanahalli (~6.5 Cr JV opportunity). Phone: +91 99001 44552, suresh@apexinfra.in"
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs text-[var(--text-primary)] focus:border-[#FF9F0A] focus:outline-none"
            />
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => void handleEnrich()}
                disabled={enrichLoading || !rawText.trim()}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#FF9F0A] px-4 text-xs font-semibold text-white disabled:opacity-50"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{enrichLoading ? "Extracting..." : "Auto-Enrich Lead"}</span>
              </button>
            </div>

            {previewRecord && (
              <div className="space-y-2 rounded-xl border border-[#FF9F0A]/40 bg-[var(--bg-canvas)] p-3.5 text-xs">
                <p className="font-semibold text-[#FF9F0A]">
                  Extracted Lead Preview
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <p><strong>Name:</strong> {previewRecord.name}</p>
                  <p><strong>Company:</strong> {previewRecord.company || "—"}</p>
                  <p><strong>Phone:</strong> {previewRecord.phone || "—"}</p>
                  <p><strong>Email:</strong> {previewRecord.email || "—"}</p>
                  <p><strong>Property Type:</strong> {previewRecord.propertyType}</p>
                  <p><strong>Est. Value:</strong> {previewRecord.estimatedValue || "—"}</p>
                </div>
                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    onClick={handleConfirmEnriched}
                    className="h-8 rounded-lg bg-[#30D158] px-3 text-xs font-semibold text-white"
                  >
                    Save to Mango CRM
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-[var(--text-secondary)]">
                Columns: Name, Company, Phone, Email, Property Type, Deal Value (INR), Location
              </p>
              <div className="flex gap-2">
                <input
                  ref={fileRef}
                  type="file"
                  accept=".csv,text/csv"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                      if (typeof reader.result === "string") setCsvText(reader.result);
                    };
                    reader.readAsText(file);
                  }}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2.5 text-xs font-medium text-[var(--text-primary)]"
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Load .CSV</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2.5 text-xs font-medium text-[var(--text-primary)]"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Export Current ({existingRecords.length})</span>
                </button>
              </div>
            </div>

            <textarea
              rows={6}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 font-mono text-xs text-[var(--text-primary)] focus:border-[#FF9F0A] focus:outline-none"
            />
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleCsvImport}
                className="h-9 rounded-lg bg-[#FF9F0A] px-4 text-xs font-semibold text-white"
              >
                Import CSV Rows
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
