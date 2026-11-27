"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Download,
  ExternalLink,
  Eye,
  FileCode2,
  FileText,
  FolderOpen,
  Image as ImageIcon,
  Link2,
  Plus,
  Search,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import { GlassCard } from "@/components/ui/GlassCard";
import { PillButton } from "@/components/ui/PillButton";
import { generateId } from "@/lib/utils";
import type {
  CalendarEvent,
  CalendarEventCategory,
  CrmRecord,
  SharedFileCategory,
  SharedFileItem,
} from "@/types/workspace";

interface CalendarFilesViewProps {
  events: CalendarEvent[];
  files: SharedFileItem[];
  crmRecords: CrmRecord[];
  onChangeEvents: (next: CalendarEvent[]) => void;
  onChangeFiles: (next: SharedFileItem[]) => void;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

const CATEGORY_COLORS: Record<CalendarEventCategory, string> = {
  meeting: "#FF9F0A",
  deadline: "#FF375F",
  shoot: "#AF52DE",
  "follow-up": "#34C759",
};

const FILE_CATEGORIES: readonly ("All" | SharedFileCategory)[] = [
  "All",
  "Docs",
  "Scripts",
  "Contracts",
  "Images",
  "Other",
];

function toDateKey(year: number, monthIndex: number, day: number): string {
  const m = String(monthIndex + 1).padStart(2, "0");
  const d = String(day).padStart(2, "0");
  return `${year}-${m}-${d}`;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function inferCategory(name: string, mime: string): SharedFileCategory {
  if (mime.startsWith("image/")) return "Images";
  const lower = name.toLowerCase();
  if (lower.includes("contract") || lower.includes("jv") || lower.includes("agreement")) {
    return "Contracts";
  }
  if (lower.includes("script") || lower.endsWith(".md")) {
    return "Scripts";
  }
  if (
    mime.includes("pdf") ||
    mime.includes("text") ||
    lower.endsWith(".doc") ||
    lower.endsWith(".docx") ||
    lower.endsWith(".txt")
  ) {
    return "Docs";
  }
  return "Other";
}

function renderFileIcon(category: SharedFileCategory) {
  switch (category) {
    case "Images":
      return <ImageIcon className="h-4 w-4 text-[#FF375F]" aria-hidden="true" />;
    case "Scripts":
      return <FileCode2 className="h-4 w-4 text-[#AF52DE]" aria-hidden="true" />;
    case "Contracts":
      return <FolderOpen className="h-4 w-4 text-[#FF9F0A]" aria-hidden="true" />;
    default:
      return <FileText className="h-4 w-4 text-[#FF6B4A]" aria-hidden="true" />;
  }
}

export function CalendarFilesView({
  events,
  files,
  crmRecords,
  onChangeEvents,
  onChangeFiles,
}: CalendarFilesViewProps) {
  const today = useMemo(() => new Date(), []);
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [selectedDate, setSelectedDate] = useState(
    toDateKey(today.getFullYear(), today.getMonth(), today.getDate())
  );
  const [tab, setTab] = useState<"all" | "calendar" | "files">("all");

  // New event form state
  const [eventTitle, setEventTitle] = useState("");
  const [eventDate, setEventDate] = useState(
    toDateKey(today.getFullYear(), today.getMonth(), today.getDate())
  );
  const [eventTime, setEventTime] = useState("10:00");
  const [eventCategory, setEventCategory] =
    useState<CalendarEventCategory>("meeting");
  const [eventFolder, setEventFolder] = useState<
    "general" | "empire" | "cashflow"
  >("general");
  const [eventNotes, setEventNotes] = useState("");
  const [showEventComposer, setShowEventComposer] = useState(false);

  // Files state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [fileQuery, setFileQuery] = useState("");
  const [fileCategoryFilter, setFileCategoryFilter] = useState<
    "All" | SharedFileCategory
  >("All");
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [previewFile, setPreviewFile] = useState<SharedFileItem | null>(null);
  const [linkTitle, setLinkTitle] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [linkCategory, setLinkCategory] = useState<SharedFileCategory>("Docs");
  const [showLinkForm, setShowLinkForm] = useState(false);

  // Merge manual events + CRM follow-up dates formatted YYYY-MM-DD
  const crmFollowUps = useMemo(() => {
    return crmRecords
      .filter((r) => /^\d{4}-\d{2}-\d{2}$/.test(r.followUpDate.trim()))
      .map((r) => ({
        id: `crm-fu-${r.id}`,
        title: `Follow-up: ${r.name}`,
        date: r.followUpDate.trim(),
        time: "CRM",
        category: "follow-up" as const,
        folder: r.folder,
        notes: `${r.track}${r.company ? ` · ${r.company}` : ""}`,
        completed: r.stage === "won",
        isCrm: true,
      }));
  }, [crmRecords]);

  const calendarDays = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1).getDay();
    const totalDays = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: (number | null)[] = [];
    for (let i = 0; i < firstDay; i += 1) cells.push(null);
    for (let d = 1; d <= totalDays; d += 1) cells.push(d);
    while (cells.length % 7 !== 0) cells.push(null);
    return cells;
  }, [viewYear, viewMonth]);

  const monthLabel = useMemo(() => {
    return new Date(viewYear, viewMonth, 1).toLocaleDateString("en-US", {
      month: "long",
      year: "numeric",
    });
  }, [viewYear, viewMonth]);

  const eventsByDate = useMemo(() => {
    const map = new Map<
      string,
      Array<{
        id: string;
        title: string;
        time: string;
        category: CalendarEventCategory;
        folder: "general" | "empire" | "cashflow";
        notes: string;
        completed: boolean;
        isCrm?: boolean;
      }>
    >();
    for (const evt of events) {
      const list = map.get(evt.date) ?? [];
      list.push(evt);
      map.set(evt.date, list);
    }
    for (const fu of crmFollowUps) {
      const list = map.get(fu.date) ?? [];
      list.push(fu);
      map.set(fu.date, list);
    }
    return map;
  }, [events, crmFollowUps]);

  const selectedDayItems = eventsByDate.get(selectedDate) ?? [];

  const upcomingEvents = useMemo(() => {
    return [...events, ...crmFollowUps]
      .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`))
      .slice(0, 8);
  }, [events, crmFollowUps]);

  const filteredFiles = useMemo(() => {
    const q = fileQuery.trim().toLowerCase();
    return files.filter((file) => {
      if (fileCategoryFilter !== "All" && file.category !== fileCategoryFilter) {
        return false;
      }
      if (!q) return true;
      return `${file.name} ${file.category} ${file.notes} ${file.folder}`
        .toLowerCase()
        .includes(q);
    });
  }, [files, fileQuery, fileCategoryFilter]);

  const shiftMonth = (delta: number) => {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  const handleAddEvent = (e: React.FormEvent) => {
    e.preventDefault();
    const title = eventTitle.trim();
    if (!title || !/^\d{4}-\d{2}-\d{2}$/.test(eventDate)) return;
    const created: CalendarEvent = {
      id: generateId("evt"),
      title,
      date: eventDate,
      time: eventTime || "10:00",
      category: eventCategory,
      folder: eventFolder,
      notes: eventNotes.trim(),
      completed: false,
      createdAt: new Date().toISOString(),
    };
    onChangeEvents([created, ...events]);
    setSelectedDate(eventDate);
    setEventTitle("");
    setEventNotes("");
    setShowEventComposer(false);
  };

  const toggleEventCompleted = (id: string) => {
    onChangeEvents(
      events.map((evt) =>
        evt.id === id ? { ...evt, completed: !evt.completed } : evt
      )
    );
  };

  const deleteEvent = (id: string) => {
    onChangeEvents(events.filter((evt) => evt.id !== id));
  };

  const handleFileUpload = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setUploadError(null);

    Array.from(fileList).forEach((rawFile) => {
      if (rawFile.size > 1.5 * 1024 * 1024) {
        setUploadError(
          `${rawFile.name} exceeds 1.5 MB browser local storage limit. Add a cloud link instead or choose a smaller file.`
        );
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const result = typeof reader.result === "string" ? reader.result : undefined;
        const nextItem: SharedFileItem = {
          id: generateId("file"),
          name: rawFile.name,
          category: inferCategory(rawFile.name, rawFile.type),
          mimeType: rawFile.type || "application/octet-stream",
          sizeLabel: formatBytes(rawFile.size),
          dataUrl: result,
          folder: "general",
          notes: "Uploaded to Mango Shared Files",
          createdAt: new Date().toISOString(),
        };
        onChangeFiles([nextItem, ...files]);
      };
      reader.readAsDataURL(rawFile);
    });
  };

  const handleAddExternalLink = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = linkTitle.trim();
    const cleanUrl = linkUrl.trim();
    if (!cleanName || !cleanUrl) return;
    const item: SharedFileItem = {
      id: generateId("file"),
      name: cleanName,
      category: linkCategory,
      mimeType: "text/uri-list",
      sizeLabel: "Link",
      externalUrl: /^https?:\/\//i.test(cleanUrl)
        ? cleanUrl
        : `https://${cleanUrl}`,
      folder: "general",
      notes: "Linked external deck / resource",
      createdAt: new Date().toISOString(),
    };
    onChangeFiles([item, ...files]);
    setLinkTitle("");
    setLinkUrl("");
    setShowLinkForm(false);
  };

  const deleteFile = (id: string) => {
    onChangeFiles(files.filter((f) => f.id !== id));
    if (previewFile?.id === id) setPreviewFile(null);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.03em] text-[var(--text-primary)] sm:text-4xl">
            Calendar &amp; Files
          </h1>
          <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
            Schedule sprints and shoots, track CRM follow-ups, and keep shared decks and contracts in one vault.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1">
            {(
              [
                { id: "all", label: "All" },
                { id: "calendar", label: "Calendar" },
                { id: "files", label: "Files Vault" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTab(opt.id)}
                className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                  tab === opt.id
                    ? "bg-[#1D1D1F] text-[#F5F5F7] dark:bg-[#F5F5F7] dark:text-[#0B0B0F]"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <PillButton
            variant="mango"
            size="sm"
            onClick={() => {
              setEventDate(selectedDate);
              setShowEventComposer((prev) => !prev);
            }}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            New Event
          </PillButton>
        </div>
      </div>

      {/* Add Event Composer */}
      {showEventComposer && (
        <GlassCard variant="elevated" radius="lg" padding="md">
          <form onSubmit={handleAddEvent} className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-[var(--text-primary)]">
                Add Calendar Event
              </p>
              <button
                type="button"
                onClick={() => setShowEventComposer(false)}
                aria-label="Close event composer"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--text-secondary)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <input
                value={eventTitle}
                onChange={(e) => setEventTitle(e.target.value)}
                placeholder="Event title (e.g. Investor Pitch)"
                required
                className="h-10 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-primary)] focus:border-[#FF9F0A] focus:outline-none sm:col-span-2"
              />
              <input
                type="date"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                required
                className="h-10 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-primary)] focus:border-[#FF9F0A] focus:outline-none"
              />
              <input
                type="time"
                value={eventTime}
                onChange={(e) => setEventTime(e.target.value)}
                className="h-10 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-primary)] focus:border-[#FF9F0A] focus:outline-none"
              />
              <select
                value={eventCategory}
                onChange={(e) =>
                  setEventCategory(e.target.value as CalendarEventCategory)
                }
                className="h-10 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-primary)] focus:border-[#FF9F0A] focus:outline-none"
              >
                <option value="meeting">Meeting</option>
                <option value="shoot">Content / Shoot</option>
                <option value="follow-up">Follow-up</option>
                <option value="deadline">Deadline</option>
              </select>
              <select
                value={eventFolder}
                onChange={(e) =>
                  setEventFolder(
                    e.target.value as "general" | "empire" | "cashflow"
                  )
                }
                className="h-10 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-primary)] focus:border-[#FF9F0A] focus:outline-none"
              >
                <option value="general">General</option>
                <option value="empire">Long-Term · Empire</option>
                <option value="cashflow">Short-Term · Freedom</option>
              </select>
              <input
                value={eventNotes}
                onChange={(e) => setEventNotes(e.target.value)}
                placeholder="Optional notes or location"
                className="h-10 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-primary)] focus:border-[#FF9F0A] focus:outline-none sm:col-span-2"
              />
            </div>

            <div className="flex justify-end gap-2">
              <PillButton
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowEventComposer(false)}
              >
                Cancel
              </PillButton>
              <PillButton type="submit" variant="mango" size="sm">
                Save Event
              </PillButton>
            </div>
          </form>
        </GlassCard>
      )}

      {/* Calendar Section */}
      {tab !== "files" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <GlassCard
            variant="elevated"
            radius="xl"
            padding="md"
            className="lg:col-span-7"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CalendarIcon
                  className="h-4 w-4 text-[#FF9F0A]"
                  aria-hidden="true"
                />
                <h2 className="text-base font-semibold text-[var(--text-primary)] sm:text-lg">
                  {monthLabel}
                </h2>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => shiftMonth(-1)}
                  aria-label="Previous month"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setViewYear(today.getFullYear());
                    setViewMonth(today.getMonth());
                    setSelectedDate(
                      toDateKey(
                        today.getFullYear(),
                        today.getMonth(),
                        today.getDate()
                      )
                    );
                  }}
                  className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1 text-xs font-medium text-[var(--text-primary)]"
                >
                  Today
                </button>
                <button
                  type="button"
                  onClick={() => shiftMonth(1)}
                  aria-label="Next month"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-[var(--text-secondary)]">
              {WEEKDAYS.map((day) => (
                <div key={day} className="py-1">
                  {day}
                </div>
              ))}
            </div>

            <div className="mt-1 grid grid-cols-7 gap-1.5">
              {calendarDays.map((day, idx) => {
                if (day === null) {
                  return <div key={`empty-${idx}`} className="h-12 sm:h-14" />;
                }
                const key = toDateKey(viewYear, viewMonth, day);
                const dayItems = eventsByDate.get(key) ?? [];
                const isSelected = key === selectedDate;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSelectedDate(key)}
                    className={`flex h-12 flex-col items-center justify-between rounded-xl border p-1.5 text-xs transition sm:h-14 ${
                      isSelected
                        ? "border-[#FF9F0A] bg-[#FF9F0A]/12 text-[var(--text-primary)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:border-[var(--border-strong)]"
                    }`}
                  >
                    <span className="font-semibold tabular-nums">{day}</span>
                    {dayItems.length > 0 && (
                      <span className="flex items-center gap-0.5">
                        {dayItems.slice(0, 3).map((item) => (
                          <span
                            key={item.id}
                            className="h-1.5 w-1.5 rounded-full"
                            style={{
                              backgroundColor: CATEGORY_COLORS[item.category],
                            }}
                          />
                        ))}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </GlassCard>

          <GlassCard
            variant="elevated"
            radius="xl"
            padding="md"
            className="flex flex-col justify-between gap-4 lg:col-span-5"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#FF9F0A]">
                    Selected Date
                  </p>
                  <h3 className="text-base font-semibold text-[var(--text-primary)]">
                    {selectedDate}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEventDate(selectedDate);
                    setShowEventComposer(true);
                  }}
                  className="inline-flex items-center gap-1 rounded-full bg-[#FF9F0A]/15 px-3 py-1 text-xs font-semibold text-[#FF9F0A]"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add on {selectedDate}
                </button>
              </div>

              <div className="mt-3 space-y-2">
                {selectedDayItems.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-[var(--border-subtle)] p-4 text-center text-xs text-[var(--text-secondary)]">
                    No events scheduled on {selectedDate}.
                  </p>
                ) : (
                  selectedDayItems.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-start justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2.5"
                    >
                      <div className="flex min-w-0 items-start gap-2.5">
                        {item.isCrm ? (
                          <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-[#34C759]" />
                        ) : (
                          <button
                            type="button"
                            onClick={() => toggleEventCompleted(item.id)}
                            aria-label={`Toggle ${item.title}`}
                            className="mt-0.5 shrink-0 text-[#FF9F0A]"
                          >
                            {item.completed ? (
                              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                            ) : (
                              <Circle className="h-4 w-4" aria-hidden="true" />
                            )}
                          </button>
                        )}
                        <div className="min-w-0">
                          <p
                            className={`break-words text-sm font-medium ${
                              item.completed
                                ? "text-[var(--text-secondary)] line-through"
                                : "text-[var(--text-primary)]"
                            }`}
                          >
                            {item.title}
                          </p>
                          <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                            {item.time} · {item.category}
                            {item.notes ? ` · ${item.notes}` : ""}
                          </p>
                        </div>
                      </div>
                      {!item.isCrm && (
                        <button
                          type="button"
                          onClick={() => deleteEvent(item.id)}
                          aria-label={`Delete ${item.title}`}
                          className="shrink-0 text-[var(--text-secondary)] hover:text-[#FF375F]"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="border-t border-[var(--border-subtle)] pt-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                Upcoming Agenda ({upcomingEvents.length})
              </p>
              <div className="mt-2 max-h-40 space-y-1.5 overflow-y-auto pr-1">
                {upcomingEvents.map((evt) => (
                  <button
                    key={evt.id}
                    type="button"
                    onClick={() => setSelectedDate(evt.date)}
                    className="flex w-full items-center justify-between rounded-lg bg-[var(--bg-canvas)] px-2.5 py-1.5 text-left text-xs transition hover:border-[#FF9F0A]"
                  >
                    <span className="truncate font-medium text-[var(--text-primary)]">
                      {evt.title}
                    </span>
                    <span className="ml-2 shrink-0 tabular-nums text-[11px] text-[var(--text-secondary)]">
                      {evt.date}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </GlassCard>
        </div>
      )}

      {/* Shared Files Vault Section */}
      {tab !== "calendar" && (
        <GlassCard variant="elevated" radius="xl" padding="md">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-lg font-semibold text-[var(--text-primary)]">
                Shared Files Vault
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Upload local decks, images, contracts, or link cloud resources.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                multiple
                onChange={(e) => handleFileUpload(e.target.files)}
                className="hidden"
              />
              <PillButton
                variant="outline"
                size="sm"
                onClick={() => setShowLinkForm((p) => !p)}
              >
                <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                Add Link
              </PillButton>
              <PillButton
                variant="mango"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
              >
                <UploadCloud className="h-3.5 w-3.5" aria-hidden="true" />
                Upload File
              </PillButton>
            </div>
          </div>

          {uploadError && (
            <p className="mt-3 rounded-xl border border-[#FF375F]/40 bg-[#FF375F]/10 px-3 py-2 text-xs text-[#FF375F]">
              {uploadError}
            </p>
          )}

          {showLinkForm && (
            <form
              onSubmit={handleAddExternalLink}
              className="mt-3 grid grid-cols-1 gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 sm:grid-cols-4"
            >
              <input
                value={linkTitle}
                onChange={(e) => setLinkTitle(e.target.value)}
                placeholder="Document / Deck name"
                required
                className="h-9 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs text-[var(--text-primary)] focus:outline-none"
              />
              <input
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                placeholder="https://..."
                required
                className="h-9 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs text-[var(--text-primary)] focus:outline-none sm:col-span-2"
              />
              <div className="flex items-center gap-2">
                <select
                  value={linkCategory}
                  onChange={(e) =>
                    setLinkCategory(e.target.value as SharedFileCategory)
                  }
                  className="h-9 flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-xs text-[var(--text-primary)]"
                >
                  {FILE_CATEGORIES.filter((c) => c !== "All").map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
                <PillButton type="submit" variant="mango" size="sm">
                  Save
                </PillButton>
              </div>
            </form>
          )}

          <div className="mt-4 flex flex-col justify-between gap-2.5 sm:flex-row sm:items-center">
            <div className="flex flex-wrap gap-1.5">
              {FILE_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setFileCategoryFilter(cat)}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                    fileCategoryFilter === cat
                      ? "bg-[#1D1D1F] text-[#F5F5F7] dark:bg-[#F5F5F7] dark:text-[#0B0B0F]"
                      : "border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-56">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-secondary)]"
                aria-hidden="true"
              />
              <input
                value={fileQuery}
                onChange={(e) => setFileQuery(e.target.value)}
                placeholder="Search files..."
                className="h-9 w-full rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] pr-3 pl-8 text-xs text-[var(--text-primary)] focus:border-[#FF9F0A] focus:outline-none"
              />
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filteredFiles.map((file) => (
              <div
                key={file.id}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-start gap-2.5">
                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-surface)]">
                      {renderFileIcon(file.category)}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[var(--text-primary)]">
                        {file.name}
                      </p>
                      <p className="text-[11px] text-[var(--text-secondary)]">
                        {file.category} · {file.sizeLabel} · {file.folder}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteFile(file.id)}
                    aria-label={`Delete ${file.name}`}
                    className="shrink-0 text-[var(--text-secondary)] hover:text-[#FF375F]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>

                {file.notes && (
                  <p className="line-clamp-2 text-xs text-[var(--text-secondary)]">
                    {file.notes}
                  </p>
                )}

                <div className="flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-2">
                  <button
                    type="button"
                    onClick={() => setPreviewFile(file)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#FF9F0A] hover:underline"
                  >
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    Preview
                  </button>

                  {file.dataUrl ? (
                    <a
                      href={file.dataUrl}
                      download={file.name}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      Download
                    </a>
                  ) : file.externalUrl ? (
                    <a
                      href={file.externalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    >
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      Open
                    </a>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        </GlassCard>
      )}

      {/* Preview Modal */}
      {previewFile && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Preview ${previewFile.name}`}
        >
          <div
            onClick={() => setPreviewFile(null)}
            className="fixed inset-0 bg-black/50 backdrop-blur-sm"
          />
          <div className="relative z-10 w-full max-w-lg rounded-[24px] border border-[var(--border-glass)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-glass)]">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="truncate text-base font-semibold text-[var(--text-primary)]">
                  {previewFile.name}
                </h3>
                <p className="text-xs text-[var(--text-secondary)]">
                  {previewFile.category} · {previewFile.sizeLabel}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewFile(null)}
                aria-label="Close preview"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--text-secondary)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 max-h-80 overflow-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
              {previewFile.dataUrl &&
              previewFile.mimeType.startsWith("image/") ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={previewFile.dataUrl}
                  alt={previewFile.name}
                  className="mx-auto max-h-64 rounded-xl object-contain"
                />
              ) : previewFile.dataUrl &&
                previewFile.dataUrl.startsWith("data:text/") ? (
                <pre className="whitespace-pre-wrap break-words font-sans text-xs leading-relaxed text-[var(--text-primary)]">
                  {decodeURIComponent(
                    previewFile.dataUrl.split(",")[1] ?? ""
                  )}
                </pre>
              ) : (
                <p className="text-xs text-[var(--text-secondary)]">
                  {previewFile.externalUrl
                    ? `External link: ${previewFile.externalUrl}`
                    : "Binary file ready for download."}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
