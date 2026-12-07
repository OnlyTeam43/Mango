import { z } from "zod";

export const ThemePreferenceSchema = z.enum(["light", "dark", "system"]);
export type ThemePreference = z.infer<typeof ThemePreferenceSchema>;

export const WorkspaceRoleSchema = z.enum(["owner", "admin", "member", "guest"]);
export type WorkspaceRole = z.infer<typeof WorkspaceRoleSchema>;

export const MemberPresenceStatusSchema = z.enum([
  "online",
  "focus",
  "away",
  "offline",
]);
export type MemberPresenceStatus = z.infer<typeof MemberPresenceStatusSchema>;

export const DirectoryPersonSchema = z.object({
  id: z.string().min(1),
  type: z.literal("person"),
  name: z.string().min(1).max(120),
  role: z.string().min(1).max(120),
  handle: z.string().min(1).max(60),
  email: z.string().email().optional(),
  avatarUrl: z.string().url().optional(),
  avatarColor: z.string().min(1).default("#FF9F0A"),
  status: MemberPresenceStatusSchema.default("online"),
  timezone: z.string().max(64).optional(),
  bio: z.string().max(320).optional(),
  tags: z.array(z.string().max(40)).default([]),
  isFavorite: z.boolean().default(false),
  createdAt: z.string().datetime().optional(),
  updatedAt: z.string().datetime().optional(),
});
export type DirectoryPerson = z.infer<typeof DirectoryPersonSchema>;

export const SpaceVisibilitySchema = z.enum(["private", "team", "shared"]);
export type SpaceVisibility = z.infer<typeof SpaceVisibilitySchema>;

export const DirectorySpaceSchema = z.object({
  id: z.string().min(1),
  type: z.literal("space"),
  name: z.string().min(1).max(120),
  description: z.string().max(320).default(""),
  icon: z.string().max(32).default("sparkles"),
  color: z.string().min(1).default("#FF6B4A"),
  memberCount: z.number().int().min(0).default(1),
  visibility: SpaceVisibilitySchema.default("team"),
  pinned: z.boolean().default(false),
  tags: z.array(z.string().max(40)).default([]),
  createdAt: z.string().datetime().optional(),
  updatedAt: z.string().datetime().optional(),
});
export type DirectorySpace = z.infer<typeof DirectorySpaceSchema>;

export const DirectoryLinkSchema = z.object({
  id: z.string().min(1),
  type: z.literal("link"),
  title: z.string().min(1).max(140),
  url: z.string().url(),
  description: z.string().max(320).default(""),
  category: z.string().max(60).default("Resource"),
  addedBy: z.string().max(120).optional(),
  pinned: z.boolean().default(false),
  tags: z.array(z.string().max(40)).default([]),
  createdAt: z.string().datetime().optional(),
  updatedAt: z.string().datetime().optional(),
});
export type DirectoryLink = z.infer<typeof DirectoryLinkSchema>;

export const DirectoryEntrySchema = z.discriminatedUnion("type", [
  DirectoryPersonSchema,
  DirectorySpaceSchema,
  DirectoryLinkSchema,
]);
export type DirectoryEntry = z.infer<typeof DirectoryEntrySchema>;

