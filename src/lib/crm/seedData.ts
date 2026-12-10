import type {
  CrmChannelSource,
  CrmPipelineStageConfig,
  CrmPlatformState,
} from "@/types/crmPlatform";

export const CRM_PLATFORM_STORAGE_KEY = "mango_multi_agent_crm_v1";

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

const nowIso = "2026-12-10T14:30:00.000Z";
const threeDaysAgo = "2026-12-06T10:15:00.000Z";
const fiveDaysAgo = "2026-12-04T09:00:00.000Z";

export const STARTER_CRM_PLATFORM_STATE: CrmPlatformState = {
  brandProfile: {
    id: "brand_v1",
    version: 1,
    companyName: "Mango People",
    industry: "Omnichannel Growth & AI SaaS",
    productsServices: [
      "Mango Growth Starter (₹1,999/mo — Instagram DM + WhatsApp auto-replies up to 2,000 leads)",
      "Mango Scale Pro (₹4,999/mo — Unlimited social/ad channels, custom Brand Memory RAG, CRM pipeline & team inbox)",
      "Done-With-You Funnel Setup (₹14,999 one-time — Meta Ads + WhatsApp Business API + Website chat onboarding)",
    ],
    pricingRules:
      "Starter is ₹1,999/mo, Scale Pro is ₹4,999/mo (annual billing saves 20%). Never offer unapproved custom discounts above 15% without human manager sign-off.",
    usps: [
      "Replies on Instagram DM & WhatsApp in under 15 seconds sounding completely human",
      "Reads verified Brand Memory + Knowledge Base so zero hallucinations happen",
      "Connects Meta Ads, Google Ads, Instagram, WhatsApp, and Website into one calm inbox",
    ],
    targetAudience:
      "D2C brands, digital agencies, educators, clinics, and service businesses getting daily leads from Instagram, WhatsApp, Meta Ads, and website forms.",
    faqs: [
      {
        q: "How fast can we connect Instagram and WhatsApp?",
        a: "Official Meta Cloud API + Instagram DM webhooks connect in about 10 minutes with zero coding.",
      },
      {
        q: "Will replies sound like a robot?",
        a: "No — every message uses your Brand Voice rules, short human pacing, and remembers previous chats with each lead.",
      },
      {
        q: "Can a human approve replies before sending?",
        a: "Yes, you can enable 1-click Human Approval per channel or let the AI auto-reply on routine FAQs.",
      },
    ],
    policies: {
      refund: "7-day full refund guarantee on monthly SaaS plans if onboarding hasn't launched.",
      shipping: "Digital SaaS provisioning is instant upon signup; custom funnel onboarding completes in 48 hours.",
      sla: "Pro support responds within 2 business hours; urgent channel outages are triaged in 30 minutes.",
    },
    voice: {
      tone: "friendly-human",
      dos: [
        "Use the lead's first name naturally",
        "Keep WhatsApp and Instagram replies crisp (1-3 short sentences)",
        "Reference their specific question or ad campaign",
        "End with one clear, low-pressure question",
      ],
      donts: [
        "Never write robotic walls of bullet points on WhatsApp or IG DM",
        "Never guess pricing or custom discounts not in Brand Memory",
        "Never pressure leads with fake urgency",
      ],
      bannedWords: ["synergy", "revolutionary", "guaranteed 10x", "act now or lose"],
      signature: "Warmly,\nAarav · Team Mango",
      languagesSupported: ["English", "Hinglish"],
      sampleApprovedMessages: [
        "Hey Ananya! Saw your comment on our Instagram reel — happy to share how Mango connects IG DMs straight to WhatsApp. Are you mainly handling DMs yourself right now?",
        "Hi Rohan, quick check-in on the WhatsApp automation setup we discussed earlier this week. Want me to send over the 2-minute walkthrough video?",
      ],
    },
    updatedAt: nowIso,
    updatedBy: "Aarav Verma (Admin)",
  },
  brandHistory: [],
  knowledgeDocs: [
    {
      id: "kdoc_1",
      title: "Instagram + WhatsApp Official API Onboarding Guide",
      sourceType: "pdf",
      sourceRef: "onboarding-ig-wa-v2.pdf",
      content:
        "To connect Instagram DMs and Comments, link an Instagram Professional account to your Facebook Page and authorize instagram_manage_messages webhook events. For WhatsApp Business Cloud API, verify your Meta Business Manager phone number, configure webhook verify token, and attach approved utility templates for 24h+ follow-ups.",
      chunkCount: 1,
      updatedAt: nowIso,
    },
    {
      id: "kdoc_2",
      title: "Pricing & Annual Discount Policy",
      sourceType: "upload",
      sourceRef: "pricing-2026.md",
      content:
        "Starter plan costs ₹1,999/month for up to 2,000 active contacts and 2 connected channels. Scale Pro costs ₹4,999/month with unlimited Instagram/WhatsApp/Ad leads, RAG knowledge base, and 5 team seats. Annual billing offers 20% off. Discounts exceeding 15% require manager approval.",
      chunkCount: 1,
      updatedAt: nowIso,
    },
  ],
  contacts: [
    {
      id: "con_ananya",
      name: "Ananya Sharma",
      email: "ananya@glowstudio.in",
      phone: "+91 98201 44120",
      instagramHandle: "@ananya.glowstudio",
      whatsappHandle: "+91 98201 44120",
      company: "Glow Studio D2C",
      role: "Founder",
      location: "Mumbai",
      source: "instagram_dm",
      campaignName: "IG Reel - Auto DM Funnel",
      tags: ["D2C", "High Intent", "Instagram"],
      customFields: { monthlyLeads: "600+", currentTool: "Manual Sheets" },
      aiScore: 91,
      aiScoreBreakdown: {
        fit: 32,
        engagement: 30,
        intent: 29,
        explanation:
          "Founder of active D2C brand receiving 600+ monthly DMs; asked directly about pricing & IG-to-WhatsApp speed.",
      },
      assignedToId: "tm_aarav",
      consentMarketing: true,
      consentUpdatedAt: nowIso,
      autoReplyEnabled: true,
      memory: {
        summary:
          "Reached out via Instagram DM after watching automation reel. Gets ~25 DMs/day and misses night leads.",
        preferences: ["Engaged via Instagram", "Wants WhatsApp handoff"],
        objections: ["Worried AI might sound robotic to skincare buyers"],
        pastPurchases: [],
        sentiment: "positive",
        lastUpdatedAt: nowIso,
      },
      messages: [
        {
          id: "msg_1",
          sender: "lead",
          channel: "instagram_dm",
          text: "Hey! Saw your reel. We get ~25 skincare DMs every night and miss half of them. Does this sound natural and what is the monthly pricing?",
          createdAt: "2026-12-10T14:12:00.000Z",
        },
        {
          id: "msg_2",
          sender: "ai_agent",
          channel: "instagram_dm",
          text: "Hey Ananya! Totally hear you — losing late-night DMs hurts. Replies use your exact brand tone & FAQs in 1-2 short sentences so buyers never feel like they're talking to a bot. Starter is ₹1,999/mo and Scale Pro is ₹4,999/mo. Should I share a live sample reply for skincare?",
          createdAt: "2026-12-10T14:13:00.000Z",
          approvedBy: "Auto (Brand Memory)",
          groundedFromMemory: true,
        },
        {
          id: "msg_3",
          sender: "lead",
          channel: "instagram_dm",
          text: "Yes please! Also can we connect our WhatsApp number so high-intent buyers move there?",
          createdAt: "2026-12-10T14:25:00.000Z",
        },
      ],
      timeline: [
        {
          id: "tl_1",
          type: "instagram",
          summary: "Captured automatically via Instagram DM keyword trigger ('REEL')",
          createdAt: "2026-12-10T14:12:00.000Z",
          actor: "Instagram Webhook",
        },
      ],
      createdAt: "2026-12-10T14:12:00.000Z",
      updatedAt: "2026-12-10T14:25:00.000Z",
    },
    {
      id: "con_rohan",
      name: "Rohan Malhotra",
      email: "rohan@fitpulse.co",
      phone: "+91 98112 77091",
      whatsappHandle: "+91 98112 77091",
      company: "FitPulse Coaching",
      role: "Growth Head",
      location: "Bengaluru",
      source: "whatsapp",
      campaignName: "Meta Click-to-WhatsApp Ad #4",
      tags: ["Fitness", "Meta Ads", "Needs Follow-up"],
      customFields: { adSpend: "₹1.2L/mo" },
      aiScore: 78,
      aiScoreBreakdown: {
        fit: 28,
        engagement: 24,
        intent: 26,
        explanation:
          "Clicked Meta WhatsApp ad for coaching funnel automation; hasn't replied in 4 days.",
      },
      assignedToId: "tm_neha",
      consentMarketing: true,
      consentUpdatedAt: threeDaysAgo,
      autoReplyEnabled: false,
      memory: {
        summary:
          "Came from Meta Click-to-WhatsApp ad. Wants automated qualification for 1-on-1 fitness coaching leads.",
        preferences: ["Prefers WhatsApp updates"],
        objections: ["Asked about 7-day refund policy before annual commitment"],
        pastPurchases: [],
        sentiment: "hesitant",
        lastUpdatedAt: threeDaysAgo,
      },
      messages: [
        {
          id: "msg_r1",
          sender: "lead",
          channel: "whatsapp",
          text: "Hi, saw your Meta ad. We run click-to-WhatsApp ads and need an agent that qualifies weight-loss leads before our coaches call. Also what's your refund policy?",
          createdAt: threeDaysAgo,
        },
        {
          id: "msg_r2",
          sender: "human_teammate",
          channel: "whatsapp",
          text: "Hi Rohan! Yes, Mango qualifies leads over WhatsApp and assigns hot ones straight to your coaches. We offer a 7-day full refund on monthly plans before onboarding launches.",
          createdAt: threeDaysAgo,
        },
      ],
      timeline: [
        {
          id: "tl_r1",
          type: "whatsapp",
          summary: "Lead created from Meta Click-to-WhatsApp Ad #4",
          createdAt: threeDaysAgo,
          actor: "WhatsApp Cloud API",
        },
      ],
      createdAt: threeDaysAgo,
      updatedAt: threeDaysAgo,
    },
    {
      id: "con_meera",
      name: "Meera Nair",
      email: "meera@craftwave.design",
      phone: "+91 97400 88210",
      company: "CraftWave Agency",
      role: "Managing Partner",
      location: "Kochi",
      source: "website_chat",
      campaignName: "Organic Pricing Page",
      tags: ["Agency", "Website", "Customer"],
      customFields: { seatsNeeded: "4" },
      aiScore: 86,
      aiScoreBreakdown: {
        fit: 30,
        engagement: 29,
        intent: 27,
        explanation: "Existing starter workspace exploring Scale Pro upgrade for 4 clients.",
      },
      assignedToId: "tm_aarav",
      consentMarketing: true,
      consentUpdatedAt: fiveDaysAgo,
      autoReplyEnabled: true,
      memory: {
        summary:
          "Starter customer from website chat exploring multi-brand setup and custom WhatsApp verification.",
        preferences: ["Interested in live demo", "Email summaries"],
        objections: [],
        pastPurchases: ["Mango Growth Starter (₹1,999/mo)"],
        sentiment: "positive",
        lastUpdatedAt: fiveDaysAgo,
      },
      messages: [
        {
          id: "msg_m1",
          sender: "lead",
          channel: "website_chat",
          text: "Hi! Can our 4-person agency manage both client Instagram DMs and WhatsApp from one Scale Pro plan?",
          createdAt: fiveDaysAgo,
        },
      ],
      timeline: [
        {
          id: "tl_m1",
          type: "purchase",
          summary: "Purchased Mango Growth Starter (₹1,999/mo)",
          createdAt: fiveDaysAgo,
          actor: "Billing",
        },
      ],
      createdAt: fiveDaysAgo,
      updatedAt: fiveDaysAgo,
    },
    {
      id: "con_kabir",
      name: "Kabir Sethi",
      email: "kabir@aurahomes.in",
      phone: "+91 99105 33019",
      company: "Aura Homes",
      role: "Director",
      location: "Gurugram",
      source: "facebook_ad",
      campaignName: "Meta Lead Form - Q4",
      tags: ["Meta Lead Form", "Overdue"],
      customFields: { budget: "Scale Pro" },
      aiScore: 68,
      aiScoreBreakdown: {
        fit: 24,
        engagement: 21,
        intent: 23,
        explanation: "Submitted Meta Lead Form 5 days ago; needs gentle re-engagement.",
      },
      assignedToId: "tm_neha",
      consentMarketing: true,
      consentUpdatedAt: fiveDaysAgo,
      autoReplyEnabled: true,
      memory: {
        summary: "Submitted Meta Lead Form looking for Google Ads + website form instant callback.",
        preferences: ["Wants Hindi/Hinglish WhatsApp follow-up"],
        objections: ["Didn't pick up initial phone call"],
        pastPurchases: [],
        sentiment: "neutral",
        lastUpdatedAt: fiveDaysAgo,
      },
      messages: [
        {
          id: "msg_k1",
          sender: "lead",
          channel: "facebook_ad",
          text: "Submitted Lead Form: Looking for automated WhatsApp reply in Hinglish within 30 seconds of website form submission.",
          createdAt: fiveDaysAgo,
        },
      ],
      timeline: [
        {
          id: "tl_k1",
          type: "chat",
          summary: "Meta Lead Form webhook captured lead",
          createdAt: fiveDaysAgo,
          actor: "Meta Lead Ads",
        },
      ],
      createdAt: fiveDaysAgo,
      updatedAt: fiveDaysAgo,
    },
  ],
  stages: DEFAULT_PIPELINE_STAGES,
  deals: [
    {
      id: "deal_1",
      title: "Glow Studio — Scale Pro + IG/WA Setup",
      contactId: "con_ananya",
      stageId: "qualified",
      value: 59988,
      probability: 65,
      expectedCloseDate: "2026-12-20",
      ownerId: "tm_aarav",
      lastActivityAt: nowIso,
      stalledAlert: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "deal_2",
      title: "FitPulse — Annual Scale Funnel",
      contactId: "con_rohan",
      stageId: "proposal_sent",
      value: 47990,
      probability: 70,
      expectedCloseDate: "2026-12-18",
      ownerId: "tm_neha",
      lastActivityAt: threeDaysAgo,
      stalledAlert: true,
      createdAt: threeDaysAgo,
      updatedAt: threeDaysAgo,
    },
    {
      id: "deal_3",
      title: "CraftWave — Agency Upgrade",
      contactId: "con_meera",
      stageId: "negotiation",
      value: 49990,
      probability: 90,
      expectedCloseDate: "2026-12-15",
      ownerId: "tm_aarav",
      lastActivityAt: nowIso,
      stalledAlert: false,
      createdAt: fiveDaysAgo,
      updatedAt: nowIso,
    },
    {
      id: "deal_4",
      title: "Earlier Trial Lead — Dropped (Budget Freeze)",
      contactId: "con_kabir",
      stageId: "lost",
      value: 23988,
      probability: 0,
      expectedCloseDate: "2026-11-30",
      lostReason: "Budget freeze until Q1",
      ownerId: "tm_neha",
      lastActivityAt: fiveDaysAgo,
      stalledAlert: false,
      createdAt: fiveDaysAgo,
      updatedAt: fiveDaysAgo,
    },
  ],
  automations: [
    {
      id: "auto_1",
      name: "Instant Human IG DM / Story Reply",
      active: true,
      trigger: "inbound_message",
      conditionSummary: "Channel = Instagram DM & AI Intent Score >= 60",
      channelScope: "instagram_dm",
      actions: ["ai_draft_reply", "create_task"],
      requireHumanApproval: false,
      runsCount: 42,
      lastRunAt: nowIso,
    },
    {
      id: "auto_2",
      name: "3-Day Silent Lead WhatsApp Check-In",
      active: true,
      trigger: "no_reply_3d",
      conditionSummary: "No lead reply >= 72 hours & consentMarketing = true",
      channelScope: "whatsapp",
      actions: ["ai_draft_reply", "send_followup"],
      requireHumanApproval: true,
      runsCount: 11,
      lastRunAt: threeDaysAgo,
    },
    {
      id: "auto_3",
      name: "Meta / Google Ad Lead Auto-Score + Round-Robin",
      active: true,
      trigger: "lead_captured",
      conditionSummary: "Source in [Meta Lead Ad, Google Ads, Website Form]",
      channelScope: "all",
      actions: ["assign_round_robin", "ai_draft_reply"],
      requireHumanApproval: true,
      runsCount: 29,
      lastRunAt: nowIso,
    },
  ],
  approvals: [
    {
      id: "apr_1",
      toolName: "send_whatsapp_followup",
      riskReason: "Outbound re-engagement on inactive 4-day Meta Ad lead",
      contactId: "con_rohan",
      channel: "whatsapp",
      proposedPayload: { contactId: "con_rohan", channel: "whatsapp" },
      previewText:
        "Hey Rohan! Checking in on the FitPulse WhatsApp qualification setup — happy to share a quick 2-min demo clip whenever you have a spare moment.",
      status: "pending",
      requestedAt: nowIso,
    },
  ],
  tickets: [
    {
      id: "tkt_1",
      subject: "Meta Business Manager Webhook Verification Timeout",
      contactId: "con_meera",
      channel: "whatsapp",
      priority: "high",
      status: "in_progress",
      assignedToId: "tm_sara",
      slaFirstResponseDueAt: "2026-12-10T16:30:00.000Z",
      slaResolutionDueAt: "2026-12-11T14:30:00.000Z",
      messages: [
        {
          id: "tmsg_1",
          sender: "customer",
          body: "We verified our WhatsApp number but Meta webhook verify token returned a 403 once.",
          createdAt: nowIso,
        },
      ],
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ],
  segments: [
    {
      id: "seg_hot_ig_wa",
      name: "Hot Instagram & WhatsApp Leads (Score >= 75)",
      description: "High-intent leads captured from Instagram DMs and WhatsApp Ads",
      minScore: 75,
      sources: ["instagram_dm", "whatsapp"],
      matchCount: 2,
    },
    {
      id: "seg_silent_reengage",
      name: "Silent Leads (Re-engage Campaign)",
      description: "Meta/Google Ad leads awaiting follow-up reply",
      minScore: 50,
      sources: ["facebook_ad", "google_ad", "whatsapp"],
      matchCount: 2,
    },
  ],
  campaigns: [
    {
      id: "cmp_1",
      name: "December IG-to-WhatsApp Funnel Demo Invite",
      channel: "whatsapp",
      segmentId: "seg_hot_ig_wa",
      status: "running",
      subjectOrHook: "2-min live Instagram -> WhatsApp AI demo",
      variantA: "Hey {{first_name}}! Want to test our live Instagram-to-WhatsApp human responder on your own number?",
      variantB: "Hi {{first_name}}, quick question — should I send a sample skincare/D2C reply flow for your page?",
      sentCount: 148,
      openRate: 84,
      clickRate: 39,
      conversions: 19,
      attributedRevenue: 94981,
      createdAt: threeDaysAgo,
    },
  ],
  notes: [
    {
      id: "note_1",
      entityType: "contact",
      entityId: "con_ananya",
      authorId: "tm_aarav",
      body: "@Neha please prep a skincare IG DM sample flow before Ananya's call tomorrow.",
      mentions: ["Neha"],
      createdAt: nowIso,
    },
  ],
  tasks: [
    {
      id: "tsk_1",
      title: "Send skincare IG-to-WhatsApp sample to Ananya",
      contactId: "con_ananya",
      assignedToId: "tm_aarav",
      dueAt: "2026-12-11",
      done: false,
    },
    {
      id: "tsk_2",
      title: "Follow up on FitPulse 4-day silent quote",
      contactId: "con_rohan",
      assignedToId: "tm_neha",
      dueAt: "2026-12-11",
      done: false,
    },
  ],
  team: [
    {
      id: "tm_aarav",
      name: "Aarav Verma",
      email: "aarav@mangopeople.app",
      role: "admin",
      skills: ["instagram", "d2c", "enterprise"],
      territory: "West & South India",
      activeLoad: 2,
    },
    {
      id: "tm_neha",
      name: "Neha Kapoor",
      email: "neha@mangopeople.app",
      role: "sales",
      skills: ["whatsapp", "meta_ads", "hinglish"],
      territory: "North India",
      activeLoad: 2,
    },
    {
      id: "tm_sara",
      name: "Sara Khan",
      email: "sara@mangopeople.app",
      role: "support",
      skills: ["webhook_debug", "onboarding", "sla"],
      territory: "All",
      activeLoad: 1,
    },
    {
      id: "tm_dev",
      name: "Dev Joshi",
      email: "dev@mangopeople.app",
      role: "marketing",
      skills: ["meta_ads", "email_drips", "ab_testing"],
      territory: "All",
      activeLoad: 1,
    },
  ],
  integrations: [
    {
      id: "int_instagram",
      name: "Instagram Graph (DM, Comments & Story Replies)",
      category: "social",
      connected: true,
      webhookPath: "/api/crm/webhooks/instagram",
      configSummary: "Meta Graph v21 webhook ready; verify token via CRM_META_VERIFY_TOKEN",
      leadsCapturedCount: 184,
    },
    {
      id: "int_whatsapp",
      name: "WhatsApp Business Cloud API",
      category: "social",
      connected: true,
      webhookPath: "/api/crm/webhooks/whatsapp",
      configSummary: "24h session replies + approved templates; WhatsApp Phone ID env-ready",
      leadsCapturedCount: 249,
    },
    {
      id: "int_meta_ads",
      name: "Meta Lead Ads (FB + IG Forms)",
      category: "ads",
      connected: true,
      webhookPath: "/api/crm/leads/capture",
      configSummary: "Instant leadgen pull + AI welcome message in Brand Voice",
      leadsCapturedCount: 97,
    },
    {
      id: "int_google_ads",
      name: "Google Ads Lead Forms",
      category: "ads",
      connected: true,
      webhookPath: "/api/crm/leads/capture",
      configSummary: "Google webhook key verification + source attribution",
      leadsCapturedCount: 54,
    },
    {
      id: "int_website_widget",
      name: "Website Chat Widget & Form Snippet",
      category: "website",
      connected: true,
      webhookPath: "/api/crm/leads/capture",
      configSummary: "Drop-in <script> embed + direct REST webhook for custom sites",
      leadsCapturedCount: 112,
    },
    {
      id: "int_gmail_cal",
      name: "Gmail / Outlook + Google Calendar",
      category: "email_calendar",
      connected: false,
      webhookPath: "/api/crm/integrations/google",
      configSummary: "Two-way email sync + instant demo booking links",
      leadsCapturedCount: 0,
    },
    {
      id: "int_shopify_erp",
      name: "Shopify / WooCommerce + Zoho Books / Tally",
      category: "commerce_erp",
      connected: false,
      webhookPath: "/api/crm/integrations/commerce",
      configSummary: "Order history sync into Lead Memory + invoice links",
      leadsCapturedCount: 0,
    },
    {
      id: "int_slack_zapier",
      name: "Slack, Telephony & Zapier / REST Webhooks",
      category: "collab",
      connected: true,
      webhookPath: "/api/crm/openapi.json",
      configSummary: "Slack deal alerts + full OpenAPI 3.1 REST endpoints",
      leadsCapturedCount: 31,
    },
  ],
  auditLogs: [
    {
      id: "aud_1",
      actorType: "main_agent",
      actorId: "CRM Main Agent",
      toolName: "draft_human_reply",
      targetSummary: "Replied to Ananya Sharma (Instagram DM) using Brand Memory v1 + Onboarding FAQ",
      approvalStatus: "auto",
      piiRedacted: true,
      createdAt: "2026-12-10T14:13:00.000Z",
    },
  ],
  agentMessages: [
    {
      id: "agm_welcome",
      role: "assistant",
      content:
        "I'm your active **CRM Main Agent** (Gemini + Brand Memory ready). Ask me to follow up with silent Instagram/WhatsApp leads, capture & score incoming ad leads, move pipeline deals, suggest ticket replies, or run natural-language revenue reports. Sales, Marketing & Support Node Agents are safely locked behind Phase 2 feature flags.",
      createdAt: nowIso,
    },
  ],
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
