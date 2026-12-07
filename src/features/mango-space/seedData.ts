import {
  CrmAutomationRuleSchema,
  CrmRecordSchema,
  CrmTeamMemberSchema,
  type CrmAutomationRule,
  type CrmRecord,
  type CrmTeamMember,
} from "@/types/workspace";

export const CRM_STORAGE_KEY = "mango-people:crm-space:v1";
export const TEAM_STORAGE_KEY = "mango-people:crm-team:v1";
export const AUTOMATIONS_STORAGE_KEY = "mango-people:crm-automations:v1";

const NOW = "2026-12-07T06:15:00.000Z";

export const STARTER_CRM_RECORDS: CrmRecord[] = [
  {
    id: "crm-empire-builder-1",
    folder: "empire",
    track: "Builders & Owners",
    kind: "contact",
    name: "Vikramaditya Rao",
    company: "Rao Urban Developers",
    role: "Managing Director & Builder",
    stage: "researching",
    priority: "high",
    estimatedValue: "₹4.5 Cr JV",
    dealValueNumeric: 45000000,
    probability: 35,
    propertyType: "Residential Project",
    followUpDate: "2026-12-07",
    expectedCloseDate: "2027-02-15",
    siteVisitDate: "2026-12-12",
    assignedTo: "Owner",
    audienceSegment: "Mid-to-luxury residential builders",
    industry: "Real Estate Development",
    persona: "Established regional builder expanding digital buyer reach",
    location: "Hyderabad / Bengaluru",
    painPoints:
      "Relies heavily on offline brokers; weak digital showcase and investor decks.",
    pitchAngle:
      "Offer a clean interactive project showcase + learn land acquisition & JV structuring.",
    email: "vikram@raourban.example",
    phone: "+91 98400 00112",
    whatsappNumber: "919840000112",
    website: "https://raourban.example",
    socialHandle: "linkedin.com/in/vikramrao",
    notes:
      "Study recent 3 projects before outreach. Focus on building trust and learning deal structure.",
    tags: ["Real Estate", "Builder", "Mentor"],
    customFields: [
      { id: "cf-1", label: "Portfolio Focus", value: "Residential Villas & Plots" },
      { id: "cf-2", label: "Goal", value: "Site visit & bizdev intro" },
    ],
    interactions: [
      {
        id: "int-1",
        channel: "note",
        note: "Mapped last two commercial launches and key partners.",
        createdAt: NOW,
      },
    ],
    pinned: true,
    createdAt: NOW,
    updatedAt: NOW,
  },
  {
    id: "crm-empire-audience-2",
    folder: "empire",
    track: "Investors & Partners",
    kind: "audience",
    name: "HNI Angel & Property Investors",
    company: "Tier-1 Private Syndicate",
    role: "Private Capital & Co-Investors",
    stage: "qualified",
    priority: "high",
    estimatedValue: "₹1.8 Cr Ticket",
    dealValueNumeric: 18000000,
    probability: 60,
    propertyType: "Land & Plots",
    followUpDate: "2026-12-10",
    expectedCloseDate: "2027-01-25",
    siteVisitDate: "",
    assignedTo: "Owner",
    audienceSegment: "Founders & doctors investing in real estate",
    industry: "Private Wealth & Real Estate",
    persona: "Time-poor high earners seeking curated land/yield deals",
    location: "Mumbai / Delhi NCR / Bengaluru",
    painPoints:
      "Lack transparent deal diligence and trustworthy local operators.",
    pitchAngle:
      "Build credibility through crisp deal memos, financial breakdowns, and transparent tracking.",
    email: "syndicate@hnicapital.example",
    phone: "+91 98200 11440",
    whatsappNumber: "919820011440",
    website: "",
    socialHandle: "",
    notes:
      "Segment to nurture over 12–24 months while building personal finance case studies.",
    tags: ["Target Audience", "Finance", "Capital"],
    customFields: [
      { id: "cf-3", label: "Ticket Range", value: "25L – 2Cr" },
    ],
    interactions: [],
    pinned: false,
    createdAt: NOW,
    updatedAt: NOW,
  },
  {
    id: "crm-cashflow-vibe-1",
    folder: "cashflow",
    track: "Web App / Vibecoding",
    kind: "opportunity",
    name: "SaaS MVP & Landing Build",
    company: "Northstar Logistics",
    role: "Arjun Mehta · Founder",
    stage: "proposal",
    priority: "high",
    estimatedValue: "₹1.5 L",
    dealValueNumeric: 150000,
    probability: 80,
    propertyType: "SaaS / Advisory",
    followUpDate: "2026-12-08",
    expectedCloseDate: "2026-12-18",
    siteVisitDate: "",
    assignedTo: "Owner",
    audienceSegment: "Seed-stage B2B founders needing rapid MVPs",
    industry: "Logistics SaaS",
    persona: "Non-technical founder wanting a fast, polished web app in 10 days",
    location: "Remote",
    painPoints:
      "Agencies quote 3 months and $15k; needs a clickable live app fast for demos.",
    pitchAngle:
      "Ship a Next.js + Supabase production MVP in 7–10 days via rapid vibecoding sprints.",
    email: "arjun@northstar.example",
    phone: "+91 98111 22334",
    whatsappNumber: "919811122334",
    website: "https://northstar.example",
    socialHandle: "@arjunbuilds",
    notes:
      "Send Loom walkthrough of Mango People UI quality to close this week.",
    tags: ["Vibecoding", "MVP", "Fast Cashflow"],
    customFields: [
      { id: "cf-4", label: "Stack", value: "Next.js + Supabase + Vercel" },
      { id: "cf-5", label: "Delivery", value: "10 Days" },
    ],
    interactions: [
      {
        id: "int-2",
        channel: "dm",
        note: "Shared initial scope & timeline; waiting on Friday feedback.",
        createdAt: NOW,
      },
    ],
    pinned: true,
    createdAt: NOW,
    updatedAt: NOW,
  },
  {
    id: "crm-cashflow-video-2",
    folder: "cashflow",
    track: "Video Editing",
    kind: "contact",
    name: "Sana Kapoor",
    company: "FinEdge YouTube (180K subs)",
    role: "Creator & Finance Educator",
    stage: "contacted",
    priority: "medium",
    estimatedValue: "₹55,000 / mo",
    dealValueNumeric: 55000,
    probability: 45,
    propertyType: "SaaS / Advisory",
    followUpDate: "2026-12-09",
    expectedCloseDate: "2026-12-22",
    siteVisitDate: "",
    assignedTo: "Owner",
    audienceSegment: "Finance & business YouTubers (50K–500K subs)",
    industry: "Creator Economy",
    persona: "Weekly long-form creator needing high-retention motion graphics & cuts",
    location: "Remote",
    painPoints:
      "Spending 12 hours editing per video; drop-off in the first 45 seconds.",
    pitchAngle:
      "Deliver punchy 45s hooks + clean Apple-style motion callouts + 48h turnaround.",
    email: "collab@finedge.example",
    phone: "",
    whatsappNumber: "",
    website: "",
    socialHandle: "youtube.com/@finedge",
    notes:
      "Sent a 60-second sample re-edit of her latest investing breakdown.",
    tags: ["Video Editing", "Retainer", "YouTube"],
    customFields: [
      { id: "cf-6", label: "Deliverables", value: "4 long-form + 8 shorts/mo" },
    ],
    interactions: [
      {
        id: "int-3",
        channel: "email",
        note: "Sent sample hook edit + retainer sheet.",
        createdAt: NOW,
      },
    ],
    pinned: false,
    createdAt: NOW,
    updatedAt: NOW,
  },
  {
    id: "crm-cashflow-yt-3",
    folder: "cashflow",
    track: "YouTube & Scripting",
    kind: "audience",
    name: "Personal Finance & Builder Channel",
    company: "Own YouTube Channel",
    role: "Scripting & Content Pipeline",
    stage: "won",
    priority: "high",
    estimatedValue: "₹2.4 L ARR",
    dealValueNumeric: 240000,
    probability: 100,
    propertyType: "SaaS / Advisory",
    followUpDate: "2026-12-07",
    expectedCloseDate: "2026-12-07",
    siteVisitDate: "",
    assignedTo: "Owner",
    audienceSegment: "Ambitious 18–32 builders, vibecoders & finance learners",
    industry: "Digital Media",
    persona: "Young builders wanting real estate, money & coding frameworks",
    location: "Global / India",
    painPoints:
      "Generic hype videos without real execution steps or case studies.",
    pitchAngle:
      "Document real builds, scripting breakdowns, and business conversations authentically.",
    email: "",
    phone: "",
    whatsappNumber: "",
    website: "",
    socialHandle: "@mangopeopleyt",
    notes:
      "Next 3 scripts: (1) Vibecoding a SaaS CRM, (2) How Builders Structure Land Deals, (3) 30-Day Cashflow Blueprint.",
    tags: ["YouTube", "Scripting", "Brand"],
    customFields: [
      { id: "cf-7", label: "Cadence", value: "1 Long + 3 Shorts / week" },
    ],
    interactions: [],
    pinned: true,
    createdAt: NOW,
    updatedAt: NOW,
  },
];

