import {
  CalendarEventSchema,
  SharedFileItemSchema,
  type CalendarEvent,
  type SharedFileItem,
} from "@/types/workspace";

export const CALENDAR_STORAGE_KEY = "mango-people:calendar:v1";
export const FILES_STORAGE_KEY = "mango-people:files:v1";

const NOW = "2026-11-27T08:00:00.000Z";

export const STARTER_CALENDAR_EVENTS: CalendarEvent[] = [
  {
    id: "evt-empire-site",
    title: "Empire Land & Builder Walkthrough",
    date: "2026-11-28",
    time: "11:00",
    category: "meeting",
    folder: "empire",
    notes: "Review plot frontage, joint venture split, and digital deck.",
    completed: false,
    createdAt: NOW,
  },
  {
    id: "evt-yt-shoot",
    title: "Shoot 60s Vibecoding CRM Demo",
    date: "2026-11-29",
    time: "15:30",
    category: "shoot",
    folder: "cashflow",
    notes: "Show Home Bento, Mango Space pillars, and live funnel stages.",
    completed: false,
    createdAt: NOW,
  },
  {
    id: "evt-weekly-funnel",
    title: "Weekly Mango People Funnel & Cashflow Review",
    date: "2026-12-01",
    time: "10:00",
    category: "deadline",
    folder: "general",
    notes: "Audit active leads, outreach conversions, and priority tasks.",
    completed: false,
    createdAt: NOW,
  },
  {
    id: "evt-client-mvp",
    title: "Next.js + Supabase MVP Delivery Milestone",
    date: "2026-12-04",
    time: "18:00",
    category: "follow-up",
    folder: "cashflow",
    notes: "Send live Vercel preview link and collect retainer milestone.",
    completed: false,
    createdAt: NOW,
  },
];

export const STARTER_SHARED_FILES: SharedFileItem[] = [
  {
    id: "file-jv-term-sheet",
    name: "Empire-Real-Estate-JV-Brief.txt",
    category: "Contracts",
    mimeType: "text/plain",
    sizeLabel: "2 KB",
    dataUrl:
      "data:text/plain;charset=utf-8," +
      encodeURIComponent(
        "MANGO PEOPLE - EMPIRE JOINT VENTURE BRIEF\n\n1. Partner Roles: Property & Capital / Digital Growth & Ops\n2. Lead Verification: Mango Space CRM pipeline\n3. Milestone Review: Monthly cashflow & valuation check-in"
      ),
    folder: "empire",
    notes: "Starter outline for property builder & investor partnerships.",
    createdAt: NOW,
  },
  {
    id: "file-yt-script",
    name: "Vibecoding-YouTube-Launch-Script.md",
    category: "Scripts",
    mimeType: "text/markdown",
    sizeLabel: "1 KB",
    dataUrl:
      "data:text/markdown;charset=utf-8," +
      encodeURIComponent(
        "# Vibecoding Offer Script\n\n## Hook\nHere is how we turn a raw idea into a deployed Next.js + Supabase CRM in days.\n\n## Call to Action\nBook a sprint slot via Mango Leads."
      ),
    folder: "cashflow",
    notes: "Hook, walkthrough pacing, and CTA for YouTube funnel.",
    createdAt: NOW,
  },
  {
    id: "file-funnel-checklist",
    name: "Outreach-Qualification-Sheet.txt",
    category: "Docs",
    mimeType: "text/plain",
    sizeLabel: "1 KB",
    dataUrl:
      "data:text/plain;charset=utf-8," +
      encodeURIComponent(
        "QUALIFICATION CRITERIA\n- Clear pain point\n- Decision maker access\n- Budget fit for 7-day sprint or JV equity"
      ),
    folder: "general",
    notes: "Quick qualifying rubric before booking calls.",
    createdAt: NOW,
  },
];

export function loadCalendarEvents(): CalendarEvent[] {
  if (typeof window === "undefined") return STARTER_CALENDAR_EVENTS;
  try {
    const raw = window.localStorage.getItem(CALENDAR_STORAGE_KEY);
    if (!raw) return STARTER_CALENDAR_EVENTS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return STARTER_CALENDAR_EVENTS;
    const valid = parsed
      .map((item) => CalendarEventSchema.safeParse(item))
      .filter((res) => res.success)
      .map((res) => res.data);
    return valid.length > 0 ? valid : STARTER_CALENDAR_EVENTS;
  } catch {
    return STARTER_CALENDAR_EVENTS;
  }
}

export function saveCalendarEvents(events: CalendarEvent[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CALENDAR_STORAGE_KEY, JSON.stringify(events));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadSharedFiles(): SharedFileItem[] {
  if (typeof window === "undefined") return STARTER_SHARED_FILES;
  try {
    const raw = window.localStorage.getItem(FILES_STORAGE_KEY);
    if (!raw) return STARTER_SHARED_FILES;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return STARTER_SHARED_FILES;
    const valid = parsed
      .map((item) => SharedFileItemSchema.safeParse(item))
      .filter((res) => res.success)
      .map((res) => res.data);
    return valid.length > 0 ? valid : STARTER_SHARED_FILES;
  } catch {
    return STARTER_SHARED_FILES;
  }
}

export function saveSharedFiles(files: SharedFileItem[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(FILES_STORAGE_KEY, JSON.stringify(files));
  } catch {
    // Ignore storage quota errors
  }
}
