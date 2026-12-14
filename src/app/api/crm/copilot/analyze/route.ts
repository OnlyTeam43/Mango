import { NextResponse } from "next/server";
import { z } from "zod";
import { generateGroundedHumanReply, refreshLeadMemoryFromMessage } from "@/lib/crm/agents/memoryGuardrail";
import {
  loadCloudCrmState,
  resolveCrmWorkspaceContext,
  saveCloudCrmState,
} from "@/lib/crm/cloudStore";
import { captureInboundLead, computeAiLeadScore } from "@/lib/crm/agents/tools";
import { cloneStarterCrmState } from "@/lib/crm/seedData";
import { generateId } from "@/lib/utils";
import { CrmChannelSourceSchema } from "@/types/crmPlatform";

export const maxDuration = 30;

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, x-gemini-api-key",
};

const CopilotAnalyzeSchema = z.object({
  contactName: z.string().trim().min(1),
  phone: z.string().optional(),
  email: z.string().optional(),
  instagramHandle: z.string().optional(),
  company: z.string().optional(),
  channel: CrmChannelSourceSchema.default("whatsapp"),
  unreadCount: z.number().int().min(0).optional(),
  instruction: z.string().optional(),
  visibleMessages: z
    .array(
      z.object({
        sender: z.enum(["lead", "me"]).default("lead"),
        text: z.string().min(1),
      })
    )
    .default([]),
});

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function POST(request: Request) {
  try {
    const raw = await request.json();
    const parsed = CopilotAnalyzeSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid copilot payload", issues: parsed.error.issues },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const ctx = await resolveCrmWorkspaceContext(request);
    const loaded = ctx
      ? await loadCloudCrmState(ctx)
      : { state: cloneStarterCrmState(), persisted: false };

    const data = parsed.data;
    const lastLeadText =
      [...data.visibleMessages].reverse().find((m) => m.sender === "lead")?.text ||
      data.visibleMessages[data.visibleMessages.length - 1]?.text ||
      "Opened chat";

    const captured = captureInboundLead(loaded.state, {
      name: data.contactName,
      phone: data.phone,
      email: data.email,
      instagramHandle: data.instagramHandle,
      company: data.company,
      source: data.channel,
      campaignName: `Copilot (${data.channel})`,
      message: lastLeadText,
    });

    // Merge visible screen transcript messages without repeating identical text
    let workingContact = captured.contact;
    const now = new Date().toISOString();
    const existingSet = new Set(
      workingContact.messages.map((m) => `${m.sender}:${m.text.trim()}`)
    );

    const newMessages = [...workingContact.messages];
    let updatedMemory = workingContact.memory;

    for (const vm of data.visibleMessages.slice(-15)) {
      const mappedSender = vm.sender === "me" ? ("human_teammate" as const) : ("lead" as const);
      const key = `${mappedSender}:${vm.text.trim()}`;
      if (!existingSet.has(key)) {
        existingSet.add(key);
        newMessages.push({
          id: generateId("msg"),
          sender: mappedSender,
          channel: data.channel,
          text: vm.text.trim(),
          createdAt: now,
        });
        if (mappedSender === "lead") {
          updatedMemory = refreshLeadMemoryFromMessage(
            updatedMemory,
            vm.text.trim(),
            data.channel
          );
        }
      }
    }

    const rescored = computeAiLeadScore({
      ...workingContact,
      messages: newMessages,
      memory: updatedMemory,
    });

    workingContact = {
      ...workingContact,
      messages: newMessages,
      memory: updatedMemory,
      aiScore: rescored.total,
      aiScoreBreakdown: {
        fit: rescored.fit,
        engagement: rescored.engagement,
        intent: rescored.intent,
        explanation: rescored.explanation,
      },
      updatedAt: now,
    };

    const nextState = {
      ...captured.nextState,
      contacts: captured.nextState.contacts.map((c) =>
        c.id === workingContact.id ? workingContact : c
      ),
      auditLogs: [
        {
          id: generateId("aud"),
          actorType: "main_agent" as const,
          actorId: "Copilot Bot",
          toolName: "copilot_screen_analyze",
          targetSummary: `Synced & drafted ${data.channel} reply for ${workingContact.name}`,
          approvalStatus: "auto" as const,
          piiRedacted: true,
          createdAt: now,
        },
        ...captured.nextState.auditLogs,
      ].slice(0, 100),
    };

    let persistedToCloud = false;
    if (ctx) {
      const saved = await saveCloudCrmState(ctx, nextState);
      persistedToCloud = saved.ok;
    }

    const overrideGeminiKey = request.headers.get("x-gemini-api-key") ?? undefined;
    const drafted = await generateGroundedHumanReply({
      brand: nextState.brandProfile,
      contact: workingContact,
      docs: nextState.knowledgeDocs,
      channel: data.channel,
      instruction: data.instruction,
      overrideGeminiKey,
    });

    return NextResponse.json(
      {
        ok: true,
        persistedToCloud,
        deduplicated: captured.deduplicated,
        contact: {
          id: workingContact.id,
          name: workingContact.name,
          phone: workingContact.phone,
          instagramHandle: workingContact.instagramHandle,
          source: workingContact.source,
          aiScore: workingContact.aiScore,
          sentiment: workingContact.memory.sentiment,
          summary: workingContact.memory.summary,
          preferences: workingContact.memory.preferences,
          objections: workingContact.memory.objections,
        },
        draftedReply: drafted.reply,
        providerUsed: drafted.providerUsed,
        knowledgeHits: drafted.knowledgeHits.map((k) => k.docTitle),
      },
      { headers: CORS_HEADERS }
    );
  } catch {
    return NextResponse.json(
      { error: "Copilot analysis failed." },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}
