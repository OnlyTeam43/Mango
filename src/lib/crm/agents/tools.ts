import { z } from "zod";
import { generateId } from "@/lib/utils";
import type {
  CrmChannelSource,
  CrmContact,
  CrmDeal,
  CrmPlatformState,
  CrmRole,
  CrmTeamMember,
} from "@/types/crmPlatform";
import { refreshLeadMemoryFromMessage } from "./memoryGuardrail";

export interface AgentToolSchemaEntry {
  name: string;
  domain: "sales" | "marketing" | "support" | "core";
  risk: "low" | "high";
  description: string;
  inputSchema: z.ZodTypeAny;
}

export const MAIN_AGENT_TOOL_SCHEMAS: AgentToolSchemaEntry[] = [
  {
    name: "capture_lead",
    domain: "core",
    risk: "low",
    description: "Capture & deduplicate an inbound lead from Instagram, WhatsApp, Meta/Google Ads, or Website.",
    inputSchema: z.object({
      name: z.string().min(1),
      email: z.string().optional(),
      phone: z.string().optional(),
      instagramHandle: z.string().optional(),
      company: z.string().optional(),
      source: z.string(),
      message: z.string().optional(),
      campaignName: z.string().optional(),
    }),
  },
  {
    name: "create_contact",
    domain: "core",
    risk: "low",
    description: "Create a new CRM contact with tags and custom fields.",
    inputSchema: z.object({
      name: z.string(),
      email: z.string().optional(),
      phone: z.string().optional(),
      company: z.string().optional(),
    }),
  },
  {
    name: "delete_contact",
    domain: "core",
    risk: "high",
    description: "Erase or delete a CRM contact (requires human approval / DPDP audit).",
    inputSchema: z.object({ contactId: z.string() }),
  },
  {
    name: "score_lead",
    domain: "sales",
    risk: "low",
    description: "Calculate fit + engagement + intent score with plain-English explanation.",
    inputSchema: z.object({ contactId: z.string() }),
  },
  {
    name: "move_deal_stage",
    domain: "sales",
    risk: "low",
    description: "Advance or update a deal stage on the Kanban pipeline.",
    inputSchema: z.object({
      dealId: z.string(),
      stageId: z.string(),
      lostReason: z.string().optional(),
    }),
  },
  {
    name: "apply_discount",
    domain: "sales",
    risk: "high",
    description: "Offer a custom discount exceeding pricing rules (requires human approval).",
    inputSchema: z.object({ dealId: z.string(), percent: z.number() }),
  },
  {
    name: "draft_human_reply",
    domain: "core",
    risk: "low",
    description: "Read Brand Memory + Knowledge RAG + Lead Memory and draft a human reply.",
    inputSchema: z.object({
      contactId: z.string(),
      channel: z.string().optional(),
      instruction: z.string().optional(),
    }),
  },
  {
    name: "send_mass_campaign",
    domain: "marketing",
    risk: "high",
    description: "Send bulk WhatsApp/Email campaign to a segment (requires human approval).",
    inputSchema: z.object({ campaignId: z.string() }),
  },
  {
    name: "create_ticket",
    domain: "support",
    risk: "low",
    description: "Open a customer support ticket with SLA timers.",
    inputSchema: z.object({
      contactId: z.string(),
      subject: z.string(),
      priority: z.enum(["low", "medium", "high", "urgent"]),
    }),
  },
  {
    name: "generate_report",
    domain: "core",
    risk: "low",
    description: "Answer natural-language analytics questions across deals, leads, support, and ROI.",
    inputSchema: z.object({ query: z.string() }),
  },
];

export function redactPii(input: string): string {
  return input
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[REDACTED_EMAIL]")
    .replace(/(\+?\d[\d\s-]{7,}\d)/g, "[REDACTED_PHONE]");
}

export function normalizePhone(phone?: string): string {
  return (phone ?? "").replace(/[^\d]/g, "").slice(-10);
}

