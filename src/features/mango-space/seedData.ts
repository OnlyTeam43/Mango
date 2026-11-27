import { CrmRecordSchema, type CrmRecord } from "@/types/workspace";

export const CRM_STORAGE_KEY = "mango-people:crm-space:v1";

const NOW = "2026-11-27T06:15:00.000Z";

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
    estimatedValue: "Long-term JV",
    followUpDate: "2026-12-03",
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
    track: "Personal Finance",
    kind: "audience",
    name: "HNI Angel & Property Investors",
    company: "Target Segment · Tier-1 Cities",
    role: "Private Capital & Co-Investors",
    stage: "lead",
    priority: "high",
    estimatedValue: "Strategic Capital",
    followUpDate: "2026-12-10",
    audienceSegment: "Founders & doctors investing in real estate",
    industry: "Private Wealth & Real Estate",
    persona: "Time-poor high earners seeking curated land/yield deals",
    location: "Mumbai / Delhi NCR / Bengaluru",
    painPoints:
      "Lack transparent deal diligence and trustworthy local operators.",
    pitchAngle:
      "Build credibility through crisp deal memos, financial breakdowns, and transparent tracking.",
    email: "",
    phone: "",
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
    estimatedValue: "$1,800",
    followUpDate: "2026-11-29",
    audienceSegment: "Seed-stage B2B founders needing rapid MVPs",
    industry: "Logistics SaaS",
    persona: "Non-technical founder wanting a fast, polished web app in 10 days",
    location: "Remote",
    painPoints:
      "Agencies quote 3 months and $15k; needs a clickable live app fast for demos.",
    pitchAngle:
      "Ship a Next.js + Supabase production MVP in 7–10 days via rapid vibecoding sprints.",
    email: "arjun@northstar.example",
    phone: "",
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
    estimatedValue: "$650 / mo",
    followUpDate: "2026-12-01",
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
    estimatedValue: "Channel Growth",
    followUpDate: "2026-11-30",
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