export const STARTER_TEAM_MEMBERS: CrmTeamMember[] = [
  {
    id: "tm-owner",
    memberEmail: "demo@mangopeople.app",
    memberName: "Workspace Owner",
    role: "owner",
    status: "active",
    createdAt: NOW,
  },
  {
    id: "tm-broker-1",
    memberEmail: "acquisitions@mangopeople.app",
    memberName: "Rohan Verma (Deals)",
    role: "broker",
    status: "active",
    createdAt: NOW,
  },
];

export const STARTER_AUTOMATIONS: CrmAutomationRule[] = [
  {
    id: "auto-proposal-followup",
    name: "Auto-schedule follow-up when stage enters Proposal",
    triggerEvent: "stage_changed",
    triggerValue: "proposal",
    actionType: "schedule_followup",
    actionValue: "+2 days",
    enabled: true,
    runsCount: 3,
    createdAt: NOW,
  },
  {
    id: "auto-builder-vip",
    name: "Auto-tag High-Value Builder & Investor leads",
    triggerEvent: "lead_created",
    triggerValue: "empire",
    actionType: "tag_vip",
    actionValue: "VIP Builder",
    enabled: true,
    runsCount: 5,
    createdAt: NOW,
  },
  {
    id: "auto-won-log",
    name: "Log Deal Won milestone note automatically",
    triggerEvent: "stage_changed",
    triggerValue: "won",
    actionType: "log_reminder",
    actionValue: "Deal closed — prepare onboarding & commission memo",
    enabled: true,
    runsCount: 1,
    createdAt: NOW,
  },
];