export function computeAiLeadScore(contact: Pick<
  CrmContact,
  "email" | "phone" | "company" | "source" | "messages" | "tags" | "memory"
>): CrmContact["aiScoreBreakdown"] & { total: number } {
  let fit = 12;
  if (contact.company.trim()) fit += 8;
  if (contact.email.trim()) fit += 5;
  if (contact.phone.trim()) fit += 5;
  fit = Math.min(35, fit);

  const msgCount = contact.messages.length;
  let engagement = 10 + Math.min(18, msgCount * 4);
  if (contact.source === "instagram_dm" || contact.source === "whatsapp") {
    engagement += 5;
  }
  engagement = Math.min(35, engagement);

  let intent = 12;
  const fullText = contact.messages.map((m) => m.text).join(" ").toLowerCase();
  if (/price|pricing|cost|plan|demo|book|start|buy|connect/.test(fullText)) {
    intent += 12;
  }
  if (contact.memory.sentiment === "urgent" || contact.memory.sentiment === "positive") {
    intent += 6;
  }
  intent = Math.min(30, intent);

  const total = Math.min(100, fit + engagement + intent);
  const explanation = `Fit ${fit}/35 (${contact.company ? "company verified" : "individual"}), Engagement ${engagement}/35 (${msgCount} msg on ${contact.source}), Intent ${intent}/30 (${contact.memory.sentiment}).`;

  return { fit, engagement, intent, total, explanation };
}

export function findDuplicatePairs(contacts: CrmContact[]): {
  primaryId: string;
  duplicateId: string;
  reason: string;
}[] {
  const pairs: { primaryId: string; duplicateId: string; reason: string }[] = [];
  for (let i = 0; i < contacts.length; i += 1) {
    for (let j = i + 1; j < contacts.length; j += 1) {
      const a = contacts[i];
      const b = contacts[j];
      const emailMatch =
        a.email &&
        b.email &&
        a.email.trim().toLowerCase() === b.email.trim().toLowerCase();
      const phoneA = normalizePhone(a.phone);
      const phoneB = normalizePhone(b.phone);
      const phoneMatch = phoneA.length >= 8 && phoneA === phoneB;
      const igMatch =
        a.instagramHandle &&
        b.instagramHandle &&
        a.instagramHandle.toLowerCase() === b.instagramHandle.toLowerCase();

      if (emailMatch || phoneMatch || igMatch) {
        pairs.push({
          primaryId: a.id,
          duplicateId: b.id,
          reason: emailMatch
            ? `Matching email (${a.email})`
            : phoneMatch
            ? `Matching phone (${a.phone})`
            : `Matching Instagram (${a.instagramHandle})`,
        });
      }
    }
  }
  return pairs;
}

export function mergeTwoContacts(
  contacts: CrmContact[],
  primaryId: string,
  duplicateId: string
): CrmContact[] {
  const primary = contacts.find((c) => c.id === primaryId);
  const dup = contacts.find((c) => c.id === duplicateId);
  if (!primary || !dup) return contacts;

  const mergedTags = Array.from(new Set([...primary.tags, ...dup.tags]));
  const mergedMessages = [...primary.messages, ...dup.messages].sort((x, y) =>
    x.createdAt.localeCompare(y.createdAt)
  );
  const mergedTimeline = [
    {
      id: generateId("tl"),
      type: "note" as const,
      summary: `Merged duplicate profile (${dup.name}) into this contact`,
      createdAt: new Date().toISOString(),
      actor: "Duplicate Merge",
    },
    ...primary.timeline,
    ...dup.timeline,
  ];

  const updated: CrmContact = {
    ...primary,
    email: primary.email || dup.email,
    phone: primary.phone || dup.phone,
    instagramHandle: primary.instagramHandle || dup.instagramHandle,
    whatsappHandle: primary.whatsappHandle || dup.whatsappHandle,
    company: primary.company || dup.company,
    tags: mergedTags,
    messages: mergedMessages,
    timeline: mergedTimeline,
    aiScore: Math.max(primary.aiScore, dup.aiScore),
    updatedAt: new Date().toISOString(),
  };

  return contacts
    .filter((c) => c.id !== duplicateId)
    .map((c) => (c.id === primaryId ? updated : c));
}

export function pickAssignee(
  team: CrmTeamMember[],
  source: CrmChannelSource,
  preferredRole: CrmRole = "sales"
): CrmTeamMember | null {
  if (team.length === 0) return null;
  const candidates = team.filter(
    (m) => m.role === preferredRole || m.role === "admin"
  );
  const pool = candidates.length > 0 ? candidates : team;

  const skillMatched = pool.filter((m) =>
    m.skills.some((s) => source.includes(s) || s.includes(source.split("_")[0]))
  );
  const ranked = (skillMatched.length > 0 ? skillMatched : pool).sort(
    (a, b) => a.activeLoad - b.activeLoad
  );
  return ranked[0] ?? team[0] ?? null;
}

