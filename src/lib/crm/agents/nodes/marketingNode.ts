import { z } from "zod";
import { getAgentFeatureFlags } from "../flags";
import type { NodeAgentStub } from "../types";

export const MarketingNodeInputSchema = z.object({
  action: z.enum(["build_segment", "launch_ab_campaign", "attribute_ad_roi"]),
  segmentId: z.string().optional(),
  campaignId: z.string().optional(),
});

export const MarketingNodeOutputSchema = z.object({
  handledBy: z.literal("marketing_node"),
  summary: z.string(),
  audienceCount: z.number(),
});

export const marketingNodeStub: NodeAgentStub = {
  id: "marketing_node",
  title: "Marketing Node Agent",
  department: "Marketing Team Workflow",
  description:
    "Audience segmentation, multi-channel WhatsApp/Email drip orchestration, and Meta/Google Ads attribution (Locked until Phase 2).",
  featureFlagEnv: "ENABLE_MARKETING_AGENT",
  isEnabled: () => getAgentFeatureFlags().ENABLE_MARKETING_AGENT,
  allowedTools: [
    "create_segment",
    "run_campaign",
    "draft_human_reply",
    "generate_report",
  ],
  requiredRoles: ["admin", "manager", "marketing"],
  inputSchema: MarketingNodeInputSchema,
  outputSchema: MarketingNodeOutputSchema,
  async execute(input, ctx) {
    if (!this.isEnabled()) {
      return {
        nodeId: this.id,
        status: "locked",
        message:
          "Marketing Node Agent is Locked / Coming soon (ENABLE_MARKETING_AGENT=false). Main Agent will execute marketing workflow directly.",
      };
    }

    const parsed = MarketingNodeInputSchema.safeParse(input);
    if (!parsed.success) {
      return {
        nodeId: this.id,
        status: "denied",
        message: "Invalid Marketing Node payload.",
      };
    }

    return {
      nodeId: this.id,
      status: "executed",
      message: `Marketing Node Agent executed ${parsed.data.action} for workspace ${ctx.workspaceId}.`,
    };
  },
};
