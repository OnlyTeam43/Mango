import { PillarPlanSchema, type PillarPlan } from "@/types/workspace";

export const PILLAR_PLANS_STORAGE_KEY = "mango-people:pillar-plans:v1";

const NOW = "2026-11-27T08:00:00.000Z";

export const STARTER_PILLAR_PLANS: PillarPlan[] = [
  {
    id: "plan-empire-1",
    folder: "empire",
    title: "Build Relationships with 10 Regional Property Builders",
    milestone: "Audit upcoming commercial & villa launches, attend 2 site visits, map JV partners.",
    targetDate: "2026-12-30",
    status: "in-progress",
    createdAt: NOW,
    updatedAt: NOW,
  },
  {
    id: "plan-empire-2",
    folder: "empire",
    title: "Structure Deal Memo & Co-Investor Kit",
    milestone: "Package cashflow projections, legal checklist, and Mango Space digital showcase.",
    targetDate: "2027-01-15",
    status: "planned",
    createdAt: NOW,
    updatedAt: NOW,
  },
  {
    id: "plan-cashflow-1",
    folder: "cashflow",
    title: "Close 3 Vibecoding MVP Retainers",
    milestone: "Publish live Mango CRM walkthrough + reach out to 15 seed founders.",
    targetDate: "2026-12-15",
    status: "in-progress",
    createdAt: NOW,
    updatedAt: NOW,
  },
  {
    id: "plan-cashflow-2",
    folder: "cashflow",
    title: "Launch Weekly YouTube + Shorts Scripting Engine",
    milestone: "Ship 1 deep technical showcase & 3 short clips each week driving leads to funnel.",
    targetDate: "2026-12-20",
    status: "planned",
    createdAt: NOW,
    updatedAt: NOW,
  },
];

export function loadPillarPlans(): PillarPlan[] {
  if (typeof window === "undefined") return STARTER_PILLAR_PLANS;
  try {
    const raw = window.localStorage.getItem(PILLAR_PLANS_STORAGE_KEY);
    if (!raw) return STARTER_PILLAR_PLANS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return STARTER_PILLAR_PLANS;
    const valid = parsed
      .map((item) => PillarPlanSchema.safeParse(item))
      .filter((res) => res.success)
      .map((res) => res.data);
    return valid.length > 0 ? valid : STARTER_PILLAR_PLANS;
  } catch {
    return STARTER_PILLAR_PLANS;
  }
}

export function savePillarPlans(plans: PillarPlan[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      PILLAR_PLANS_STORAGE_KEY,
      JSON.stringify(plans)
    );
  } catch {
    // Ignore storage quota errors
  }
}