export function captureInboundLead(
  state: CrmPlatformState,
  payload: {
    name: string;
    email?: string;
    phone?: string;
    instagramHandle?: string;
    company?: string;
    location?: string;
    about?: string;
    approxDealPrice?: number;
    source: CrmChannelSource;
    campaignName?: string;
    message?: string;
  }
): { nextState: CrmPlatformState; contact: CrmContact; deduplicated: boolean } {
  const now = new Date().toISOString();
  const normEmail = (payload.email ?? "").trim().toLowerCase();
  const normPhone = normalizePhone(payload.phone);
  const normIg = (payload.instagramHandle ?? "").trim().toLowerCase();

  const existing = state.contacts.find((c) => {
    if (normEmail && c.email.trim().toLowerCase() === normEmail) return true;
    if (normPhone && normalizePhone(c.phone) === normPhone) return true;
    if (normIg && (c.instagramHandle ?? "").toLowerCase() === normIg) return true;
    return false;
  });

  if (existing) {
    const newMsg = payload.message?.trim()
      ? {
          id: generateId("msg"),
          sender: "lead" as const,
          channel: payload.source,
          text: payload.message.trim(),
          createdAt: now,
        }
      : null;

    const updatedMemory = newMsg
      ? refreshLeadMemoryFromMessage(existing.memory, newMsg.text, payload.source)
      : existing.memory;

    const refreshedMessages = newMsg
      ? [...existing.messages, newMsg]
      : existing.messages;

    const score = computeAiLeadScore({
      ...existing,
      messages: refreshedMessages,
      memory: updatedMemory,
    });

    const updatedContact: CrmContact = {
      ...existing,
      about: payload.about?.trim() || existing.about,
      approxDealPrice:
        typeof payload.approxDealPrice === "number" && payload.approxDealPrice > 0
          ? payload.approxDealPrice
          : existing.approxDealPrice,
      messages: refreshedMessages,
      memory: updatedMemory,
      aiScore: score.total,
      aiScoreBreakdown: {
        fit: score.fit,
        engagement: score.engagement,
        intent: score.intent,
        explanation: score.explanation,
      },
      timeline: [
        {
          id: generateId("tl"),
          type: "chat",
          summary: `New inbound activity via ${payload.source}`,
          createdAt: now,
          actor: payload.source,
        },
        ...existing.timeline,
      ],
      updatedAt: now,
    };

    return {
      deduplicated: true,
      contact: updatedContact,
      nextState: {
        ...state,
        contacts: state.contacts.map((c) =>
          c.id === existing.id ? updatedContact : c
        ),
      },
    };
  }

  const assignee = pickAssignee(state.team, payload.source, "sales");
  const initialMessages = payload.message?.trim()
    ? [
        {
          id: generateId("msg"),
          sender: "lead" as const,
          channel: payload.source,
          text: payload.message.trim(),
          createdAt: now,
        },
      ]
    : [];

  const memory = refreshLeadMemoryFromMessage(
    {
      summary: `Captured from ${payload.source}${payload.campaignName ? ` (${payload.campaignName})` : ""}.`,
      preferences: [],
      objections: [],
      pastPurchases: [],
      sentiment: "neutral",
      lastUpdatedAt: now,
    },
    payload.message?.trim() || "Inbound lead form submission",
    payload.source
  );

  const score = computeAiLeadScore({
    email: payload.email ?? "",
    phone: payload.phone ?? "",
    company: payload.company ?? "",
    source: payload.source,
    messages: initialMessages,
    tags: [payload.source],
    memory,
  });

  const created: CrmContact = {
    id: generateId("con"),
    name: payload.name.trim(),
    email: (payload.email ?? "").trim(),
    phone: (payload.phone ?? "").trim(),
    instagramHandle: payload.instagramHandle?.trim(),
    whatsappHandle:
      payload.source === "whatsapp" ? payload.phone?.trim() : undefined,
    company: (payload.company ?? "").trim(),
    role: "Lead",
    location: (payload.location ?? "").trim(),
    about: payload.about?.trim() || undefined,
    approxDealPrice:
      typeof payload.approxDealPrice === "number" && payload.approxDealPrice > 0
        ? payload.approxDealPrice
        : 0,
    source: payload.source,
    campaignName: payload.campaignName,
    tags: [payload.source, "New"],
    customFields: {},
    aiScore: score.total,
    aiScoreBreakdown: {
      fit: score.fit,
      engagement: score.engagement,
      intent: score.intent,
      explanation: score.explanation,
    },
    assignedToId: assignee?.id ?? "owner",
    consentMarketing: true,
    consentUpdatedAt: now,
    autoReplyEnabled: true,
    memory,
    messages: initialMessages,
    timeline: [
      {
        id: generateId("tl"),
        type: "chat",
        summary: assignee
          ? `Captured via ${payload.source} and auto-assigned to ${assignee.name}`
          : `Captured via ${payload.source}`,
        createdAt: now,
        actor: "Auto Capture",
      },
    ],
    createdAt: now,
    updatedAt: now,
  };

  const newDeal: CrmDeal = {
    id: generateId("deal"),
    title: `${created.company || created.name} — Inbound ${payload.source}`,
    contactId: created.id,
    stageId: "new_lead",
    value: created.approxDealPrice ?? 0,
    probability: 15,
    expectedCloseDate: new Date(Date.now() + 14 * 86400000)
      .toISOString()
      .slice(0, 10),
    ownerId: assignee?.id ?? "owner",
    lastActivityAt: now,
    stalledAlert: false,
    createdAt: now,
    updatedAt: now,
  };

  return {
    deduplicated: false,
    contact: created,
    nextState: {
      ...state,
      contacts: [created, ...state.contacts],
      deals: [newDeal, ...state.deals],
      integrations: state.integrations.map((int) =>
        (payload.source.includes("instagram") && int.id === "int_instagram") ||
        (payload.source === "whatsapp" && int.id === "int_whatsapp") ||
        (payload.source === "facebook_ad" && int.id === "int_meta_ads") ||
        (payload.source === "google_ad" && int.id === "int_google_ads") ||
        (payload.source.includes("website") && int.id === "int_website_widget")
          ? { ...int, leadsCapturedCount: int.leadsCapturedCount + 1 }
          : int
      ),
    },
  };
}

