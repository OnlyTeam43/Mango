import type { CrmFolder, CrmRecordKind, CrmStage } from "@/types/workspace";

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
}[] = [
  { id: "lead", label: "Lead", color: "#86868B" },
  { id: "researching", label: "Researching", color: "#AF52DE" },
  { id: "contacted", label: "Contacted", color: "#FF9F0A" },
  { id: "qualified", label: "Qualified", color: "#FFB340" },
  { id: "proposal", label: "Proposal", color: "#FF6B4A" },
  { id: "won", label: "Won / Active", color: "#30D158" },
  { id: "on-hold", label: "On Hold", color: "#FF375F" },
] as const;

export function getStageMeta(stage: CrmStage) {
  return CRM_STAGES.find((s) => s.id === stage) ?? CRM_STAGES[0];
}

export function getFolderMeta(folder: CrmFolder) {
  return CRM_FOLDERS.find((f) => f.id === folder) ?? CRM_FOLDERS[0];
}
