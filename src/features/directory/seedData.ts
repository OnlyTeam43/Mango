import {
  DirectoryEntrySchema,
  WorkspaceScratchpadStateSchema,
  type DirectoryEntry,
  type WorkspaceScratchpadState,
} from "@/types/workspace";

export const DIRECTORY_STORAGE_KEY = "mango-people:directory:v1";
export const SCRATCHPAD_STORAGE_KEY = "mango-people:scratchpad:v1";

const NOW = "2026-11-27T05:00:00.000Z";

export const STARTER_DIRECTORY_ENTRIES: DirectoryEntry[] = [
  {
    id: "person-maya",
    type: "person",
    name: "Maya Lin",
    role: "Product & Visual Design",
    handle: "@maya",
    avatarColor: "#FF9F0A",
    status: "focus",
    timezone: "PST (UTC-8)",
    bio: "Shaping the Mango design tokens, Bento spacing, and prototype flows.",
    tags: ["Design", "Brand", "UI"],
    isFavorite: true,
    createdAt: NOW,
    updatedAt: NOW,
  },
  {
    id: "person-rohan",
    type: "person",
    name: "Rohan Verma",
    role: "Full-Stack & Systems",
    handle: "@rohan",
    avatarColor: "#FF6B4A",
    status: "online",
    timezone: "IST (UTC+5:30)",
    bio: "Wiring Next.js, Supabase Row Level Security, and real-time channels.",
    tags: ["Next.js", "Supabase", "Security"],
    isFavorite: true,
    createdAt: NOW,
    updatedAt: NOW,
  },
  {
    id: "person-elena",
    type: "person",
    name: "Elena Rostova",
    role: "Project & Launch Lead",
    handle: "@elena",
    avatarColor: "#FF375F",
    status: "online",
    timezone: "CET (UTC+1)",
    bio: "Coordinating sprint goals, friend onboarding, and release milestones.",
    tags: ["Planning", "Ops", "Launch"],
    isFavorite: false,
    createdAt: NOW,
    updatedAt: NOW,
  },
  {
    id: "person-dev",
    type: "person",
    name: "Dev Patel",
    role: "Creative & Sound",
    handle: "@dev",
    avatarColor: "#AF52DE",
    status: "away",
    timezone: "EST (UTC-5)",
    bio: "Exploring micro-interactions, motion timing, and weekend side quests.",
    tags: ["Motion", "Media"],
    isFavorite: false,
    createdAt: NOW,
    updatedAt: NOW,
  },
  {
    id: "space-launch-hq",
    type: "space",
    name: "Mango Launch HQ",
    description:
      "Main coordination hub for Phase 1–2 decisions, visual critiques, and rollout checklists.",
    icon: "sparkles",
    color: "#FF9F0A",
    memberCount: 4,
    visibility: "team",
    pinned: true,
    tags: ["Core", "Launch"],
    createdAt: NOW,
    updatedAt: NOW,
  },
  {
    id: "space-weekend-build",
    type: "space",
    name: "Weekend Experiments",
    description:
      "Low-pressure space for wild ideas, hack nights, trips, and prototype links.",
    icon: "compass",
    color: "#FF6B4A",
    memberCount: 4,
    visibility: "private",
    pinned: false,
    tags: ["Ideas", "Friends"],
    createdAt: NOW,
    updatedAt: NOW,
  },
  {
    id: "link-design-ref",
    type: "link",
    title: "Apple Design & Typography Reference",
    url: "https://www.apple.com/apple-intelligence/",
    description:
      "Primary visual reference for pill sub-nav, rounded Bento cards, and spatial typography.",
    category: "Design",
    addedBy: "Maya Lin",
    pinned: true,
    tags: ["Reference", "UI"],
    createdAt: NOW,
    updatedAt: NOW,
  },
  {
    id: "link-supabase-docs",
    type: "link",
    title: "Supabase RLS & Realtime Architecture",
    url: "https://supabase.com/docs/guides/database/postgres/row-level-security",
    description:
      "Row Level Security patterns used in our Phase 1 migration schema.",
    category: "Engineering",
    addedBy: "Rohan Verma",
    pinned: false,
    tags: ["Database", "Security"],
    createdAt: NOW,
    updatedAt: NOW,
  },
];

export const STARTER_SCRATCHPAD_STATE: WorkspaceScratchpadState = {
  activeNoteId: "note-welcome",
  notes: [
    {
      id: "note-welcome",
      title: "Mango People — Circle Kickoff",
      content:
        "Welcome to the local-first Mango People workspace.\n\n• Browse and update friends, spaces, and shared links in Directory.\n• Capture quick ideas and today's focus tasks here in Home Bento.\n• Click any upcoming module in the left hamburger menu to preview Phase 2–5.",
      accent: "mango",
      pinned: true,
      tags: ["Kickoff", "Phase 1"],
      createdAt: NOW,
      updatedAt: NOW,
    },
    {
      id: "note-weekend",
      title: "Friday Sync Agenda",
      content:
        "1. Review Directory roster and invite handles\n2. Confirm Phase 2 channel list (#general, #design, #builds)\n3. Pick first shared project board",
      accent: "coral",
      pinned: false,
      tags: ["Sync"],
      createdAt: NOW,
      updatedAt: NOW,
    },
  ],
  focusTasks: [
    {
      id: "task-1",
      title: "Add your friends & handles to the Directory",
      completed: false,
      priority: "high",
      dueLabel: "Today",
      assigneeName: "You",
      order: 0,
      createdAt: NOW,
      updatedAt: NOW,
    },
    {
      id: "task-2",
      title: "Pin key project links inside Mango Launch HQ",
      completed: true,
      priority: "medium",
      dueLabel: "Done",
      assigneeName: "Maya Lin",
      order: 1,
      createdAt: NOW,
      updatedAt: NOW,
    },
    {
      id: "task-3",
      title: "Review Phase 2 Real-time Conversation preview",
      completed: false,
      priority: "low",
      dueLabel: "This week",
      assigneeName: "Rohan Verma",
      order: 2,
      createdAt: NOW,
      updatedAt: NOW,
    },
  ],
};

export function loadDirectoryEntries(): DirectoryEntry[] {
  if (typeof window === "undefined") return STARTER_DIRECTORY_ENTRIES;
  try {
    const raw = window.localStorage.getItem(DIRECTORY_STORAGE_KEY);
    if (!raw) return STARTER_DIRECTORY_ENTRIES;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return STARTER_DIRECTORY_ENTRIES;
    const valid = parsed
      .map((item) => DirectoryEntrySchema.safeParse(item))
      .filter((res) => res.success)
      .map((res) => res.data);
    return valid.length > 0 ? valid : STARTER_DIRECTORY_ENTRIES;
  } catch {
    return STARTER_DIRECTORY_ENTRIES;
  }
}

export function saveDirectoryEntries(entries: DirectoryEntry[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(DIRECTORY_STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadScratchpadState(): WorkspaceScratchpadState {
  if (typeof window === "undefined") return STARTER_SCRATCHPAD_STATE;
  try {
    const raw = window.localStorage.getItem(SCRATCHPAD_STORAGE_KEY);
    if (!raw) return STARTER_SCRATCHPAD_STATE;
    const parsed = WorkspaceScratchpadStateSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : STARTER_SCRATCHPAD_STATE;
  } catch {
    return STARTER_SCRATCHPAD_STATE;
  }
}

export function saveScratchpadState(state: WorkspaceScratchpadState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SCRATCHPAD_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}
