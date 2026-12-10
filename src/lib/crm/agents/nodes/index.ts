import { salesNodeStub } from "./salesNode";
import { marketingNodeStub } from "./marketingNode";
import { supportNodeStub } from "./supportNode";
import type { NodeAgentStub } from "../types";

export const NODE_AGENTS: Record<NodeAgentStub["id"], NodeAgentStub> = {
  sales_node: salesNodeStub,
  marketing_node: marketingNodeStub,
  support_node: supportNodeStub,
};

export function getNodeAgentStatuses() {
  return Object.values(NODE_AGENTS).map((node) => ({
    id: node.id,
    title: node.title,
    department: node.department,
    description: node.description,
    featureFlagEnv: node.featureFlagEnv,
    enabled: node.isEnabled(),
    status: node.isEnabled() ? ("active" as const) : ("locked" as const),
    allowedTools: node.allowedTools,
    requiredRoles: node.requiredRoles,
  }));
}
