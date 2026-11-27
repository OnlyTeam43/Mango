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
import { MarkdownPreview } from "@/components/ui/MarkdownPreview";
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
    const remaining = docs.filter((d) => d.id !== id && d.parentId !== id);
    onChangeDocs(remaining);
    if (activeDocId === id) setActiveDocId(remaining[0]?.id ?? null);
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
    <div className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Left Flat Page Tree */}
        <aside className="space-y-3 border-b border-[var(--border-subtle)] p-3.5 lg:col-span-3 lg:border-r lg:border-b-0">
          <div className="flex items-center gap-1.5">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-secondary)]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search pages..."
                className="h-8 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] pr-2.5 pl-8 text-xs text-[var(--text-primary)] focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={() => createDoc(null)}
              className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#FF9F0A] px-2.5 text-xs font-semibold text-white"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>New</span>
            </button>
          </div>

          {!scopeFolder && (
            <div className="flex flex-wrap gap-1 border-b border-[var(--border-subtle)] pb-2.5">
              {(
                [
                  { id: "all", label: "All" },
                  { id: "general", label: "General" },
                  { id: "empire", label: "Empire" },
                  { id: "cashflow", label: "Freedom" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFolderFilter(tab.id)}
                  className={`rounded-md px-2 py-1 text-[11px] font-medium transition ${
                    folderFilter === tab.id
                      ? "bg-[#1D1D1F] text-[#F5F5F7] dark:bg-[#F5F5F7] dark:text-[#0B0B0F]"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}

          <div className="space-y-0.5">
            {rootDocs.map((doc) => {
              const children = visibleDocs.filter((c) => c.parentId === doc.id);
              const isSelected = activeDoc?.id === doc.id;
              return (
                <div key={doc.id} className="space-y-0.5">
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
                    className={`group flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs transition ${
                      isSelected
                        ? "bg-[#FF9F0A]/12 font-semibold text-[var(--text-primary)]"
                        : "text-[var(--text-secondary)] hover:bg-[var(--bg-canvas)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <FileText
                        className={`h-3.5 w-3.5 shrink-0 ${
                          isSelected ? "text-[#FF9F0A]" : ""
                        }`}
                        aria-hidden="true"
                      />
                      <span className="truncate">{doc.title}</span>
                    </span>
                    <button
                      type="button"
                      title="Add sub-page"
                      aria-label={`Add sub-page to ${doc.title}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        createDoc(doc.id);
                      }}
                      className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded text-[var(--text-secondary)] opacity-70 hover:text-[var(--text-primary)]"
                    >
                      <Plus className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </div>

                  {children.map((child) => (
                    <button
                      key={child.id}
                      type="button"
                      onClick={() => setActiveDocId(child.id)}
                      className={`ml-3.5 flex w-[calc(100%-0.875rem)] items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-left text-xs transition ${
                        activeDoc?.id === child.id
                          ? "bg-[#FF9F0A]/12 font-semibold text-[var(--text-primary)]"
                          : "text-[var(--text-secondary)] hover:bg-[var(--bg-canvas)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      <CornerDownRight className="h-3 w-3 shrink-0" aria-hidden="true" />
                      <span className="truncate">{child.title}</span>
                    </button>
                  ))}
                </div>
              );
            })}

            {rootDocs.length === 0 && (
              <p className="py-6 text-center text-xs text-[var(--text-secondary)]">
                No matching pages.
              </p>
            )}
          </div>
        </aside>

        {/* Right Clean Flat Document Editor */}
        <section className="flex flex-col p-4 sm:p-5 lg:col-span-9">
          {activeDoc ? (
            <div className="flex flex-col gap-4">
              {/* Minimal Single-Row Toolbar */}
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
                    className="h-8 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs font-medium text-[var(--text-primary)]"
                  >
                    <option value="general">General</option>
                    <option value="empire">Empire Building</option>
                    <option value="cashflow">Financial Freedom</option>
                  </select>

                  <button
                    type="button"
                    onClick={() => insertSnippet("## Section Heading\n")}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    <Heading2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">H2</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => insertSnippet("- List item\n")}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    <List className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">List</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => insertSnippet("```\ncode\n```\n")}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Code</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      insertSnippet(
                        "\n| Feature | Option A | Option B |\n| :--- | :--- | :--- |\n| Price | $49 | $99 |\n"
                      )
                    }
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    <Table2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Table</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-0.5 text-[11px]">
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
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium transition ${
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
                    {wordCount}w
                  </span>
                  <button
                    type="button"
                    aria-label="Pin page"
                    onClick={() => updateDoc({ pinned: !activeDoc.pinned })}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg hover:bg-[var(--bg-canvas)]"
                  >
                    <Pin
                      className={`h-3.5 w-3.5 ${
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
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:text-[#FF375F]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Clean Title + Editor / Preview */}
              <input
                value={activeDoc.title}
                onChange={(e) =>
                  updateDoc({ title: e.target.value || "Untitled" })
                }
                className="w-full min-w-0 bg-transparent text-xl font-semibold tracking-tight text-[var(--text-primary)] focus:outline-none sm:text-2xl"
              />

              <div
                className={`grid gap-4 ${
                  viewMode === "split"
                    ? "grid-cols-1 xl:grid-cols-2"
                    : "grid-cols-1"
                }`}
              >
                {viewMode !== "preview" && (
                  <textarea
                    rows={14}
                    value={activeDoc.content}
                    onChange={(e) => updateDoc({ content: e.target.value })}
                    placeholder="Write notes, Markdown tables, or image embeds ![alt](https://...)..."
                    className="min-h-[300px] w-full min-w-0 resize-y overflow-x-hidden whitespace-pre-wrap break-words rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 text-sm leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:border-[#FF9F0A] focus:outline-none sm:min-h-[360px]"
                  />
                )}
                {viewMode !== "edit" && (
                  <div className="min-h-[300px] min-w-0 overflow-x-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 sm:min-h-[360px]">
                    <MarkdownPreview markdown={activeDoc.content} />
                  </div>
                )}
              </div>

              {/* Flat Checklist & Tags Footer */}
              <div className="grid grid-cols-1 gap-4 border-t border-[var(--border-subtle)] pt-4 md:grid-cols-2">
                <div>
                  <p className="text-[11px] font-semibold tracking-wider text-[var(--text-secondary)] uppercase">
                    Checklist
                  </p>
                  <form onSubmit={addChecklistItem} className="mt-2 flex gap-1.5">
                    <input
                      value={newCheckText}
                      onChange={(e) => setNewCheckText(e.target.value)}
                      placeholder="Add action step..."
                      className="h-8 min-w-0 flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs text-[var(--text-primary)]"
                    />
                    <button
                      type="submit"
                      className="h-8 rounded-lg border border-[var(--border-subtle)] px-3 text-xs font-medium text-[var(--text-primary)]"
                    >
                      Add
                    </button>
                  </form>

                  {activeDoc.checklist.length > 0 && (
                    <ul className="mt-2.5 space-y-1.5">
                      {activeDoc.checklist.map((item) => (
                        <li
                          key={item.id}
                          className="flex items-start justify-between gap-2 text-xs"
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
                                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FF9F0A]"
                                aria-hidden="true"
                              />
                            ) : (
                              <Square
                                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--text-secondary)]"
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
                            <Trash2 className="h-3 w-3" aria-hidden="true" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div>
                  <p className="text-[11px] font-semibold tracking-wider text-[var(--text-secondary)] uppercase">
                    Tags
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    {activeDoc.tags.map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() =>
                          updateDoc({
                            tags: activeDoc.tags.filter((t) => t !== tag),
                          })
                        }
                        className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-0.5 text-xs text-[var(--text-secondary)] hover:text-[#FF375F]"
                      >
                        #{tag} &times;
                      </button>
                    ))}
                    <form onSubmit={addTag} className="inline-flex">
                      <input
                        value={tagInput}
                        onChange={(e) => setTagInput(e.target.value)}
                        placeholder="+ tag"
                        className="h-7 w-24 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 text-xs text-[var(--text-primary)]"
                      />
                    </form>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="py-12 text-center text-sm text-[var(--text-secondary)]">
              Select or create a page to start writing.
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
