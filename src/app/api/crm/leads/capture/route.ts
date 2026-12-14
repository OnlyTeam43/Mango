import { NextResponse } from "next/server";
import { z } from "zod";
import { generateGroundedHumanReply } from "@/lib/crm/agents/memoryGuardrail";
import {
  loadCloudCrmState,
  resolveCrmWorkspaceContext,
  saveCloudCrmState,
} from "@/lib/crm/cloudStore";
import { captureInboundLead } from "@/lib/crm/agents/tools";
import { cloneStarterCrmState } from "@/lib/crm/seedData";
import { CrmChannelSourceSchema } from "@/types/crmPlatform";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

const LeadCaptureBodySchema = z.object({
  name: z.string().min(1),
  email: z.string().optional(),
  phone: z.string().optional(),
  instagramHandle: z.string().optional(),
  company: z.string().optional(),
  location: z.string().optional(),
  about: z.string().optional(),
  approxDealPrice: z.number().min(0).optional(),
  source: CrmChannelSourceSchema.default("website_form"),
  campaignName: z.string().optional(),
  message: z.string().optional(),
  autoDraftReply: z.boolean().optional().default(true),
});

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function POST(req: Request) {
  try {
    const raw = await req.json();
    const parsed = LeadCaptureBodySchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid lead capture payload", issues: parsed.error.issues },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const overrideGeminiKey = req.headers.get("x-gemini-api-key") ?? undefined;

    const ctx = await resolveCrmWorkspaceContext(req);
    const loaded = ctx
      ? await loadCloudCrmState(ctx)
      : { state: cloneStarterCrmState(), persisted: false };

    const captured = captureInboundLead(loaded.state, parsed.data);

    let persistedToCloud = false;
    if (ctx) {
      const saved = await saveCloudCrmState(ctx, captured.nextState);
      persistedToCloud = saved.ok;
    }

    let suggestedReply: string | null = null;
    let providerUsed: string | null = null;

    if (parsed.data.autoDraftReply) {
      const drafted = await generateGroundedHumanReply({
        brand: captured.nextState.brandProfile,
        contact: captured.contact,
        docs: captured.nextState.knowledgeDocs,
        channel: parsed.data.source,
        overrideGeminiKey,
      });
      suggestedReply = drafted.reply;
      providerUsed = drafted.providerUsed;
    }

    return NextResponse.json(
      {
        ok: true,
        persistedToCloud,
        deduplicated: captured.deduplicated,
        contact: captured.contact,
        suggestedReply,
        providerUsed,
      },
      { headers: CORS_HEADERS }
    );
  } catch {
    return NextResponse.json(
      { error: "Failed to capture inbound lead." },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}
