import type { CrmFolder, CrmRecordKind, CrmStage, CrmTeamRole } from "@/types/workspace";

export const CRM_FOLDERS: readonly {
  id: CrmFolder;
  title: string;
  shortTitle: string;
  subtitle: string;
  accent: string;
  tracks: readonly string[];
}[] = [
  {
    id: "empire",
    title: "Long-Term · Empire Building",
    shortTitle: "Empire Building",
    subtitle: "Real estate, builders, owners, finance & bizdev",
    accent: "#FF9F0A",
    tracks: [
      "Real Estate",
      "Builders & Owners",
      "Personal Finance",
      "Business Dev",
      "Investors & Partners",
    ],
  },
  {
    id: "cashflow",
    title: "Short-Term · Financial Freedom",
    shortTitle: "Financial Freedom",
    subtitle: "Vibecoding apps, video editing & YouTube scripting",
    accent: "#FF375F",
    tracks: [
      "Web App / Vibecoding",
      "Video Editing",
      "YouTube & Scripting",
      "Quick Cashflow",
    ],
  },
] as const;

export const CRM_KINDS: readonly { id: CrmRecordKind; label: string }[] = [
  { id: "contact", label: "Person / Lead" },
  { id: "audience", label: "Target Audience" },
  { id: "opportunity", label: "Deal / Project" },
] as const;

export const CRM_STAGES: readonly {
  id: CrmStage;
  label: string;
  color: string;
  defaultProbability: number;
}[] = [
  { id: "lead", label: "Lead", color: "#86868B", defaultProbability: 15 },
  { id: "researching", label: "Researching", color: "#AF52DE", defaultProbability: 25 },
  { id: "contacted", label: "Contacted", color: "#FF9F0A", defaultProbability: 40 },
  { id: "qualified", label: "Qualified", color: "#FFB340", defaultProbability: 60 },
  { id: "proposal", label: "Proposal", color: "#FF6B4A", defaultProbability: 80 },
  { id: "won", label: "Won / Active", color: "#30D158", defaultProbability: 100 },
  { id: "on-hold", label: "On Hold", color: "#FF375F", defaultProbability: 10 },
] as const;

export const CRM_PROPERTY_TYPES = [
  "Land & Plots",
  "Residential Project",
  "Commercial",
  "Luxury Villas",
  "Industrial / Warehouse",
  "SaaS / Advisory",
] as const;

export const CRM_TEAM_ROLES: readonly {
  id: CrmTeamRole;
  label: string;
  permissions: string;
}[] = [
  { id: "owner", label: "Owner", permissions: "Full billing, team & pipeline control" },
  { id: "admin", label: "Admin", permissions: "Manage team, automations & all deals" },
  { id: "broker", label: "Broker / Deal Lead", permissions: "Create, edit & log deal outreach" },
  { id: "analyst", label: "Analyst", permissions: "Forecasting, research & enrichment" },
  { id: "viewer", label: "Viewer", permissions: "Read-only pipeline & reports" },
] as const;

export const OUTREACH_TEMPLATES = [
  {
    id: "builder-showcase",
    label: "Builder Digital Showcase Pitch",
    subject: "Quick idea for {company}'s upcoming project launch",
    body: "Hi {name},\n\nI studied {company}'s recent projects in {location} ({track}). We help regional builders showcase plots & villas cleanly for HNI buyers and investors.\n\nOpen to a 10-minute walkthrough or quick site intro this week?",
  },
  {
    id: "land-jv-intro",
    label: "Land & Investor JV Memo",
    subject: "JV & Capital Structuring Memo — {company}",
    body: "Hi {name},\n\nSharing our structured deal framework for {propertyType} opportunities. Let me know a good time to connect on ticket sizes and diligence timelines.",
  },
  {
    id: "site-visit",
    label: "Site Visit Confirmation",
    subject: "Confirming site visit — {company}",
    body: "Hi {name},\n\nConfirming our upcoming site walk & project review for {company}. Please share the exact pin or preferred time window.",
  },
  {
    id: "followup-nudge",
    label: "Friendly Follow-Up Nudge",
    subject: "Following up — {company}",
    body: "Hi {name},\n\nQuick follow-up on our earlier note regarding {track}. Happy to share an updated breakdown or jump on a brief call whenever convenient.",
  },
] as const;

export function getStageMeta(stage: CrmStage) {
  return CRM_STAGES.find((s) => s.id === stage) ?? CRM_STAGES[0];
}

export function getFolderMeta(folder: CrmFolder) {
  return CRM_FOLDERS.find((f) => f.id === folder) ?? CRM_FOLDERS[0];
}

export function formatInrCompact(amount: number): string {
  if (!amount || amount <= 0) return "₹0";
  if (amount >= 10_000_000) {
    return `₹${(amount / 10_000_000).toFixed(2).replace(/\.00$/, "")} Cr`;
  }
  if (amount >= 100_000) {
    return `₹${(amount / 100_000).toFixed(1).replace(/\.0$/, "")} L`;
  }
  return `₹${amount.toLocaleString("en-IN")}`;
}
