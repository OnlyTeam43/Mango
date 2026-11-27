import type { UpcomingModule, UpcomingModuleId } from "@/types/workspace";

export const BRAND = {
  name: "Mango People",
  shortName: "Mango",
  tagline: "Great ideas. Better together.",
  description:
    "A private collaboration platform for friends and small teams that scales calmly into a modern workspace.",
  domain: "mangopeople.app",
  supportEmail: "hello@mangopeople.app",
  colors: {
    light: {
      canvas: "#F5F5F7",
      surface: "#FFFFFF",
      textPrimary: "#1D1D1F",
      textSecondary: "#86868B",
      borderSubtle: "rgba(29, 29, 31, 0.08)",
    },
    dark: {
      canvas: "#0B0B0F",
      surface: "#15151A",
      textPrimary: "#F5F5F7",
      textSecondary: "#98989F",
      borderSubtle: "rgba(245, 245, 247, 0.1)",
    },
    accents: {
      goldenMango: "#FF9F0A",
      sunburstAmber: "#FFB340",
      ripeCoral: "#FF6B4A",
      tropicalRose: "#FF375F",
      sunsetPlum: "#AF52DE",
    },
    gradients: {
      iridescent:
        "linear-gradient(135deg, #FF9F0A 0%, #FFB340 28%, #FF6B4A 58%, #FF375F 84%, #AF52DE 100%)",
      warmGlow:
        "radial-gradient(circle at 20% 20%, rgba(255, 159, 10, 0.22), rgba(255, 107, 74, 0.12) 45%, rgba(175, 82, 222, 0.08) 80%, transparent 100%)",
    },
  },
} as const;

export const BRAND_VARIANTS = {
  themes: ["light", "dark", "system"] as const,
  surfaceCards: ["default", "elevated", "dark", "iridescent"] as const,
  pillButtons: ["primary", "mango", "glass", "outline", "ghost"] as const,
  cardRadii: {
    md: 20,
    lg: 24,
    xl: 28,
  } as const,
  workspaceTiers: [
    {
      id: "friends",
      label: "Friends & Circles",
      summary: "Private rooms, shared links, and lightweight focus.",
    },
    {
      id: "studio",
      label: "Small Teams",
      summary: "Structured projects, notes, and shared rituals.",
    },
    {
      id: "scale",
      label: "Commercial SaaS",
      summary: "Multi-workspace permissions, audit logs, and custom SSO.",
    },
  ] as const,
} as const;

export const UPCOMING_MODULES: readonly UpcomingModule[] = [
  {
    id: "real-time-conversation",
    title: "Real-time Conversation",
    shortTitle: "Conversations",
    tagline: "Calm channels and threads without notification noise.",
    description:
      "Fast, presence-aware group channels, direct threads, and lightweight emoji reactions designed so small teams stay aligned without living in endless chat.",
    highlights: [
      "Organized rooms with focused reply threads",
      "Typing presence and subtle, respectful mentions",
      "Pin key decisions straight to your workspace scratchpad",
    ],
    status: "in-preview",
    eta: "Phase 2",
    icon: "message-circle",
    accentColor: BRAND.colors.accents.goldenMango,
    badge: "Next Up",
  },
  {
    id: "collaboration",
    title: "Collaboration",
    shortTitle: "Collaboration",
    tagline: "Co-create live with shared presence and gentle handoffs.",
    description:
      "Multiplayer cursors, live workspace rituals, and shared review rooms where friends and teammates can brainstorm and refine ideas together in real time.",
    highlights: [
      "Live presence indicators across shared spaces",
      "Instant invite links with role-based permissions",
      "Shared reaction trails and activity digests",
    ],
    status: "coming-soon",
    eta: "Phase 2",
    icon: "users",
    accentColor: BRAND.colors.accents.sunburstAmber,
    badge: "Coming Soon",
  },
  {
    id: "projects-tasks",
    title: "Projects & Tasks",
    shortTitle: "Projects",
    tagline: "Clear milestones, calm boards, and effortless momentum.",
    description:
      "Move beyond sticky scratchpad checklists into structured projects with owners, target dates, task comments, and progress snapshots that stay lightweight.",
    highlights: [
      "Clean Bento project views and milestone tracking",
      "Inline task discussions and clear ownership",
      "Seamless promotion from Scratchpad focus items",
    ],
    status: "coming-soon",
    eta: "Phase 3",
    icon: "check-square",
    accentColor: BRAND.colors.accents.ripeCoral,
    badge: "Roadmap",
  },
  {
    id: "notes-docs",
    title: "Notes & Docs",
    shortTitle: "Docs",
    tagline: "Long-form thinking with Apple-grade typography and craft.",
    description:
      "Rich collaborative documents, meeting briefs, and team handbooks anchored right beside your directory and projects.",
    highlights: [
      "Distraction-free writing canvas with clean hierarchy",
      "Version history and scoped space sharing",
      "Embed links, tasks, and directory references",
    ],
    status: "coming-soon",
    eta: "Phase 3",
    icon: "file-text",
    accentColor: BRAND.colors.accents.tropicalRose,
    badge: "Roadmap",
  },
  {
    id: "calendar-files",
    title: "Calendar & Files",
    shortTitle: "Calendar & Files",
    tagline: "Shared schedules and a tidy vault for everything you ship.",
    description:
      "Coordinate team moments, launches, and hangouts alongside a fast, searchable file vault for decks, assets, and shared media.",
    highlights: [
      "Shared team calendar events with timezone clarity",
      "Protected file attachments scoped per workspace",
      "Quick preview cards linked directly in Spaces",
    ],
    status: "planned",
    eta: "Phase 4",
    icon: "calendar-folder",
    accentColor: BRAND.colors.accents.goldenMango,
    badge: "Planned",
  },
  {
    id: "mango-intelligence",
    title: "Mango Intelligence",
    shortTitle: "Intelligence",
    tagline: "Thoughtful, opt-in summaries that respect your privacy.",
    description:
      "Optional workspace synthesis—catch-up briefs, action extraction, and smart search—kept strictly secondary to human connection and team craft.",
    highlights: [
      "Opt-in catch-up digests after time away",
      "Private by design with workspace-scoped boundaries",
      "Zero clutter—only appears when you ask for it",
    ],
    status: "planned",
    eta: "Phase 5",
    icon: "sparkles",
    accentColor: BRAND.colors.accents.sunsetPlum,
    badge: "Future",
  },
] as const;

export function getUpcomingModuleById(
  id: UpcomingModuleId
): UpcomingModule | undefined {
  return UPCOMING_MODULES.find((mod) => mod.id === id);
}
