"use client";

import React, { useState } from "react";
import { X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { PillButton } from "@/components/ui/PillButton";
import {
  DirectoryEntrySchema,
  type DirectoryEntry,
  type MemberPresenceStatus,
  type SpaceVisibility,
} from "@/types/workspace";

const MANGO_SWATCHES = [
  "#FF9F0A",
  "#FFB340",
  "#FF6B4A",
  "#FF375F",
  "#AF52DE",
] as const;

interface DirectoryEntryModalProps {
  open: boolean;
  editingEntry: DirectoryEntry | null;
  onClose: () => void;
  onSave: (entry: DirectoryEntry) => void;
}

function DirectoryEntryForm({
  editingEntry,
  onClose,
  onSave,
}: Omit<DirectoryEntryModalProps, "open">) {
  const [entryType, setEntryType] = useState<"person" | "space" | "link">(
    editingEntry?.type ?? "person"
  );
  const [nameOrTitle, setNameOrTitle] = useState(() => {
    if (!editingEntry) return "";
    return editingEntry.type === "link" ? editingEntry.title : editingEntry.name;
  });
  const [roleOrCategory, setRoleOrCategory] = useState(() => {
    if (!editingEntry) return "";
    if (editingEntry.type === "person") return editingEntry.role;
    if (editingEntry.type === "link") return editingEntry.category;
    return "";
  });
  const [handleOrUrl, setHandleOrUrl] = useState(() => {
    if (!editingEntry) return "";
    if (editingEntry.type === "person") return editingEntry.handle;
    if (editingEntry.type === "link") return editingEntry.url;
    return "";
  });
  const [descriptionOrBio, setDescriptionOrBio] = useState(() => {
    if (!editingEntry) return "";
    return editingEntry.type === "person"
      ? editingEntry.bio ?? ""
      : editingEntry.description;
  });
  const [timezone, setTimezone] = useState(() =>
    editingEntry?.type === "person" ? editingEntry.timezone ?? "UTC" : "UTC"
  );
  const [status, setStatus] = useState<MemberPresenceStatus>(() =>
    editingEntry?.type === "person" ? editingEntry.status : "online"
  );
  const [visibility, setVisibility] = useState<SpaceVisibility>(() =>
    editingEntry?.type === "space" ? editingEntry.visibility : "team"
  );
  const [color, setColor] = useState<string>(() => {
    if (editingEntry?.type === "person") return editingEntry.avatarColor;
    if (editingEntry?.type === "space") return editingEntry.color;
    return "#FF9F0A";
  });
  const [tagsInput, setTagsInput] = useState(() =>
    editingEntry ? editingEntry.tags.join(", ") : ""
  );
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const now = new Date().toISOString();
    const id =
      editingEntry?.id ??
      `${entryType}-${Math.random().toString(36).slice(2, 9)}`;
    const tags = tagsInput
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 6);

    let candidate: unknown;

    if (entryType === "person") {
      const normalizedHandle = handleOrUrl.trim().startsWith("@")
        ? handleOrUrl.trim()
        : `@${handleOrUrl.trim() || nameOrTitle.trim().toLowerCase().replace(/\s+/g, "")}`;
      candidate = {
        id,
        type: "person",
        name: nameOrTitle.trim(),
        role: roleOrCategory.trim() || "Collaborator",
        handle: normalizedHandle,
        avatarColor: color,
        status,
        timezone: timezone.trim() || undefined,
        bio: descriptionOrBio.trim() || undefined,
        tags,
        isFavorite:
          editingEntry?.type === "person" ? editingEntry.isFavorite : false,
        createdAt: editingEntry?.createdAt ?? now,
        updatedAt: now,
      };
    } else if (entryType === "space") {
      candidate = {
        id,
        type: "space",
        name: nameOrTitle.trim(),
        description: descriptionOrBio.trim(),
        icon: "sparkles",
        color,
        memberCount:
          editingEntry?.type === "space" ? editingEntry.memberCount : 1,
        visibility,
        pinned: editingEntry?.type === "space" ? editingEntry.pinned : false,
        tags,
        createdAt: editingEntry?.createdAt ?? now,
        updatedAt: now,
      };
    } else {
      const rawUrl = handleOrUrl.trim();
      const normalizedUrl =
        rawUrl && !/^https?:\/\//i.test(rawUrl) ? `https://${rawUrl}` : rawUrl;
      candidate = {
        id,
        type: "link",
        title: nameOrTitle.trim(),
        url: normalizedUrl,
        description: descriptionOrBio.trim(),
        category: roleOrCategory.trim() || "Resource",
        addedBy: editingEntry?.type === "link" ? editingEntry.addedBy : "You",
        pinned: editingEntry?.type === "link" ? editingEntry.pinned : false,
        tags,
        createdAt: editingEntry?.createdAt ?? now,
        updatedAt: now,
      };
    }

    const parsed = DirectoryEntrySchema.safeParse(candidate);
    if (!parsed.success) {
      setError(
        parsed.error.issues[0]?.message ?? "Please check the entered details."
      );
      return;
    }

    onSave(parsed.data);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="directory-modal-title"
    >
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 bg-black/45 backdrop-blur-md"
      />

      <motion.div
        initial={{ opacity: 0, y: 20, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 12, scale: 0.97 }}
        transition={{ type: "spring", stiffness: 360, damping: 30 }}
        className="relative z-10 max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-[28px] border border-[var(--border-glass)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-glass)] sm:p-7"
      >
        <div className="flex items-center justify-between gap-4">
          <h2
            id="directory-modal-title"
            className="text-xl font-semibold tracking-tight text-[var(--text-primary)]"
          >
            {editingEntry ? "Edit Directory Entry" : "Add to Directory"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {!editingEntry && (
          <div className="mt-4 flex gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-1">
            {(["person", "space", "link"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setEntryType(t)}
                className={`flex-1 rounded-full py-1.5 text-xs font-medium capitalize transition ${
                  entryType === t
                    ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)]">
              {entryType === "link"
                ? "Link Title"
                : entryType === "space"
                ? "Space Name"
                : "Full Name"}
            </label>
            <input
              required
              value={nameOrTitle}
              onChange={(e) => setNameOrTitle(e.target.value)}
              placeholder={
                entryType === "person"
                  ? "e.g. Kabir Sharma"
                  : entryType === "space"
                  ? "e.g. Summer Trip Planning"
                  : "e.g. Product Spec Doc"
              }
              className="mt-1.5 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/60"
            />
          </div>

          {entryType === "person" && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)]">
                  Handle
                </label>
                <input
                  value={handleOrUrl}
                  onChange={(e) => setHandleOrUrl(e.target.value)}
                  placeholder="@kabir"
                  className="mt-1.5 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5 text-sm text-[var(--text-primary)]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)]">
                  Role / Craft
                </label>
                <input
                  required
                  value={roleOrCategory}
                  onChange={(e) => setRoleOrCategory(e.target.value)}
                  placeholder="Design, Engineering..."
                  className="mt-1.5 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5 text-sm text-[var(--text-primary)]"
                />
              </div>
            </div>
          )}

          {entryType === "person" && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)]">
                  Status
                </label>
                <select
                  value={status}
                  onChange={(e) =>
                    setStatus(e.target.value as MemberPresenceStatus)
                  }
                  className="mt-1.5 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5 text-sm text-[var(--text-primary)]"
                >
                  <option value="online">Online</option>
                  <option value="focus">Focusing</option>
                  <option value="away">Away</option>
                  <option value="offline">Offline</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)]">
                  Timezone
                </label>
                <input
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  placeholder="IST (UTC+5:30)"
                  className="mt-1.5 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5 text-sm text-[var(--text-primary)]"
                />
              </div>
            </div>
          )}

          {entryType === "link" && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)]">
                  URL
                </label>
                <input
                  required
                  value={handleOrUrl}
                  onChange={(e) => setHandleOrUrl(e.target.value)}
                  placeholder="https://..."
                  className="mt-1.5 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5 text-sm text-[var(--text-primary)]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)]">
                  Category
                </label>
                <input
                  value={roleOrCategory}
                  onChange={(e) => setRoleOrCategory(e.target.value)}
                  placeholder="Design, Engineering, Docs"
                  className="mt-1.5 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5 text-sm text-[var(--text-primary)]"
                />
              </div>
            </div>
          )}

          {entryType === "space" && (
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)]">
                Visibility
              </label>
              <select
                value={visibility}
                onChange={(e) =>
                  setVisibility(e.target.value as SpaceVisibility)
                }
                className="mt-1.5 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5 text-sm text-[var(--text-primary)]"
              >
                <option value="team">Team</option>
                <option value="private">Private</option>
                <option value="shared">Shared</option>
              </select>
            </div>
          )}

          {(entryType === "person" || entryType === "space") && (
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)]">
                Mango Accent Color
              </label>
              <div className="mt-2 flex items-center gap-2.5">
                {MANGO_SWATCHES.map((swatch) => (
                  <button
                    key={swatch}
                    type="button"
                    aria-label={`Select color ${swatch}`}
                    onClick={() => setColor(swatch)}
                    className={`h-7 w-7 rounded-full transition-transform ${
                      color === swatch
                        ? "scale-110 ring-2 ring-[var(--text-primary)] ring-offset-2 ring-offset-[var(--bg-surface)]"
                        : "hover:scale-105"
                    }`}
                    style={{ backgroundColor: swatch }}
                  />
                ))}
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)]">
              {entryType === "person" ? "Bio / Current Focus" : "Description"}
            </label>
            <textarea
              rows={2}
              value={descriptionOrBio}
              onChange={(e) => setDescriptionOrBio(e.target.value)}
              placeholder="Short context for your circle..."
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
              placeholder="Design, Launch, Friends"
              className="mt-1.5 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5 text-sm text-[var(--text-primary)]"
            />
          </div>

          {error && (
            <p className="rounded-xl bg-[#FF375F]/10 px-3 py-2 text-xs font-medium text-[#FF375F]">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <PillButton variant="ghost" size="md" onClick={onClose}>
              Cancel
            </PillButton>
            <PillButton type="submit" variant="mango" size="md">
              {editingEntry ? "Save Changes" : "Add Entry"}
            </PillButton>
          </div>
        </form>
      </motion.div>
    </div>
  );
}

export function DirectoryEntryModal({
  open,
  editingEntry,
  onClose,
  onSave,
}: DirectoryEntryModalProps) {
  return (
    <AnimatePresence>
      {open && (
        <DirectoryEntryForm
          key={editingEntry?.id ?? "new"}
          editingEntry={editingEntry}
          onClose={onClose}
          onSave={onSave}
        />
      )}
    </AnimatePresence>
  );
}
