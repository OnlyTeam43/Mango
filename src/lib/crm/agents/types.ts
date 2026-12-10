import type { z } from "zod";
import type {
  AgentNodeId,
  CrmBrandProfile,
  CrmPlatformState,
  CrmRole,
} from "@/types/crmPlatform";

export interface AgentContext {
  workspaceId: string;
  userId: string;
  userRole: CrmRole;
  sessionId: string;
  state: CrmPlatformState;
  brandMemory: CrmBrandProfile;
}

export interface AgentExecutionResult {
  nodeId: AgentNodeId;
  status: "executed" | "locked" | "pending_approval" | "denied";
  message: string;
  data?: Record<string, unknown>;
}

export interface NodeAgentStub {
  id: Exclude<AgentNodeId, "main">;
  title: string;
  department: string;
  description: string;
  featureFlagEnv:
    | "ENABLE_SALES_AGENT"
    | "ENABLE_MARKETING_AGENT"
    | "ENABLE_SUPPORT_AGENT";
  isEnabled: () => boolean;
  allowedTools: readonly string[];
  requiredRoles: readonly CrmRole[];
  inputSchema: z.ZodTypeAny;
  outputSchema: z.ZodTypeAny;
  execute: (input: unknown, ctx: AgentContext) => Promise<AgentExecutionResult>;
}
