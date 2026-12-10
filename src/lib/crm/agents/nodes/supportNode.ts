import { z } from "zod";
import { getAgentFeatureFlags } from "../flags";
import type { NodeAgentStub } from "../types";

export const SupportNodeInputSchema = z.object({
  action: z.enum(["triage_ticket", "draft_ticket_reply", "escalate_sla"]),
  ticketId: z.string().optional(),
});

export const SupportNodeOutputSchema = z.object({
  handledBy: z.literal("support_node"),
  summary: z.string(),
  escalated: z.boolean(),
});

export const supportNodeStub: NodeAgentStub = {
  id: "support_node",
  title: "Customer Service Node Agent",
  department: "Support Team Workflow",
  description:
    "Omnichannel ticket triage, SLA countdown enforcement, and brand-memory customer support replies (Locked until Phase 2).",
  featureFlagEnv: "ENABLE_SUPPORT_AGENT",
  isEnabled: () => getAgentFeatureFlags().ENABLE_SUPPORT_AGENT,
  allowedTools: [
    "create_ticket",
    "reply_ticket",
    "escalate_ticket",
    "search_knowledge",
    "draft_human_reply",
  ],
  requiredRoles: ["admin", "manager", "support"],
  inputSchema: SupportNodeInputSchema,
  outputSchema: SupportNodeOutputSchema,
  async execute(input, ctx) {
    if (!this.isEnabled()) {
      return {
        nodeId: this.id,
        status: "locked",
        message:
          "Customer Service Node Agent is Locked / Coming soon (ENABLE_SUPPORT_AGENT=false). Main Agent will execute support workflow directly.",
      };
    }

    const parsed = SupportNodeInputSchema.safeParse(input);
    if (!parsed.success) {
      return {
        nodeId: this.id,
        status: "denied",
        message: "Invalid Customer Service Node payload.",
      };
    }

    return {
      nodeId: this.id,
      status: "executed",
      message: `Customer Service Node Agent executed ${parsed.data.action} for workspace ${ctx.workspaceId}.`,
    };
  },
};