export function answerNaturalLanguageReport(
  state: CrmPlatformState,
  query: string
): { headline: string; rows: { label: string; value: string }[] } {
  const q = query.toLowerCase();

  if (q.includes("lost")) {
    const lost = state.deals.filter((d) => d.stageId === "lost");
    const byReason = new Map<string, { count: number; total: number }>();
    for (const d of lost) {
      const reason = d.lostReason || "Unspecified";
      const cur = byReason.get(reason) ?? { count: 0, total: 0 };
      byReason.set(reason, { count: cur.count + 1, total: cur.total + d.value });
    }
    return {
      headline: `Lost Deals Breakdown (${lost.length} deal${lost.length === 1 ? "" : "s"})`,
      rows:
        byReason.size > 0
          ? Array.from(byReason.entries()).map(([reason, v]) => ({
              label: reason,
              value: `${v.count} deal(s) · ₹${v.total.toLocaleString("en-IN")}`,
            }))
          : [{ label: "No lost deals recorded", value: "₹0" }],
    };
  }

  if (q.includes("channel") || q.includes("source") || q.includes("instagram") || q.includes("whatsapp")) {
    const counts = new Map<string, number>();
    for (const c of state.contacts) {
      counts.set(c.source, (counts.get(c.source) ?? 0) + 1);
    }
    return {
      headline: "Leads by Acquisition Channel",
      rows: Array.from(counts.entries()).map(([src, count]) => ({
        label: src,
        value: `${count} lead(s)`,
      })),
    };
  }

  if (q.includes("support") || q.includes("ticket") || q.includes("sla")) {
    const open = state.tickets.filter((t) => t.status !== "resolved").length;
    const escalated = state.tickets.filter((t) => t.status === "escalated").length;
    return {
      headline: "Support & SLA Summary",
      rows: [
        { label: "Total Tickets", value: String(state.tickets.length) },
        { label: "Open / Active", value: String(open) },
        { label: "Escalated", value: String(escalated) },
      ],
    };
  }

  const openDeals = state.deals.filter((d) => d.stageId !== "lost");
  const totalValue = openDeals.reduce((s, d) => s + d.value, 0);
  const weighted = openDeals.reduce(
    (s, d) => s + Math.round((d.value * d.probability) / 100),
    0
  );
  const campaignRevenue = state.campaigns.reduce(
    (s, c) => s + c.attributedRevenue,
    0
  );

  return {
    headline: "Pipeline Forecast & Revenue Summary",
    rows: [
      { label: "Active Pipeline Value", value: `₹${totalValue.toLocaleString("en-IN")}` },
      { label: "Weighted Revenue Forecast", value: `₹${weighted.toLocaleString("en-IN")}` },
      { label: "Stalled Deals Flagged", value: String(openDeals.filter((d) => d.stalledAlert).length) },
      { label: "Campaign Attributed Revenue", value: `₹${campaignRevenue.toLocaleString("en-IN")}` },
    ],
  };
}
