import { WorkspaceDocSchema, type WorkspaceDoc } from "@/types/workspace";

export const DOCS_STORAGE_KEY = "mango-people:docs:v1";

const NOW = "2026-11-27T08:00:00.000Z";

export const STARTER_DOCS: WorkspaceDoc[] = [
  {
    id: "doc-mango-playbook",
    parentId: null,
    folder: "general",
    title: "Mango People Operating Playbook",
    content:
      "# How We Build & Grow\n\nKeep daily priorities in Home Bento, track long-term Empire partnerships and short-term Cashflow sprints in Mango Space, and push AI research tables straight here via MCP.\n\n| Channel | Focus | Outcome |\n| :--- | :--- | :--- |\n| Mango Space · Empire | Builders & Real Estate | Joint Ventures |\n| Mango Space · Freedom | Vibecoding & YouTube | Fast Cashflow |\n| MCP Sync | Claude / ChatGPT / n8n | Zero copy-paste |\n\n## Weekly Rhythm\n- Monday: Pick 3 high-leverage outreach targets\n- Wednesday: Ship vibecoding / video deliverables\n- Friday: Review funnel conversions & channel scripts",
    checklist: [
      { id: "chk-1", text: "Update weekly outreach list", done: true },
      { id: "chk-2", text: "Outline next YouTube script", done: false },
    ],
    tags: ["Playbook", "Core"],
    pinned: true,
    createdAt: NOW,
    updatedAt: NOW,
  },
  {
    id: "doc-real-estate-research",
    parentId: "doc-mango-playbook",
    folder: "empire",
    title: "Real Estate & Builder Outreach Framework",
    content:
      "Key questions when meeting property owners & builders:\n\n1. How are current plots/projects marketed?\n2. Where do investor intros break down?\n3. What small digital or operational win earns trust first?",
    checklist: [
      { id: "chk-3", text: "Research 5 regional builders", done: false },
    ],
    tags: ["Empire", "Real Estate"],
    pinned: false,
    createdAt: NOW,
    updatedAt: NOW,
  },
  {
    id: "doc-youtube-scripts",
    parentId: null,
    folder: "cashflow",
    title: "YouTube Scripts & Vibecoding Offers",
    content:
      "## Video Hook Formula\n- 0:00–0:20: Show the finished result first\n- 0:20–1:00: Explain the problem clearly\n- 1:00+: Walkthrough with crisp pacing\n\n## Vibecoding MVP Offer\nShip a clean Next.js + Supabase production MVP in 7–10 days.",
    checklist: [
      { id: "chk-4", text: "Record 60s CRM walkthrough demo", done: false },
    ],
    tags: ["YouTube", "Vibecoding"],
    pinned: true,
    createdAt: NOW,
    updatedAt: NOW,
  },
];

export function loadWorkspaceDocs(): WorkspaceDoc[] {
  if (typeof window === "undefined") return STARTER_DOCS;
  try {
    const raw = window.localStorage.getItem(DOCS_STORAGE_KEY);
    if (!raw) return STARTER_DOCS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return STARTER_DOCS;
    const valid = parsed
      .map((d) => WorkspaceDocSchema.safeParse(d))
      .filter((r) => r.success)
      .map((r) => r.data);
    return valid.length > 0 ? valid : STARTER_DOCS;
  } catch {
    return STARTER_DOCS;
  }
}

export function saveWorkspaceDocs(docs: WorkspaceDoc[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(DOCS_STORAGE_KEY, JSON.stringify(docs));
  } catch {
    // Ignore storage quota errors
  }
}