export const ScratchpadNoteSchema = z.object({
  id: z.string().min(1),
  title: z.string().max(160).default("Untitled Idea"),
  content: z.string().max(20000).default(""),
  accent: z
    .enum(["mango", "amber", "coral", "rose", "plum", "neutral"])
    .default("mango"),
  pinned: z.boolean().default(false),
  tags: z.array(z.string().max(40)).default([]),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type ScratchpadNote = z.infer<typeof ScratchpadNoteSchema>;

export const FocusTaskPrioritySchema = z.enum(["low", "medium", "high"]);
export type FocusTaskPriority = z.infer<typeof FocusTaskPrioritySchema>;

export const FocusTaskSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1).max(240),
  completed: z.boolean().default(false),
  priority: FocusTaskPrioritySchema.default("medium"),
  dueLabel: z.string().max(60).optional(),
  assigneeName: z.string().max(120).optional(),
  spaceId: z.string().optional(),
  order: z.number().int().min(0).default(0),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type FocusTask = z.infer<typeof FocusTaskSchema>;

export const WorkspaceScratchpadStateSchema = z.object({
  notes: z.array(ScratchpadNoteSchema),
  focusTasks: z.array(FocusTaskSchema),
  activeNoteId: z.string().nullable().default(null),
});
export type WorkspaceScratchpadState = z.infer<
  typeof WorkspaceScratchpadStateSchema
>;

export const UpcomingModuleIdSchema = z.enum([
  "real-time-conversation",
  "collaboration",
  "projects-tasks",
  "mango-intelligence",
]);
export type UpcomingModuleId = z.infer<typeof UpcomingModuleIdSchema>;

export const UpcomingModuleStatusSchema = z.enum([
  "coming-soon",
  "in-preview",
  "planned",
]);
export type UpcomingModuleStatus = z.infer<typeof UpcomingModuleStatusSchema>;

export const UpcomingModuleSchema = z.object({
  id: UpcomingModuleIdSchema,
  title: z.string().min(1),
  shortTitle: z.string().min(1),
  tagline: z.string().min(1),
  description: z.string().min(1),
  highlights: z.array(z.string().min(1)).min(1),
  status: UpcomingModuleStatusSchema,
  eta: z.string().min(1),
  icon: z.enum([
    "message-circle",
    "users",
    "check-square",
    "file-text",
    "calendar-folder",
    "sparkles",
  ]),
  accentColor: z.string().min(1),
  badge: z.string().min(1),
});
export type UpcomingModule = z.infer<typeof UpcomingModuleSchema>;

export const WorkspaceSummarySchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(100),
  slug: z.string().min(1).max(80),
  tagline: z.string().max(160).optional(),
  plan: z.enum(["friends", "studio", "scale"]).default("friends"),
  memberCount: z.number().int().min(1).default(1),
});
export type WorkspaceSummary = z.infer<typeof WorkspaceSummarySchema>;

// ---------------------------------------------------------------------------
// Mango Space — Dual-Pillar Personal & Commercial CRM
// ---------------------------------------------------------------------------

export const CrmFolderSchema = z.enum(["empire", "cashflow"]);
export type CrmFolder = z.infer<typeof CrmFolderSchema>;

export const CrmRecordKindSchema = z.enum([
  "contact",
  "audience",
  "opportunity",
]);
export type CrmRecordKind = z.infer<typeof CrmRecordKindSchema>;

export const CrmStageSchema = z.enum([
  "lead",
  "researching",
  "contacted",
  "qualified",
  "proposal",
  "won",
  "on-hold",
]);
export type CrmStage = z.infer<typeof CrmStageSchema>;

export const CrmCustomFieldSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1).max(60),
  value: z.string().max(240),
});
export type CrmCustomField = z.infer<typeof CrmCustomFieldSchema>;

export const CrmInteractionSchema = z.object({
  id: z.string().min(1),
  note: z.string().min(1).max(1000),
  channel: z
    .enum(["note", "call", "email", "dm", "whatsapp", "meeting"])
    .default("note"),
  createdAt: z.string().datetime(),
});
export type CrmInteraction = z.infer<typeof CrmInteractionSchema>;

