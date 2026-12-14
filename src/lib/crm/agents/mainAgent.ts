import { generateId } from "@/lib/utils";
import type {
  AgentNodeId,
  CrmAgentMessage,
  CrmApprovalItem,
  CrmAuditLog,
  CrmPlatformState,
  CrmRole,
} from "@/types/crmPlatform";
import { generateWithLlm } from "./llmAdapter";
import { generateGroundedHumanReply } from "./memoryGuardrail";
import { NODE_AGENTS } from "./nodes";
import {
  answerNaturalLanguageReport,
  computeAiLeadScore,
  redactPii,
} from "./tools";

export interface RunMainAgentInput {
  prompt: string;
  state: CrmPlatformState;
  userRole?: CrmRole;
  userName?: string;
  overrideGeminiKey?: string;
}

export interface RunMainAgentOutput {
  nextState: CrmPlatformState;
  assistantMessage: CrmAgentMessage;
}

/**
 * Feature-flag router:
 * - When node flag is OFF (Phase 1 default), Main Agent handles execution itself.
 * - When node flag is ON (Phase 2), delegates cleanly to the node stub with zero changes to Main Agent core.
 */
async function routeDomainCapability(params: {
  domainNode: Exclude<AgentNodeId, "main">;
  input: Record<string, unknown>;
  state: CrmPlatformState;
  userRole: CrmRole;
}): Promise<{ delegatedTo: AgentNodeId; status: "ok" | "locked_fallback"; detail: string }> {
  const node = NODE_AGENTS[params.domainNode];
  if (node.isEnabled()) {
    const res = await node.execute(params.input, {
      workspaceId: "default_ws",
      userId: "active_user",
      userRole: params.userRole,
      sessionId: "main_session",
      state: params.state,
      brandMemory: params.state.brandProfile,
    });
    if (res.status === "executed") {
      return {
        delegatedTo: node.id,
        status: "ok",
        detail: res.message,
      };
    }
  }
  return {
    delegatedTo: "main",
    status: "locked_fallback",
    detail: `${node.title} locked (flag OFF) — executed directly by CRM Main Agent.`,
  };
}

