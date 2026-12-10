import { z } from "zod";
import { getAgentFeatureFlags } from "../flags";
import type { NodeAgentStub } from "../types";

export const SalesNodeInputSchema = z.object({
  action: z.enum(["qualify_lead", "advance_stage", "follow_up_stalled_deals"]),
  contactId: z.string().optional(),
  dealId: z.string().optional(),
  targetStageId: z.string().optional(),
});

export const SalesNodeOutputSchema = z.object({
  handledBy: z.literal("sales_node"),
  summary: z.string(),
  updatedDealIds: z.array(z.string()),
});

export const salesNodeStub: NodeAgentStub = {
  id: "sales_node",
  title: "Sales Node Agent",
  department: "Sales Team Workflow",
  description:
    "Autonomous pipeline follow-ups, Instagram/WhatsApp qualification handoffs, and deal progression (Locked until Phase 2).",
  featureFlagEnv: "ENABLE_SALES_AGENT",
  isEnabled: () => getAgentFeatureFlags().ENABLE_SALES_AGENT,
  allowedTools: [
    "score_lead",
    "move_deal_stage",
    "auto_assign_lead",
    "draft_human_reply",
    "create_task",
  ],
  requiredRoles: ["admin", "manager", "sales"],
  inputSchema: SalesNodeInputSchema,
  outputSchema: SalesNodeOutputSchema,
  async execute(input, ctx) {
    if (!this.isEnabled()) {
      return {
        nodeId: this.id,
        status: "locked",
        message:
          "Sales Node Agent is Locked / Coming soon (ENABLE_SALES_AGENT=false). Main Agent will execute sales workflow directly.",
      };
    }

    const parsed = SalesNodeInputSchema.safeParse(input);
    if (!parsed.success) {
      return {
        nodeId: this.id,
        status: "denied",
        message: "Invalid Sales Node payload.",
      };
    }

    return {
      nodeId: this.id,
      status: "executed",
      message: `Sales Node Agent executed ${parsed.data.action} for workspace ${ctx.workspaceId}.`,
    };
  },
};