export function loadCrmRecords(): CrmRecord[] {
  if (typeof window === "undefined") return STARTER_CRM_RECORDS;
  try {
    const raw = window.localStorage.getItem(CRM_STORAGE_KEY);
    if (!raw) return STARTER_CRM_RECORDS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return STARTER_CRM_RECORDS;
    const valid = parsed
      .map((item) => CrmRecordSchema.safeParse(item))
      .filter((res) => res.success)
      .map((res) => res.data);
    return valid.length > 0 ? valid : STARTER_CRM_RECORDS;
  } catch {
    return STARTER_CRM_RECORDS;
  }
}

export function saveCrmRecords(records: CrmRecord[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CRM_STORAGE_KEY, JSON.stringify(records));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadCrmTeamMembers(): CrmTeamMember[] {
  if (typeof window === "undefined") return STARTER_TEAM_MEMBERS;
  try {
    const raw = window.localStorage.getItem(TEAM_STORAGE_KEY);
    if (!raw) return STARTER_TEAM_MEMBERS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return STARTER_TEAM_MEMBERS;
    const valid = parsed
      .map((item) => CrmTeamMemberSchema.safeParse(item))
      .filter((res) => res.success)
      .map((res) => res.data);
    return valid.length > 0 ? valid : STARTER_TEAM_MEMBERS;
  } catch {
    return STARTER_TEAM_MEMBERS;
  }
}

export function saveCrmTeamMembers(members: CrmTeamMember[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(TEAM_STORAGE_KEY, JSON.stringify(members));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadCrmAutomations(): CrmAutomationRule[] {
  if (typeof window === "undefined") return STARTER_AUTOMATIONS;
  try {
    const raw = window.localStorage.getItem(AUTOMATIONS_STORAGE_KEY);
    if (!raw) return STARTER_AUTOMATIONS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return STARTER_AUTOMATIONS;
    const valid = parsed
      .map((item) => CrmAutomationRuleSchema.safeParse(item))
      .filter((res) => res.success)
      .map((res) => res.data);
    return valid.length > 0 ? valid : STARTER_AUTOMATIONS;
  } catch {
    return STARTER_AUTOMATIONS;
  }
}

export function saveCrmAutomations(rules: CrmAutomationRule[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(AUTOMATIONS_STORAGE_KEY, JSON.stringify(rules));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Applies active CRM automation rules deterministically on lead creation or stage updates.
 */
export function applyCrmAutomations(
  record: CrmRecord,
  event: "lead_created" | "stage_changed",
  rules: CrmAutomationRule[]
): { record: CrmRecord; triggeredIds: string[] } {
  let updated = { ...record };
  const triggeredIds: string[] = [];
  const nowIso = new Date().toISOString();

  for (const rule of rules) {
    if (!rule.enabled || rule.triggerEvent !== event) continue;

    const matches =
      event === "stage_changed"
        ? updated.stage === rule.triggerValue
        : !rule.triggerValue || updated.folder === rule.triggerValue;

    if (!matches) continue;
    triggeredIds.push(rule.id);

    if (rule.actionType === "schedule_followup") {
      const target = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000)
        .toISOString()
        .slice(0, 10);
      updated = { ...updated, followUpDate: target };
    } else if (rule.actionType === "tag_vip") {
      const tag = rule.actionValue || "VIP";
      if (!updated.tags.includes(tag)) {
        updated = { ...updated, tags: [...updated.tags, tag] };
      }
    } else if (rule.actionType === "log_reminder") {
      updated = {
        ...updated,
        interactions: [
          {
            id: `auto-${Date.now().toString(36)}`,
            channel: "note",
            note: `[Auto] ${rule.actionValue || rule.name}`,
            createdAt: nowIso,
          },
          ...updated.interactions,
        ],
      };
    }
  }

  return { record: updated, triggeredIds };
}
