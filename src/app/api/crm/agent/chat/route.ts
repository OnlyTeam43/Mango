import { NextResponse } from "next/server";
import { generateGroundedHumanReply } from "@/lib/crm/agents/memoryGuardrail";
import { runMainAgentCommand } from "@/lib/crm/agents/mainAgent";
import { cloneStarterCrmState } from "@/lib/crm/seedData";
import type { CrmChannelSource, CrmPlatformState, CrmRole } from "@/types/crmPlatform";

export const maxDuration = 30;

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      mode?: "command" | "draft_reply";
      prompt?: string;
      contactId?: string;
      channel?: CrmChannelSource;
      instruction?: string;
      userRole?: CrmRole;
      state?: CrmPlatformState;
    };

    const state = body.state ?? cloneStarterCrmState();
    const overrideGeminiKey = req.headers.get("x-gemini-api-key") ?? undefined;

    if (body.mode === "draft_reply") {
      const contact = state.contacts.find((c) => c.id === body.contactId);
      if (!contact) {
        return NextResponse.json(
          { error: "Contact not found for reply drafting." },
          { status: 404 }
        );
      }

      const drafted = await generateGroundedHumanReply({
        brand: state.brandProfile,
        contact,
        docs: state.knowledgeDocs,
        channel: body.channel ?? contact.source,
        instruction: body.instruction,
        overrideGeminiKey,
      });

      return NextResponse.json(drafted);
    }

    const prompt = (body.prompt ?? "").trim();
    if (!prompt) {
      return NextResponse.json(
        { error: "Prompt is required." },
        { status: 400 }
      );
    }

    const out = await runMainAgentCommand({
      prompt,
      state,
      userRole: body.userRole ?? "admin",
      overrideGeminiKey,
    });

    return NextResponse.json(out);
  } catch {
    return NextResponse.json(
      { error: "Failed to run CRM Main Agent." },
      { status: 500 }
    );
  }
}
