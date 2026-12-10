import { NextResponse } from "next/server";
import { getConfiguredProviders } from "@/lib/crm/agents/llmAdapter";
import { NODE_AGENTS, getNodeAgentStatuses } from "@/lib/crm/agents/nodes";

export async function GET() {
  return NextResponse.json({
    mainAgent: {
      id: "main",
      title: "CRM Main Agent (Orchestrator)",
      status: "active",
      capabilities: [
        "Omnichannel Lead Capture (IG/WA/Ads/Web)",
        "Brand Memory & RAG Grounded Human Replies",
        "Contact Dedupe, Scoring & Auto-Assignment",
        "Pipeline Deals & Stalled Alerts",
        "Visual Automations & Approval Queue",
        "Support Tickets & SLA",
        "Marketing Segments & A/B Campaigns",
        "Natural-Language Reports",
      ],
    },
    providers: getConfiguredProviders(),
    nodes: getNodeAgentStatuses(),
  });
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      nodeId?: string;
      input?: unknown;
    };
    const nodeId = body.nodeId as keyof typeof NODE_AGENTS | undefined;
    if (!nodeId || !(nodeId in NODE_AGENTS)) {
      return NextResponse.json(
        { error: "Unknown node agent ID." },
        { status: 400 }
      );
    }

    const node = NODE_AGENTS[nodeId];
    if (!node.isEnabled()) {
      return NextResponse.json(
        {
          nodeId: node.id,
          status: "locked",
          flag: node.featureFlagEnv,
          message: `${node.title} is Locked / Coming soon. CRM Main Agent handles this workflow directly while ${node.featureFlagEnv}=false.`,
        },
        { status: 423 }
      );
    }

    return NextResponse.json({
      nodeId: node.id,
      status: "active",
      message: `${node.title} is enabled and ready for delegation.`,
    });
  } catch {
    return NextResponse.json({ error: "Invalid request payload" }, { status: 400 });
  }
}
