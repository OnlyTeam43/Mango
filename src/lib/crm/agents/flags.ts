import type { AgentFeatureFlags } from "@/types/crmPlatform";

function parseEnvFlag(value: string | undefined): boolean {
  if (!value) return false;
  return value.trim().toLowerCase() === "true";
}

export function getAgentFeatureFlags(): AgentFeatureFlags {
  return {
    ENABLE_SALES_AGENT: parseEnvFlag(process.env.ENABLE_SALES_AGENT),
    ENABLE_MARKETING_AGENT: parseEnvFlag(process.env.ENABLE_MARKETING_AGENT),
    ENABLE_SUPPORT_AGENT: parseEnvFlag(process.env.ENABLE_SUPPORT_AGENT),
  };
}
