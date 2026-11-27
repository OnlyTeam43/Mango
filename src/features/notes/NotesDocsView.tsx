"use client";

import React, { useMemo, useState } from "react";
import {
  CheckSquare,
  Code2,
  CornerDownRight,
  Eye,
  FileText,
  Heading2,
  List,
  PenLine,
  Pin,
  Plus,
  Search,
  Square,
  Table2,
  Trash2,
} from "lucide-react";
import { GlassCard } from "@/components/ui/GlassCard";
import { MarkdownPreview } from "@/components/ui/MarkdownPreview";
import { PillButton } from "@/components/ui/PillButton";
import { generateId } from "@/lib/utils";
import type { WorkspaceDoc } from "@/types/workspace";

interface NotesDocsViewProps {
  docs: WorkspaceDoc[];
  onChangeDocs: (next: WorkspaceDoc[]) => void;
  scopeFolder?: "general" | "empire" | "cashflow";
  title?: string;
  subtitle?: string;
}

export function NotesDocsView({
  docs,
  onChangeDocs,
  scopeFolder,
  title = "Notes & Docs",
  subtitle = "Nested pages, checklists, and playbooks saved automatically.",
}: NotesDocsViewProps) {
  const [query, setQuery] = useState("");
  const [folderFilter, setFolderFilter] = useState<
    "all" | "general" | "empire" | "cashflow"
  >(scopeFolder ?? "all");
  const [activeDocId, setActiveDocId] = useState<string | null>(
    docs[0]?.id ?? null
  );
  const [viewMode, setViewMode] = useState<"edit" | "preview" | "split">(
    "split"
  );
  const [newCheckText, setNewCheckText] = useState("");
  const [tagInput, setTagInput] = useState("");

  const visibleDocs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return docs.filter((doc) => {
      const targetFolder = scopeFolder ?? folderFilter;
      if (targetFolder !== "all" && doc.folder !== targetFolder) return false;
      if (!q) return true;
      return `${doc.title} ${doc.content} ${doc.tags.join(" ")}`
        .toLowerCase()
        .includes(q);
    });
  }, [docs, query, folderFilter, scopeFolder]);

  const activeDoc =
    visibleDocs.find((d) => d.id === activeDocId) ?? visibleDocs[0] ?? null;

  const rootDocs = useMemo(
    () =>
      visibleDocs.filter(
        (d) => !d.parentId || !visibleDocs.some((p) => p.id === d.parentId)
      ),
    [visibleDocs]
  );

  const createDoc = (parentId: string | null = null) => {
    const now = new Date().toISOString();
    const folder =
      scopeFolder ?? (folderFilter === "all" ? "general" : folderFilter);
    const created: WorkspaceDoc = {
      id: generateId("doc"),
      parentId,
      folder,
      title: parentId ? "Untitled Sub-page" : "Untitled Page",
      content: "",
      checklist: [],
      tags: [],
      pinned: false,
      createdAt: now,
      updatedAt: now,
    };
    onChangeDocs([created, ...docs]);
    setActiveDocId(created.id);
  };

  const updateDoc = (patch: Partial<WorkspaceDoc>) => {
    if (!activeDoc) return;
    onChangeDocs(
      docs.map((d) =>
        d.id === activeDoc.id
          ? { ...d, ...patch, updatedAt: new Date().toISOString() }
          : d
      )
    );
  };

  const deleteDoc = (id: string) => {
    const remaining = docs
      .filter((d) => d.id !== id)
      .map((d) => (d.parentId === id ? { ...d, parentId: null } : d));
    onChangeDocs(remaining);
    if (activeDoc?.id === id) {
      setActiveDocId(remaining[0]?.id ?? null);
    }
  };

  const insertSnippet = (snippet: string) => {
    if (!activeDoc) return;
    const prefix =
      activeDoc.content && !activeDoc.content.endsWith("\n") ? "\n" : "";
    updateDoc({ content: `${activeDoc.content}${prefix}${snippet}` });
  };

  const addChecklistItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDoc) return;
    const text = newCheckText.trim();
    if (!text) return;
    updateDoc({
      checklist: [
        ...activeDoc.checklist,
        { id: generateId("chk"), text, done: false },
      ],
    });
    setNewCheckText("");
  };

  const addTag = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDoc) return;
    const tag = tagInput.trim();
    if (!tag || activeDoc.tags.includes(tag)) return;
    updateDoc({ tags: [...activeDoc.tags, tag].slice(0, 6) });
    setTagInput("");
  };

  const wordCount = activeDoc
    ? activeDoc.content.trim().split(/\s+/).filter(Boolean).length
    : 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-3xl font-semibold tracking-[-0.03em] text-[var(--text-primary)] sm:text-4xl">
            {title}
          </h1>
          <p className="mt-1.5 text-base text-[var(--text-secondary)] sm:text-lg">
            {subtitle}
          </p>
        </div>

        <PillButton
          variant="mango"
          size="md"
          onClick={() => createDoc(null)}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>New Page</span>
        </PillButton>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left Document Tree */}
        <GlassCard
          variant="default"
          radius="xl"
          padding="sm"
          className="space-y-3 lg:col-span-4"
        >
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--text-secondary)]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search docs..."
              className="h-10 w-full rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] pr-3 pl-9 text-sm text-[var(--text-primary)]"
            />
          </div>

          {!scopeFolder && (
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: "all", label: "All" },
                  { id: "general", label: "General" },
                  { id: "empire", label: "Empire" },
                  { id: "cashflow", label: "Cashflow" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFolderFilter(tab.id)}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                    folderFilter === tab.id
                      ? "bg-[#1D1D1F] text-[#F5F5F7] dark:bg-[#F5F5F7] dark:text-[#0B0B0F]"
                      : "bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}

          <div className="space-y-1">
            {rootDocs.map((doc) => {
              const children = visibleDocs.filter((c) => c.parentId === doc.id);
              const isSelected = activeDoc?.id === doc.id;
              return (
                <div key={doc.id} className="space-y-1">
                  <div
                    onClick={() => setActiveDocId(doc.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setActiveDocId(doc.id);
                      }
                    }}
                    className={`group flex cursor-pointer items-center justify-between gap-2 rounded-2xl px-3 py-2.5 text-left transition ${
                      isSelected
                        ? "bg-[#FF9F0A]/15 text-[var(--text-primary)] ring-1 ring-[#FF9F0A]/40"
                        : "hover:bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <FileText
                        className="h-4 w-4 shrink-0 text-[#FF9F0A]"
                        aria-hidden="true"
                      />
                      <span className="truncate text-sm font-medium">
                        {doc.title}
                      </span>
                    </span>
                    <button
                      type="button"
                      title="Add sub-page"
                      aria-label={`Add sub-page under ${doc.title}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        createDoc(doc.id);
                      }}
                      className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[var(--text-secondary)] opacity-80 hover:bg-[var(--border-subtle)] hover:text-[var(--text-primary)]"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>

                  {children.map((child) => (
                    <button
                      key={child.id}
                      type="button"
                      onClick={() => setActiveDocId(child.id)}
                      className={`ml-4 flex w-[calc(100%-1rem)] items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium transition ${
                        activeDoc?.id === child.id
                          ? "bg-[#FF6B4A]/15 text-[var(--text-primary)] ring-1 ring-[#FF6B4A]/40"
                          : "text-[var(--text-secondary)] hover:bg-[var(--bg-canvas)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      <CornerDownRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate">{child.title}</span>
                    </button>
                  ))}
                </div>
              );
            })}

            {rootDocs.length === 0 && (
              <p className="py-6 text-center text-xs text-[var(--text-secondary)]">
                No matching pages. Create a new page above.
              </p>
            )}
          </div>
        </GlassCard>

        {/* Right Boxed Document Canvas */}
        <GlassCard
          variant="elevated"
          radius="xl"
          padding="none"
          className="flex flex-col overflow-hidden p-4 sm:p-6 lg:col-span-8"
        >
          {activeDoc ? (
            <div className="flex flex-col gap-4">
              {/* Top Editor Controls */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  <select
                    value={activeDoc.folder}
                    onChange={(e) =>
                      updateDoc({
                        folder: e.target.value as WorkspaceDoc["folder"],
                      })
                    }
                    aria-label="Document space"
                    className="h-8 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs font-medium text-[var(--text-primary)]"
                  >
                    <option value="general">General</option>
                    <option value="empire">Empire Building</option>
                    <option value="cashflow">Financial Freedom</option>
                  </select>

                  <button
                    type="button"
                    onClick={() => insertSnippet("## Section Heading\n")}
                    className="inline-flex h-8 items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    <Heading2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Heading</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => insertSnippet("- List item\n")}
                    className="inline-flex h-8 items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    <List className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>List</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => insertSnippet("```\ncode\n```\n")}
                    className="inline-flex h-8 items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Code</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      insertSnippet(
                        "\n| Feature | Option A | Option B |\n| :--- | :--- | :--- |\n| Price | \$49 | \$99 |\n"
                      )
                    }
                    className="inline-flex h-8 items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    <Table2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Table</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-0.5 text-[11px]">
                    {(
                      [
                        { id: "edit", label: "Edit", Icon: PenLine },
                        { id: "split", label: "Split", Icon: FileText },
                        { id: "preview", label: "Rich", Icon: Eye },
                      ] as const
                    ).map(({ id, label, Icon }) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setViewMode(id)}
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-medium transition ${
                          viewMode === id
                            ? "bg-[#1D1D1F] text-[#F5F5F7] dark:bg-[#F5F5F7] dark:text-[#0B0B0F]"
                            : "text-[var(--text-secondary)]"
                        }`}
                      >
                        <Icon className="h-3 w-3" aria-hidden="true" />
                        <span>{label}</span>
                      </button>
                    ))}
                  </div>
                  <span className="tabular-nums text-xs text-[var(--text-secondary)]">
                    {wordCount} words
                  </span>
                  <button
                    type="button"
                    aria-label="Pin page"
                    onClick={() => updateDoc({ pinned: !activeDoc.pinned })}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full hover:bg-[var(--border-subtle)]"
                  >
                    <Pin
                      className={`h-4 w-4 ${
                        activeDoc.pinned
                          ? "text-[#FF6B4A]"
                          : "text-[var(--text-secondary)]"
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                  <button
                    type="button"
                    aria-label="Delete page"
                    onClick={() => deleteDoc(activeDoc.id)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[#FF375F]/10 hover:text-[#FF375F]"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Boxed Title + Body / Rich Table & Image Viewer */}
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 sm:p-5">
                <input
                  value={activeDoc.title}
                  onChange={(e) =>
                    updateDoc({ title: e.target.value || "Untitled" })
                  }
                  className="w-full min-w-0 border-b border-[var(--border-subtle)] bg-transparent pb-3 text-xl font-semibold tracking-tight text-[var(--text-primary)] focus:outline-none sm:text-2xl"
                />
                <div
                  className={`mt-4 grid gap-4 ${
                    viewMode === "split" ? "grid-cols-1 xl:grid-cols-2" : "grid-cols-1"
                  }`}
                >
                  {viewMode !== "preview" && (
                    <textarea
                      rows={12}
                      value={activeDoc.content}
                      onChange={(e) => updateDoc({ content: e.target.value })}
                      placeholder="Write project plans, Markdown tables, image embeds ![alt](https://...), or YouTube scripts..."
                      className="min-h-[260px] w-full min-w-0 resize-y overflow-x-hidden whitespace-pre-wrap break-words rounded-xl bg-transparent text-sm leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none sm:min-h-[320px]"
                    />
                  )}
                  {viewMode !== "edit" && (
                    <div className="min-h-[260px] min-w-0 overflow-x-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/50 p-3.5 sm:min-h-[320px]">
                      <MarkdownPreview markdown={activeDoc.content} />
                    </div>
                  )}
                </div>
              </div>

              {/* Interactive Document Checklist */}
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
                <p className="text-xs font-semibold tracking-wide text-[var(--text-secondary)] uppercase">
                  Page Checklist
                </p>
                <form onSubmit={addChecklistItem} className="mt-2.5 flex gap-2">
                  <input
                    value={newCheckText}
                    onChange={(e) => setNewCheckText(e.target.value)}
                    placeholder="Add action step..."
                    className="h-9 min-w-0 flex-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 text-xs text-[var(--text-primary)]"
                  />
                  <PillButton type="submit" variant="glass" size="sm">
                    Add
                  </PillButton>
                </form>

                {activeDoc.checklist.length > 0 && (
                  <ul className="mt-3 space-y-2">
                    {activeDoc.checklist.map((item) => (
                      <li
                        key={item.id}
                        className="flex items-start justify-between gap-2 text-sm"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            updateDoc({
                              checklist: activeDoc.checklist.map((c) =>
                                c.id === item.id ? { ...c, done: !c.done } : c
                              ),
                            })
                          }
                          className="flex min-w-0 flex-1 items-start gap-2 text-left"
                        >
                          {item.done ? (
                            <CheckSquare
                              className="mt-0.5 h-4 w-4 shrink-0 text-[#FF9F0A]"
                              aria-hidden="true"
                            />
                          ) : (
                            <Square
                              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--text-secondary)]"
                              aria-hidden="true"
                            />
                          )}
                          <span
                            className={`min-w-0 flex-1 break-words ${
                              item.done
                                ? "text-[var(--text-secondary)] line-through"
                                : "text-[var(--text-primary)]"
                            }`}
                          >
                            {item.text}
                          </span>
                        </button>
                        <button
                          type="button"
                          aria-label="Remove item"
                          onClick={() =>
                            updateDoc({
                              checklist: activeDoc.checklist.filter(
                                (c) => c.id !== item.id
                              ),
                            })
                          }
                          className="text-[var(--text-secondary)] hover:text-[#FF375F]"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Tags */}
              <div className="flex flex-wrap items-center gap-2">
                {activeDoc.tags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() =>
                      updateDoc({
                        tags: activeDoc.tags.filter((t) => t !== tag),
                      })
                    }
                    className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 text-xs text-[var(--text-secondary)] hover:text-[#FF375F]"
                    title="Click to remove tag"
                  >
                    #{tag} &times;
                  </button>
                ))}
                <form onSubmit={addTag} className="inline-flex gap-1.5">
                  <input
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    placeholder="+ tag"
                    className="h-7 w-24 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs text-[var(--text-primary)]"
                  />
                </form>
              </div>
            </div>
          ) : (
            <div className="py-12 text-center">
              <p className="text-base font-medium text-[var(--text-primary)]">
                Select or create a page to start writing.
              </p>
            </div>
          )}
        </GlassCard>
      </div>
    </div>
  );
}