export const CrmRecordSchema = z.object({
  id: z.string().min(1),
  folder: CrmFolderSchema,
  track: z.string().min(1).max(80),
  kind: CrmRecordKindSchema.default("contact"),
  name: z.string().min(1).max(140),
  company: z.string().max(140).default(""),
  role: z.string().max(120).default(""),
  stage: CrmStageSchema.default("lead"),
  priority: FocusTaskPrioritySchema.default("medium"),
  estimatedValue: z.string().max(60).default(""),
  dealValueNumeric: z.number().min(0).default(0),
  probability: z.number().int().min(0).max(100).default(25),
  propertyType: z.string().max(80).default("Land & Plots"),
  followUpDate: z.string().max(32).default(""),
  expectedCloseDate: z.string().max(32).default(""),
  siteVisitDate: z.string().max(32).default(""),
  assignedTo: z.string().max(120).default(""),
  // Target Audience & ICP
  audienceSegment: z.string().max(160).default(""),
  industry: z.string().max(100).default(""),
  persona: z.string().max(160).default(""),
  location: z.string().max(120).default(""),
  painPoints: z.string().max(500).default(""),
  pitchAngle: z.string().max(500).default(""),
  // Contact info
  email: z.string().max(160).default(""),
  phone: z.string().max(60).default(""),
  whatsappNumber: z.string().max(60).default(""),
  website: z.string().max(240).default(""),
  socialHandle: z.string().max(160).default(""),
  // Notes, interactions & custom fields
  notes: z.string().max(4000).default(""),
  tags: z.array(z.string().max(40)).default([]),
  customFields: z.array(CrmCustomFieldSchema).default([]),
  interactions: z.array(CrmInteractionSchema).default([]),
  pinned: z.boolean().default(false),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type CrmRecord = z.infer<typeof CrmRecordSchema>;

export const CrmTeamRoleSchema = z.enum([
  "owner",
  "admin",
  "broker",
  "analyst",
  "viewer",
]);
export type CrmTeamRole = z.infer<typeof CrmTeamRoleSchema>;

export const CrmTeamMemberSchema = z.object({
  id: z.string().min(1),
  memberEmail: z.string().email(),
  memberName: z.string().max(120).default(""),
  role: CrmTeamRoleSchema.default("broker"),
  status: z.enum(["active", "invited"]).default("invited"),
  createdAt: z.string().datetime(),
});
export type CrmTeamMember = z.infer<typeof CrmTeamMemberSchema>;

export const CrmAutomationRuleSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(120),
  triggerEvent: z.enum(["lead_created", "stage_changed", "followup_due"]),
  triggerValue: z.string().max(80).default(""),
  actionType: z.enum([
    "schedule_followup",
    "tag_vip",
    "log_reminder",
    "notify_team",
  ]),
  actionValue: z.string().max(120).default(""),
  enabled: z.boolean().default(true),
  runsCount: z.number().int().min(0).default(0),
  createdAt: z.string().datetime(),
});
export type CrmAutomationRule = z.infer<typeof CrmAutomationRuleSchema>;

export const PillarPlanSchema = z.object({
  id: z.string().min(1),
  folder: CrmFolderSchema,
  title: z.string().min(1).max(160),
  milestone: z.string().max(500).default(""),
  targetDate: z.string().max(40).default(""),
  status: z.enum(["planned", "in-progress", "done"]).default("planned"),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type PillarPlan = z.infer<typeof PillarPlanSchema>;

export const DocChecklistItemSchema = z.object({
  id: z.string().min(1),
  text: z.string().min(1).max(240),
  done: z.boolean().default(false),
});
export type DocChecklistItem = z.infer<typeof DocChecklistItemSchema>;

export const WorkspaceDocSchema = z.object({
  id: z.string().min(1),
  parentId: z.string().nullable().default(null),
  folder: z.enum(["general", "empire", "cashflow"]).default("general"),
  title: z.string().min(1).max(160),
  content: z.string().max(40000).default(""),
  checklist: z.array(DocChecklistItemSchema).default([]),
  tags: z.array(z.string().max(40)).default([]),
  pinned: z.boolean().default(false),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type WorkspaceDoc = z.infer<typeof WorkspaceDocSchema>;

export const CalendarEventCategorySchema = z.enum([
  "meeting",
  "deadline",
  "shoot",
  "follow-up",
]);
export type CalendarEventCategory = z.infer<
  typeof CalendarEventCategorySchema
>;

export const CalendarEventSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1).max(160),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time: z.string().max(20).default("10:00"),
  category: CalendarEventCategorySchema.default("meeting"),
  folder: z.enum(["general", "empire", "cashflow"]).default("general"),
  notes: z.string().max(1000).default(""),
  completed: z.boolean().default(false),
  createdAt: z.string().datetime(),
});
export type CalendarEvent = z.infer<typeof CalendarEventSchema>;

export const SharedFileCategorySchema = z.enum([
  "Images",
  "Docs",
  "Scripts",
  "Contracts",
  "Other",
]);
export type SharedFileCategory = z.infer<typeof SharedFileCategorySchema>;

export const SharedFileItemSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(180),
  category: SharedFileCategorySchema.default("Docs"),
  mimeType: z.string().max(120).default("text/plain"),
  sizeLabel: z.string().max(40).default("Local"),
  dataUrl: z.string().optional(),
  externalUrl: z.string().optional(),
  folder: z.enum(["general", "empire", "cashflow"]).default("general"),
  notes: z.string().max(600).default(""),
  createdAt: z.string().datetime(),
});
export type SharedFileItem = z.infer<typeof SharedFileItemSchema>;
