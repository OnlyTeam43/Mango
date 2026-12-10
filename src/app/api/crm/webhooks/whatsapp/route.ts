import { NextResponse } from "next/server";
import { generateGroundedHumanReply } from "@/lib/crm/agents/memoryGuardrail";
import { captureInboundLead } from "@/lib/crm/agents/tools";
import { cloneStarterCrmState } from "@/lib/crm/seedData";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const mode = searchParams.get("hub.mode");
  const token = searchParams.get("hub.verify_token");
  const challenge = searchParams.get("hub.challenge");
  const expected = process.env.CRM_META_VERIFY_TOKEN || "mango_meta_verify";

  if (mode === "subscribe" && token === expected && challenge) {
    return new NextResponse(challenge, { status: 200 });
  }
  return NextResponse.json({ error: "Verification failed" }, { status: 403 });
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      name?: string;
      phone?: string;
      text?: string;
      campaignName?: string;
      entry?: {
        changes?: {
          value?: {
            contacts?: { profile?: { name?: string }; wa_id?: string }[];
            messages?: { from?: string; text?: { body?: string } }[];
          };
        }[];
      }[];
    };

    const waValue = body.entry?.[0]?.changes?.[0]?.value;
    const waContact = waValue?.contacts?.[0];
    const waMsg = waValue?.messages?.[0];

    const phone = body.phone || waMsg?.from || waContact?.wa_id || "+919800000000";
    const name = body.name || waContact?.profile?.name || `WhatsApp ${phone}`;
    const text = body.text || waMsg?.text?.body || "Hi, saw your WhatsApp ad";

    const starter = cloneStarterCrmState();
    const captured = captureInboundLead(starter, {
      name,
      phone,
      source: "whatsapp",
      campaignName: body.campaignName || "WhatsApp Cloud API",
      message: text,
    });

    const drafted = await generateGroundedHumanReply({
      brand: starter.brandProfile,
      contact: captured.contact,
      docs: starter.knowledgeDocs,
      channel: "whatsapp",
    });

    return NextResponse.json({
      received: true,
      channel: "whatsapp",
      contactId: captured.contact.id,
      aiScore: captured.contact.aiScore,
      draftedHumanReply: drafted.reply,
      providerUsed: drafted.providerUsed,
    });
  } catch {
    return NextResponse.json({ error: "Invalid WhatsApp webhook payload" }, { status: 400 });
  }
}
