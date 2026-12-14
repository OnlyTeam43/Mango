import { z } from "zod";

export const CrmChannelSourceSchema = z.enum([
  "instagram_dm",
  "instagram_comment",
  "whatsapp",
  "facebook_ad",
  "google_ad",
  "website_chat",
  "website_form",
  "linkedin",
  "youtube",
  "email",
  "webhook",
]);
export type CrmChannelSource = z.infer<typeof CrmChannelSourceSchema>;

export const CrmRoleSchema = z.enum([
  "admin",
  "manager",
  "sales",
  "marketing",
  "support",
]);
export type CrmRole = z.infer<typeof CrmRoleSchema>;

export type LlmProviderName = "gemini" | "openai" | "anthropic" | "sandbox";

export type AgentNodeId =
  | "main"
  | "sales_node"
  | "marketing_node"
  | "support_node";

export interface AgentFeatureFlags {
  ENABLE_SALES_AGENT: boolean;
  ENABLE_MARKETING_AGENT: boolean;
  ENABLE_SUPPORT_AGENT: boolean;
}

export interface CrmBrandProfile {
  id: string;
  version: number;
  companyName: string;
  industry: string;
  productsServices: string[];
  pricingRules: string;
  usps: string[];
  targetAudience: string;
  faqs: { q: string; a: string }[];
  policies: {
    refund: string;
    shipping: string;
    sla: string;
  };
  voice: {
    tone: "friendly-human" | "consultative" | "formal" | "energetic";
    dos: string[];
    donts: string[];
    bannedWords: string[];
    signature: string;
    languagesSupported: string[];
    sampleApprovedMessages: string[];
  };
  updatedAt: string;
  updatedBy: string;
}

export interface CrmKnowledgeDoc {
  id: string;
  title: string;
  sourceType: "upload" | "url" | "faq" | "pdf";
  sourceRef: string;
  content: string;
  chunkCount: number;
  updatedAt: string;
}

export interface CrmKnowledgeChunk {
  id: string;
  docId: string;
  docTitle: string;
  content: string;
  embedding: number[];
  score?: number;
}

export interface CrmLeadMemory {
  summary: string;
  preferences: string[];
  objections: string[];
  pastPurchases: string[];
  sentiment: "positive" | "neutral" | "hesitant" | "urgent";
  lastUpdatedAt: string;
}

export interface CrmConversationMessage {
  id: string;
  sender: "lead" | "ai_agent" | "human_teammate" | "system";
  channel: CrmChannelSource;
  text: string;
  createdAt: string;
  approvedBy?: string;
  groundedFromMemory?: boolean;
}

export interface CrmTimelineEvent {
  id: string;
  type:
    | "call"
    | "email"
    | "whatsapp"
    | "instagram"
    | "meeting"
    | "chat"
    | "purchase"
    | "note"
    | "file"
    | "stage_change";
  summary: string;
  createdAt: string;
  actor: string;
}

export interface CrmContact {
  id: string;
  name: string;
  email: string;
  phone: string;
  whatsappHandle?: string;
  instagramHandle?: string;
  company: string;
  role: string;
  location: string;
  about?: string;
  approxDealPrice?: number;
  source: CrmChannelSource;
  campaignName?: string;
  tags: string[];
  customFields: Record<string, string>;
  aiScore: number;
  aiScoreBreakdown: {
    fit: number;
    engagement: number;
    intent: number;
    explanation: string;
  };
  assignedToId: string;
  consentMarketing: boolean;
  consentUpdatedAt: string;
  autoReplyEnabled: boolean;
  memory: CrmLeadMemory;
  messages: CrmConversationMessage[];
  timeline: CrmTimelineEvent[];
  createdAt: string;
  updatedAt: string;
}

export interface CrmPipelineStageConfig {
  id: string;
  label: string;
  color: string;
  probability: number;
  order: number;
}

