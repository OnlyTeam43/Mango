import { NextResponse } from "next/server";
import { z } from "zod";
import { generateGroundedHumanReply } from "@/lib/crm/agents/memoryGuardrail";
import { captureInboundLead } from "@/lib/crm/agents/tools";
import { cloneStarterCrmState } from "@/lib/crm/seedData";
import { CrmChannelSourceSchema } from "@/types/crmPlatform";

const LeadCaptureBodySchema = z.object({
  name: z.string().min(1),
  email: z.string().optional(),
  phone: z.string().optional(),
  instagramHandle: z.string().optional(),
  company: z.string().optional(),
  location: z.string().optional(),
  source: CrmChannelSourceSchema.default("website_form"),
  campaignName: z.string().optional(),
  message: z.string().optional(),
  autoDraftReply: z.boolean().optional().default(true),
});

export async function POST(req: Request) {
  try {
    const raw = await req.json();
    const parsed = LeadCaptureBodySchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid lead capture payload", issues: parsed.error.issues },
        { status: 400 }
      );
    }

    const starter = cloneStarterCrmState();
    const captured = captureInboundLead(starter, parsed.data);

    let suggestedReply: string | null = null;
    let providerUsed: string | null = null;

    if (parsed.data.autoDraftReply) {
      const drafted = await generateGroundedHumanReply({
        brand: starter.brandProfile,
        contact: captured.contact,
        docs: starter.knowledgeDocs,
        channel: parsed.data.source,
      });
      suggestedReply = drafted.reply;
      providerUsed = drafted.providerUsed;
    }

    return NextResponse.json({
      ok: true,
      deduplicated: captured.deduplicated,
      contact: captured.contact,
      suggestedReply,
      providerUsed,
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to capture inbound lead." },
      { status: 500 }
    );
  }
}
