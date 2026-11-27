"use client";

import React, { useState } from "react";
import {
  ArrowUpRight,
  CheckCircle2,
  Circle,
  Pin,
  Plus,
  Sparkles,
  Trash2,
  Users,
} from "lucide-react";
import { GlassCard } from "@/components/ui/GlassCard";
import { PillButton } from "@/components/ui/PillButton";
import { UPCOMING_MODULES } from "@/config/brand";
import type {
  DirectoryEntry,
  FocusTaskPriority,
  ScratchpadNote,
  UpcomingModule,
  WorkspaceScratchpadState,
} from "@/types/workspace";

interface HomeBentoViewProps {
  entries: DirectoryEntry[];
  scratchpad: WorkspaceScratchpadState;
  onChangeScratchpad: (next: WorkspaceScratchpadState) => void;
  onOpenDirectory: () => void;
  onSelectUpcoming: (mod: UpcomingModule) => void;
}

const NOTE_ACCENTS: Record<ScratchpadNote["accent"], string> = {
  mango: "#FF9F0A",
  amber: "#FFB340",
  coral: "#FF6B4A",
  rose: "#FF375F",
  plum: "#AF52DE",
  neutral: "#86868B",
};

export function HomeBentoView({
  entries,
  scratchpad,
  onChangeScratchpad,
  onOpenDirectory,
  onSelectUpcoming,
}: HomeBentoViewProps) {
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newTaskPriority, setNewTaskPriority] =
    useState<FocusTaskPriority>("medium");

  const activeNote =
    scratchpad.notes.find((n) => n.id === scratchpad.activeNoteId) ??
    scratchpad.notes[0] ??
    null;

  const peopleCount = entries.filter((e) => e.type === "person").length;
  const onlineCount = entries.filter(
    (e) => e.type === "person" && (e.status === "online" || e.status === "focus")
  ).length;
  const spacesCount = entries.filter((e) => e.type === "space").length;

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTaskTitle.trim();
    if (!title) return;
    const now = new Date().toISOString();
    onChangeScratchpad({
      ...scratchpad,
      focusTasks: [
        {
          id: `task-${Math.random().toString(36).slice(2, 9)}`,
          title,
          completed: false,
          priority: newTaskPriority,
          dueLabel: "Today",
          order: 0,
          createdAt: now,
          updatedAt: now,
        },
        ...scratchpad.focusTasks,
      ],
    });
    setNewTaskTitle("");
  };

  const toggleTask = (id: string) => {
    onChangeScratchpad({
      ...scratchpad,
      focusTasks: scratchpad.focusTasks.map((t) =>
        t.id === id
          ? { ...t, completed: !t.completed, updatedAt: new Date().toISOString() }
          : t
      ),
    });
  };

  const deleteTask = (id: string) => {
    onChangeScratchpad({
      ...scratchpad,
      focusTasks: scratchpad.focusTasks.filter((t) => t.id !== id),
    });
  };

  const createNote = () => {
    const now = new Date().toISOString();
    const created: ScratchpadNote = {
      id: `note-${Math.random().toString(36).slice(2, 9)}`,
      title: "Untitled Idea",
      content: "",
      accent: "mango",
      pinned: false,
      tags: [],
      createdAt: now,
      updatedAt: now,
    };
    onChangeScratchpad({
      ...scratchpad,
      activeNoteId: created.id,
      notes: [created, ...scratchpad.notes],
    });
  };

  const updateActiveNote = (patch: Partial<ScratchpadNote>) => {
    if (!activeNote) return;
    onChangeScratchpad({
      ...scratchpad,
      notes: scratchpad.notes.map((n) =>
        n.id === activeNote.id
          ? { ...n, ...patch, updatedAt: new Date().toISOString() }
          : n
      ),
    });
  };

  const deleteActiveNote = () => {
    if (!activeNote) return;
    const remaining = scratchpad.notes.filter((n) => n.id !== activeNote.id);
    onChangeScratchpad({
      ...scratchpad,
      notes: remaining,
      activeNoteId: remaining[0]?.id ?? null,
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <span className="hidden items-center gap-1.5 rounded-full bg-[#FF6B4A]/15 px-3 py-1 text-xs font-semibold text-[#FF6B4A] sm:inline-flex">
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          Personal Bento Scratchpad
        </span>
        <h1 className="text-3xl font-semibold tracking-[-0.03em] text-[var(--text-primary)] sm:mt-2.5 sm:text-4xl">
          Focus &amp; Quick Notes
        </h1>
        <p className="mt-1.5 text-base text-[var(--text-secondary)] sm:text-lg">
          Today&apos;s priorities and ideas, saved automatically.
        </p>
      </div>

      {/* Bento Grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Focus Tasks Card */}
        <GlassCard
          variant="elevated"
          radius="xl"
          padding="md"
          className="flex flex-col justify-between lg:col-span-5"
        >
          <div>
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Today&apos;s Focus
              </h2>
              <span className="tabular-nums text-xs font-medium text-[var(--text-secondary)]">
                {scratchpad.focusTasks.filter((t) => t.completed).length} /{" "}
                {scratchpad.focusTasks.length} done
              </span>
            </div>

            <form onSubmit={handleAddTask} className="mt-4 flex flex-wrap gap-2 sm:flex-nowrap">
              <input
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                placeholder="Add a quick focus item..."
                className="h-10 min-w-[160px] flex-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 text-sm text-[var(--text-primary)] focus:border-[#FF9F0A] focus:outline-none"
              />
              <div className="flex items-center gap-2">
                <select
                  value={newTaskPriority}
                  onChange={(e) =>
                    setNewTaskPriority(e.target.value as FocusTaskPriority)
                  }
                  aria-label="Task priority"
                  className="h-10 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs font-medium text-[var(--text-primary)]"
                >
                  <option value="low">Low</option>
                  <option value="medium">Med</option>
                  <option value="high">High</option>
                </select>
                <PillButton type="submit" variant="mango" size="md" className="px-4">
                  <Plus className="h-4 w-4" aria-hidden="true" />
                </PillButton>
              </div>
            </form>

            <ul className="mt-4 space-y-2">
              {scratchpad.focusTasks.map((task) => (
                <li
                  key={task.id}
                  className="group flex items-start justify-between gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5"
                >
                  <button
                    type="button"
                    onClick={() => toggleTask(task.id)}
                    className="flex min-w-0 flex-1 items-start gap-2.5 text-left"
                  >
                    {task.completed ? (
                      <CheckCircle2
                        className="mt-0.5 h-4 w-4 shrink-0 text-[#FF9F0A]"
                        aria-hidden="true"
                      />
                    ) : (
                      <Circle
                        className="mt-0.5 h-4 w-4 shrink-0 text-[var(--text-secondary)]"
                        aria-hidden="true"
                      />
                    )}
                    <span
                      className={`min-w-0 flex-1 break-words whitespace-normal text-sm leading-snug ${
                        task.completed
                          ? "text-[var(--text-secondary)] line-through"
                          : "text-[var(--text-primary)]"
                      }`}
                    >
                      {task.title}
                    </span>
                  </button>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                        task.priority === "high"
                          ? "bg-[#FF375F]/15 text-[#FF375F]"
                          : task.priority === "medium"
                          ? "bg-[#FF9F0A]/15 text-[#FF9F0A]"
                          : "bg-[var(--border-subtle)] text-[var(--text-secondary)]"
                      }`}
                    >
                      {task.priority}
                    </span>
                    <button
                      type="button"
                      onClick={() => deleteTask(task.id)}
                      aria-label="Remove task"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[var(--text-secondary)] opacity-70 hover:bg-[#FF375F]/10 hover:text-[#FF375F] hover:opacity-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </GlassCard>

        {/* Quick Scratchpad Notes Card */}
        <GlassCard
          variant="elevated"
          radius="xl"
          padding="md"
          className="flex min-w-0 flex-col overflow-hidden lg:col-span-7"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Quick Notes
            </h2>
            <PillButton variant="glass" size="sm" onClick={createNote}>
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>New Note</span>
            </PillButton>
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {scratchpad.notes.map((note) => (
              <button
                key={note.id}
                type="button"
                onClick={() =>
                  onChangeScratchpad({ ...scratchpad, activeNoteId: note.id })
                }
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition ${
                  activeNote?.id === note.id
                    ? "bg-[#1D1D1F] text-[#F5F5F7] dark:bg-[#F5F5F7] dark:text-[#0B0B0F]"
                    : "border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: NOTE_ACCENTS[note.accent] }}
                />
                <span className="max-w-[140px] truncate">
                  {note.title || "Untitled Idea"}
                </span>
              </button>
            ))}
          </div>

          {activeNote ? (
            <div className="mt-4 flex min-w-0 flex-1 flex-col gap-3 overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
              <div className="flex min-w-0 items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-2.5">
                <input
                  value={activeNote.title}
                  onChange={(e) =>
                    updateActiveNote({ title: e.target.value })
                  }
                  onBlur={() => {
                    if (!activeNote.title.trim()) {
                      updateActiveNote({ title: "Untitled Idea" });
                    }
                  }}
                  placeholder="Note title..."
                  className="w-full min-w-0 flex-1 bg-transparent text-base font-semibold text-[var(--text-primary)] focus:outline-none"
                />
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    aria-label="Pin note"
                    onClick={() => updateActiveNote({ pinned: !activeNote.pinned })}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full hover:bg-[var(--border-subtle)]"
                  >
                    <Pin
                      className={`h-3.5 w-3.5 ${
                        activeNote.pinned
                          ? "text-[#FF6B4A]"
                          : "text-[var(--text-secondary)]"
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                  <button
                    type="button"
                    aria-label="Delete note"
                    onClick={deleteActiveNote}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[#FF375F]/10 hover:text-[#FF375F]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <textarea
                rows={12}
                wrap="soft"
                value={activeNote.content}
                onChange={(e) => updateActiveNote({ content: e.target.value })}
                placeholder="Write project thoughts, meeting notes, or ideas..."
                className="min-h-[260px] w-full min-w-0 flex-1 resize-y overflow-x-hidden whitespace-pre-wrap break-words bg-transparent text-sm leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none sm:min-h-[340px]"
              />
            </div>
          ) : (
            <div className="mt-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-6 text-center">
              <p className="text-sm text-[var(--text-secondary)]">
                No notes yet. Create one to start capturing ideas.
              </p>
            </div>
          )}
        </GlassCard>

        {/* Directory Pulse Card */}
        <GlassCard
          variant="iridescent"
          radius="xl"
          padding="md"
          className="flex flex-col justify-between lg:col-span-5"
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
              <Users className="h-4 w-4 text-[#FF9F0A]" aria-hidden="true" />
              Circle Pulse
            </span>
            <PillButton variant="glass" size="sm" onClick={onOpenDirectory}>
              Open Directory
            </PillButton>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2.5 text-center">
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
              <p className="tabular-nums text-xl font-semibold text-[var(--text-primary)]">
                {peopleCount}
              </p>
              <p className="text-[11px] text-[var(--text-secondary)]">Friends</p>
            </div>
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
              <p className="tabular-nums text-xl font-semibold text-[#30D158]">
                {onlineCount}
              </p>
              <p className="text-[11px] text-[var(--text-secondary)]">Active</p>
            </div>
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
              <p className="tabular-nums text-xl font-semibold text-[#FF6B4A]">
                {spacesCount}
              </p>
              <p className="text-[11px] text-[var(--text-secondary)]">Spaces</p>
            </div>
          </div>
        </GlassCard>

        {/* Roadmap Quick Preview Card */}
        <GlassCard
          variant="dark"
          radius="xl"
          padding="md"
          className="lg:col-span-7"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-white">
              Arriving Next in Mango People
            </h2>
            <span className="text-xs text-white/60">Preview Roadmap</span>
          </div>
          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {UPCOMING_MODULES.slice(0, 4).map((mod) => (
              <button
                key={mod.id}
                type="button"
                onClick={() => onSelectUpcoming(mod)}
                className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-left transition hover:bg-white/10"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-white">
                    {mod.title}
                  </p>
                  <p className="text-[11px] text-white/55">{mod.eta}</p>
                </div>
                <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-white/50" aria-hidden="true" />
              </button>
            ))}
          </div>
        </GlassCard>
      </div>
    </div>
  );
}