export interface CrmDeal {
  id: string;
  title: string;
  contactId: string;
  stageId: string;
  value: number;
  probability: number;
  expectedCloseDate: string;
  lostReason?: string;
  ownerId: string;
  lastActivityAt: string;
  stalledAlert: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CrmAutomationRule {
  id: string;
  name: string;
  active: boolean;
  trigger:
    | "lead_captured"
    | "inbound_message"
    | "no_reply_3d"
    | "stage_changed"
    | "ticket_created";
  conditionSummary: string;
  channelScope: CrmChannelSource | "all";
  actions: ("ai_draft_reply" | "send_followup" | "create_task" | "assign_round_robin" | "create_ticket")[];
  requireHumanApproval: boolean;
  runsCount: number;
  lastRunAt?: string;
}

export interface CrmApprovalItem {
  id: string;
  toolName: string;
  riskReason: string;
  contactId?: string;
  channel?: CrmChannelSource;
  proposedPayload: Record<string, unknown>;
  previewText: string;
  status: "pending" | "approved" | "rejected";
  requestedAt: string;
  decidedBy?: string;
  decidedAt?: string;
}

export interface CrmTicket {
  id: string;
  subject: string;
  contactId: string;
  channel: CrmChannelSource;
  priority: "low" | "medium" | "high" | "urgent";
  status: "open" | "in_progress" | "escalated" | "resolved";
  assignedToId: string;
  slaFirstResponseDueAt: string;
  slaResolutionDueAt: string;
  resolutionNotes?: string;
  messages: {
    id: string;
    sender: "customer" | "agent" | "ai_suggestion";
    body: string;
    createdAt: string;
  }[];
  createdAt: string;
  updatedAt: string;
}

export interface CrmSegment {
  id: string;
  name: string;
  description: string;
  minScore?: number;
  sources?: CrmChannelSource[];
  tags?: string[];
  matchCount: number;
}

export interface CrmCampaign {
  id: string;
  name: string;
  channel: "email" | "whatsapp" | "instagram_dm";
  segmentId: string;
  status: "draft" | "running" | "completed";
  subjectOrHook: string;
  variantA: string;
  variantB?: string;
  sentCount: number;
  openRate: number;
  clickRate: number;
  conversions: number;
  attributedRevenue: number;
  createdAt: string;
}

export interface CrmInternalNote {
  id: string;
  entityType: "contact" | "deal" | "ticket";
  entityId: string;
  authorId: string;
  body: string;
  mentions: string[];
  createdAt: string;
}

export interface CrmTask {
  id: string;
  title: string;
  contactId?: string;
  assignedToId: string;
  dueAt: string;
  done: boolean;
}

export interface CrmTeamMember {
  id: string;
  name: string;
  email: string;
  role: CrmRole;
  skills: string[];
  territory: string;
  activeLoad: number;
}

export interface CrmIntegrationConnector {
  id: string;
  name: string;
  category: "social" | "ads" | "website" | "email_calendar" | "commerce_erp" | "collab";
  connected: boolean;
  webhookPath?: string;
  configSummary: string;
  leadsCapturedCount: number;
}

export interface CrmAuditLog {
  id: string;
  actorType: "main_agent" | "node_agent" | "user" | "automation";
  actorId: string;
  toolName: string;
  targetSummary: string;
  approvalStatus: "auto" | "approved" | "pending" | "rejected" | "blocked_locked";
  piiRedacted: boolean;
  createdAt: string;
}

export interface CrmAgentMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  steps?: {
    tool: string;
    delegatedTo: AgentNodeId;
    status: "ok" | "pending_approval" | "locked_fallback";
    detail: string;
  }[];
  createdAt: string;
}

export interface CrmScrapedMember {
  phone: string;
  displayName?: string;
  capturedAt: string;
}

export interface CrmScrapedGroup {
  id: string;
  groupName: string;
  source: "whatsapp_group" | "text_import";
  members: CrmScrapedMember[];
  updatedAt: string;
}

export interface CrmPlatformState {
  brandProfile: CrmBrandProfile;
  brandHistory: CrmBrandProfile[];
  knowledgeDocs: CrmKnowledgeDoc[];
  contacts: CrmContact[];
  stages: CrmPipelineStageConfig[];
  deals: CrmDeal[];
  automations: CrmAutomationRule[];
  approvals: CrmApprovalItem[];
  tickets: CrmTicket[];
  segments: CrmSegment[];
  campaigns: CrmCampaign[];
  notes: CrmInternalNote[];
  tasks: CrmTask[];
  team: CrmTeamMember[];
  integrations: CrmIntegrationConnector[];
  auditLogs: CrmAuditLog[];
  agentMessages: CrmAgentMessage[];
  scrapedGroups?: CrmScrapedGroup[];
}
