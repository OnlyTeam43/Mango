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
      senderName?: string;
      username?: string;
      text?: string;
      campaignName?: string;
      entry?: {
        messaging?: {
          sender?: { id?: string };
          message?: { text?: string };
        }[];
      }[];
    };

    const metaMsg = body.entry?.[0]?.messaging?.[0];
    const senderHandle =
      body.username || metaMsg?.sender?.id || "instagram_user";
    const text = body.text || metaMsg?.message?.text || "Hi! Interested in pricing";

    const starter = cloneStarterCrmState();
    const captured = captureInboundLead(starter, {
      name: body.senderName || senderHandle,
      instagramHandle: senderHandle.startsWith("@")
        ? senderHandle
        : `@${senderHandle}`,
      source: "instagram_dm",
      campaignName: body.campaignName || "Instagram Graph Webhook",
      message: text,
    });

    const drafted = await generateGroundedHumanReply({
      brand: starter.brandProfile,
      contact: captured.contact,
      docs: starter.knowledgeDocs,
      channel: "instagram_dm",
    });

    return NextResponse.json({
      received: true,
      channel: "instagram_dm",
      contactId: captured.contact.id,
      aiScore: captured.contact.aiScore,
      draftedHumanReply: drafted.reply,
      providerUsed: drafted.providerUsed,
    });
  } catch {
    return NextResponse.json({ error: "Invalid Instagram webhook payload" }, { status: 400 });
  }
}