export async function runMainAgentCommand(
  params: RunMainAgentInput
): Promise<RunMainAgentOutput> {
  const now = new Date().toISOString();
  const prompt = params.prompt.trim();
  const lc = prompt.toLowerCase();
  const userRole = params.userRole ?? "admin";
  const nextState: CrmPlatformState = {
    ...params.state,
    contacts: [...params.state.contacts],
    deals: [...params.state.deals],
    approvals: [...params.state.approvals],
    auditLogs: [...params.state.auditLogs],
    tasks: [...params.state.tasks],
  };

  const steps: NonNullable<CrmAgentMessage["steps"]> = [];
  const newAudits: CrmAuditLog[] = [];
  let replySummary = "";

  // 1) Follow-up with silent / stale leads (e.g. "Follow up with all leads who haven't replied in 3 days")
  if (
    lc.includes("follow up") ||
    lc.includes("haven't replied") ||
    lc.includes("silent") ||
    lc.includes("reply")
  ) {
    const route = await routeDomainCapability({
      domainNode: "sales_node",
      input: { action: "follow_up_stalled_deals" },
      state: nextState,
      userRole,
    });

    const threeDaysMs = 72 * 3600 * 1000;
    const cutoff = Date.now() - threeDaysMs;
    const targetLeads = nextState.contacts.filter((c) => {
      if (lc.includes("ananya") && c.name.toLowerCase().includes("ananya")) return true;
      if (lc.includes("rohan") && c.name.toLowerCase().includes("rohan")) return true;
      return new Date(c.updatedAt).getTime() < cutoff;
    });

    const selected =
      targetLeads.length > 0 ? targetLeads.slice(0, 3) : nextState.contacts.slice(0, 1);

    const createdApprovals: CrmApprovalItem[] = [];
    for (const contact of selected) {
      const drafted = await generateGroundedHumanReply({
        brand: nextState.brandProfile,
        contact,
        docs: nextState.knowledgeDocs,
        channel: contact.source,
        instruction: prompt,
        overrideGeminiKey: params.overrideGeminiKey,
      });

      const approvalItem: CrmApprovalItem = {
        id: generateId("apr"),
        toolName: "send_followup_message",
        riskReason: `Human approval requested before sending outbound ${contact.source} message`,
        contactId: contact.id,
        channel: contact.source,
        proposedPayload: { contactId: contact.id, channel: contact.source },
        previewText: drafted.reply,
        status: "pending",
        requestedAt: now,
      };
      createdApprovals.push(approvalItem);

      steps.push({
        tool: "draft_human_reply",
        delegatedTo: route.delegatedTo,
        status: "pending_approval",
        detail: `Drafted ${contact.source} reply for ${contact.name} using Brand Memory (${drafted.providerUsed}) -> queued for 1-click approval.`,
      });

      newAudits.push({
        id: generateId("aud"),
        actorType: "main_agent",
        actorId: "CRM Main Agent",
        toolName: "draft_human_reply",
        targetSummary: redactPii(
          `Queued Brand-Memory reply for ${contact.name} (${contact.email}) on ${contact.source}`
        ),
        approvalStatus: "pending",
        piiRedacted: true,
        createdAt: now,
      });
    }

    nextState.approvals = [...createdApprovals, ...nextState.approvals];
    replySummary = `Prepared ${createdApprovals.length} human-style Brand Memory follow-up draft(s) for ${selected
      .map((c) => c.name)
      .join(", ")} (${route.detail}). Review and approve them in the **Approval Queue** or directly inside **Automation**.`;
  } else if (lc.includes("score")) {
    const route = await routeDomainCapability({
      domainNode: "sales_node",
      input: { action: "qualify_lead" },
      state: nextState,
      userRole,
    });

    nextState.contacts = nextState.contacts.map((c) => {
      const scored = computeAiLeadScore(c);
      return {
        ...c,
        aiScore: scored.total,
        aiScoreBreakdown: {
          fit: scored.fit,
          engagement: scored.engagement,
          intent: scored.intent,
          explanation: scored.explanation,
        },
      };
    });

    const top = [...nextState.contacts].sort((a, b) => b.aiScore - a.aiScore)[0];
    steps.push({
      tool: "score_lead",
      delegatedTo: route.delegatedTo,
      status: route.status,
      detail: `Re-scored ${nextState.contacts.length} leads. Top lead: ${top?.name ?? "None"} (${top?.aiScore ?? 0}/100).`,
    });
    newAudits.push({
      id: generateId("aud"),
      actorType: "main_agent",
      actorId: "CRM Main Agent",
      toolName: "score_lead",
      targetSummary: `Scored ${nextState.contacts.length} omnichannel contacts`,
      approvalStatus: "auto",
      piiRedacted: true,
      createdAt: now,
    });
    replySummary = `Re-scored all ${nextState.contacts.length} leads by Fit, Engagement, and Intent (${route.detail}). Highest priority right now: **${top?.name}** (**${top?.aiScore}/100**) — ${top?.aiScoreBreakdown.explanation}`;
  } else if (lc.includes("ticket") || lc.includes("support") || lc.includes("sla")) {
    const route = await routeDomainCapability({
      domainNode: "support_node",
      input: { action: "triage_ticket" },
      state: nextState,
      userRole,
    });
    const openTickets = nextState.tickets.filter((t) => t.status !== "resolved");
    steps.push({
      tool: "triage_ticket",
      delegatedTo: route.delegatedTo,
      status: route.status,
      detail: `Reviewed ${openTickets.length} active support ticket(s) & SLA timers.`,
    });
    newAudits.push({
      id: generateId("aud"),
      actorType: "main_agent",
      actorId: "CRM Main Agent",
      toolName: "triage_ticket",
      targetSummary: `Audited ${openTickets.length} active SLA ticket(s)`,
      approvalStatus: "auto",
      piiRedacted: true,
      createdAt: now,
    });
    replySummary =
      openTickets.length > 0
        ? `Checked **${openTickets.length}** active support ticket(s) (${route.detail}). Highest priority: **"${openTickets[0].subject}"** (${openTickets[0].priority.toUpperCase()}). Open the **Support** tab to send the Brand Memory suggested reply.`
        : "All support tickets are currently resolved within SLA.";
  } else if (lc.includes("campaign") || lc.includes("segment") || lc.includes("marketing")) {
    const route = await routeDomainCapability({
      domainNode: "marketing_node",
      input: { action: "attribute_ad_roi" },
      state: nextState,
      userRole,
    });
    const rev = nextState.campaigns.reduce((s, c) => s + c.attributedRevenue, 0);
    steps.push({
      tool: "generate_report",
      delegatedTo: route.delegatedTo,
      status: route.status,
      detail: `Summarized ${nextState.segments.length} segments & ${nextState.campaigns.length} campaigns.`,
    });
    replySummary = `You have **${nextState.segments.length}** active segments and **${nextState.campaigns.length}** campaign(s) driving **₹${rev.toLocaleString(
      "en-IN"
    )}** in attributed revenue (${route.detail}). Bulk sends always require 1-click human approval.`;
  } else {
    // Natural-language analytics + Gemini CRM Main Agent assistant
    const report = answerNaturalLanguageReport(nextState, prompt);
    const crmContext = [
      `Company: ${nextState.brandProfile.companyName || "Not configured yet"}`,
      `Contacts: ${nextState.contacts.length}, Deals: ${nextState.deals.length}, Open tickets: ${
        nextState.tickets.filter((t) => t.status !== "resolved").length
      }`,
      `Pipeline Summary: ${report.headline} — ${report.rows
        .map((r) => `${r.label}: ${r.value}`)
        .join(" | ")}`,
    ].join("\n");

    const llmOut = await generateWithLlm({
      systemPrompt:
        "You are MangoLeads CRM Main Agent. Answer concisely using ONLY the live CRM facts and Brand Memory provided. Do not invent contacts, metrics, or deals.",
      userPrompt: `${crmContext}\n\nUser request: ${prompt}`,
      preferredProvider: "gemini",
      overrideGeminiKey: params.overrideGeminiKey,
      temperature: 0.35,
      maxTokens: 350,
    });

    steps.push({
      tool: "generate_report",
      delegatedTo: "main",
      status: "ok",
      detail: llmOut
        ? `Answered via ${llmOut.providerUsed} (${llmOut.modelUsed})`
        : `Queried CRM warehouse: ${report.headline}`,
    });
    newAudits.push({
      id: generateId("aud"),
      actorType: "main_agent",
      actorId: "CRM Main Agent",
      toolName: "generate_report",
      targetSummary: redactPii(prompt),
      approvalStatus: "auto",
      piiRedacted: true,
      createdAt: now,
    });
    replySummary =
      llmOut?.text ??
      `**${report.headline}**\n${report.rows
        .map((r) => `• ${r.label}: **${r.value}**`)
        .join("\n")}`;
  }

  const userMsg: CrmAgentMessage = {
    id: generateId("agm"),
    role: "user",
    content: prompt,
    createdAt: now,
  };
  const assistantMsg: CrmAgentMessage = {
    id: generateId("agm"),
    role: "assistant",
    content: replySummary,
    steps,
    createdAt: now,
  };

  nextState.auditLogs = [...newAudits, ...nextState.auditLogs].slice(0, 100);
  nextState.agentMessages = [...nextState.agentMessages, userMsg, assistantMsg];

  return {
    nextState,
    assistantMessage: assistantMsg,
  };
}
