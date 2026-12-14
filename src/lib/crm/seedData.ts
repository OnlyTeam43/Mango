import type {
  CrmChannelSource,
  CrmPipelineStageConfig,
  CrmPlatformState,
} from "@/types/crmPlatform";

export const CRM_PLATFORM_STORAGE_KEY = "mango_multi_agent_crm_v2";

export const CHANNEL_META: Record<
  CrmChannelSource,
  { label: string; short: string; color: string }
> = {
  instagram_dm: { label: "Instagram DM", short: "IG DM", color: "#E1306C" },
  instagram_comment: { label: "IG Comment", short: "IG Post", color: "#C13584" },
  whatsapp: { label: "WhatsApp", short: "WhatsApp", color: "#25D366" },
  facebook_ad: { label: "Meta Lead Ad", short: "Meta Ad", color: "#1877F2" },
  google_ad: { label: "Google Ads", short: "Google Ad", color: "#4285F4" },
  website_chat: { label: "Website Chat", short: "Web Chat", color: "#FF9F0A" },
  website_form: { label: "Website Form", short: "Web Form", color: "#FF6B4A" },
  linkedin: { label: "LinkedIn", short: "LinkedIn", color: "#0A66C2" },
  youtube: { label: "YouTube", short: "YouTube", color: "#FF0000" },
  email: { label: "Email", short: "Email", color: "#AF52DE" },
  webhook: { label: "Webhook / API", short: "API", color: "#86868B" },
};

export const DEFAULT_PIPELINE_STAGES: CrmPipelineStageConfig[] = [
  { id: "new_lead", label: "New Lead", color: "#86868B", probability: 15, order: 1 },
  { id: "contacted", label: "Contacted", color: "#FF9F0A", probability: 30, order: 2 },
  { id: "qualified", label: "Qualified", color: "#FFB340", probability: 55, order: 3 },
  { id: "proposal_sent", label: "Proposal Sent", color: "#FF6B4A", probability: 75, order: 4 },
  { id: "negotiation", label: "Negotiation", color: "#AF52DE", probability: 90, order: 5 },
  { id: "won", label: "Won", color: "#30D158", probability: 100, order: 6 },
  { id: "lost", label: "Lost", color: "#FF375F", probability: 0, order: 7 },
];

export const STARTER_CRM_PLATFORM_STATE: CrmPlatformState = {
  brandProfile: {
    id: "brand_v1",
    version: 1,
    companyName: "",
    industry: "",
    productsServices: [],
    pricingRules: "",
    usps: [],
    targetAudience: "",
    faqs: [],
    policies: {
      refund: "",
      shipping: "",
      sla: "",
    },
    voice: {
      tone: "friendly-human",
      dos: [
        "Use the lead's first name naturally",
        "Keep replies concise and human",
      ],
      donts: [
        "Never invent pricing, timelines, or guarantees not present in Brand Memory",
      ],
      bannedWords: [],
      signature: "",
      languagesSupported: ["English"],
      sampleApprovedMessages: [],
    },
    updatedAt: new Date(0).toISOString(),
    updatedBy: "Workspace",
  },
  brandHistory: [],
  knowledgeDocs: [],
  contacts: [],
  stages: DEFAULT_PIPELINE_STAGES,
  deals: [],
  automations: [],
  approvals: [],
  tickets: [],
  segments: [],
  campaigns: [],
  notes: [],
  tasks: [],
  team: [],
  integrations: [
    {
      id: "int_instagram",
      name: "Instagram Graph (DM, Comments & Story Replies)",
      category: "social",
      connected: false,
      webhookPath: "/api/crm/webhooks/instagram",
      configSummary: "Meta Graph webhook; configure CRM_META_VERIFY_TOKEN to verify",
      leadsCapturedCount: 0,
    },
    {
      id: "int_whatsapp",
      name: "WhatsApp Business Cloud API",
      category: "social",
      connected: false,
      webhookPath: "/api/crm/webhooks/whatsapp",
      configSummary: "24h session replies + approved templates; WhatsApp Phone ID ready",
      leadsCapturedCount: 0,
    },
    {
      id: "int_meta_ads",
      name: "Meta Lead Ads (FB + IG Forms)",
      category: "ads",
      connected: false,
      webhookPath: "/api/crm/leads/capture",
      configSummary: "Instant leadgen capture + Brand Memory reply",
      leadsCapturedCount: 0,
    },
    {
      id: "int_google_ads",
      name: "Google Ads Lead Forms",
      category: "ads",
      connected: false,
      webhookPath: "/api/crm/leads/capture",
      configSummary: "Google webhook key verification + source attribution",
      leadsCapturedCount: 0,
    },
    {
      id: "int_website_widget",
      name: "Website Chat Widget & Form Snippet",
      category: "website",
      connected: false,
      webhookPath: "/api/crm/leads/capture",
      configSummary: "Direct REST webhook for website forms and chat",
      leadsCapturedCount: 0,
    },
    {
      id: "int_gmail_cal",
      name: "Gmail / Outlook + Google Calendar",
      category: "email_calendar",
      connected: false,
      webhookPath: "/api/crm/integrations/google",
      configSummary: "Two-way email sync + demo booking links",
      leadsCapturedCount: 0,
    },
    {
      id: "int_shopify_erp",
      name: "Shopify / WooCommerce + Zoho Books / Tally",
      category: "commerce_erp",
      connected: false,
      webhookPath: "/api/crm/integrations/commerce",
      configSummary: "Order history sync + invoice links",
      leadsCapturedCount: 0,
    },
    {
      id: "int_slack_zapier",
      name: "Slack, Telephony & Zapier / REST Webhooks",
      category: "collab",
      connected: false,
      webhookPath: "/api/crm/openapi.json",
      configSummary: "Slack alerts + OpenAPI 3.1 REST endpoints",
      leadsCapturedCount: 0,
    },
  ],
  auditLogs: [],
  agentMessages: [],
  scrapedGroups: [],
};

export function cloneStarterCrmState(): CrmPlatformState {
  return JSON.parse(JSON.stringify(STARTER_CRM_PLATFORM_STATE)) as CrmPlatformState;
}

export function loadCrmPlatformState(): CrmPlatformState {
  if (typeof window === "undefined") return cloneStarterCrmState();
  try {
    const raw = window.localStorage.getItem(CRM_PLATFORM_STORAGE_KEY);
    if (!raw) return cloneStarterCrmState();
    const parsed = JSON.parse(raw) as Partial<CrmPlatformState>;
    if (!parsed || !parsed.brandProfile || !Array.isArray(parsed.contacts)) {
      return cloneStarterCrmState();
    }
    return {
      ...cloneStarterCrmState(),
      ...parsed,
    };
  } catch {
    return cloneStarterCrmState();
  }
}

export function saveCrmPlatformState(state: CrmPlatformState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CRM_PLATFORM_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}
