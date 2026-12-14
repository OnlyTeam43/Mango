import { NextResponse } from "next/server";
import { z } from "zod";
import {
  loadCloudCrmState,
  resolveCrmWorkspaceContext,
  saveCloudCrmState,
} from "@/lib/crm/cloudStore";
import { cloneStarterCrmState } from "@/lib/crm/seedData";
import {
  extractPhoneNumbersFromText,
  mergeGroupScrape,
} from "@/lib/crm/scrapperUtils";
import { generateId } from "@/lib/utils";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

const ScrapperPostSchema = z.object({
  groupName: z.string().trim().min(1),
  source: z.enum(["whatsapp_group", "text_import"]).default("whatsapp_group"),
  rawText: z.string().optional(),
  members: z
    .array(
      z.object({
        phone: z.string().min(6),
        displayName: z.string().optional(),
      })
    )
    .default([]),
});

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET(request: Request) {
  const ctx = await resolveCrmWorkspaceContext(request);
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: CORS_HEADERS });
  }
  const loaded = await loadCloudCrmState(ctx);
  return NextResponse.json(
    {
      ok: true,
      persisted: loaded.persisted,
      scrapedGroups: loaded.state.scrapedGroups ?? [],
    },
    { headers: CORS_HEADERS }
  );
}

export async function POST(request: Request) {
  try {
    const raw = await request.json();
    const parsed = ScrapperPostSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid scrapper payload", issues: parsed.error.issues },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const ctx = await resolveCrmWorkspaceContext(request);
    const loaded = ctx
      ? await loadCloudCrmState(ctx)
      : { state: cloneStarterCrmState(), persisted: false };

    const parsedMembers = parsed.data.rawText
      ? extractPhoneNumbersFromText(parsed.data.rawText)
      : [];
    const combinedMembers = [...parsed.data.members, ...parsedMembers];

    const merged = mergeGroupScrape(loaded.state.scrapedGroups, {
      groupName: parsed.data.groupName,
      source: parsed.data.source,
      members: combinedMembers,
    });

    const now = new Date().toISOString();
    const nextState = {
      ...loaded.state,
      scrapedGroups: merged.nextGroups,
      auditLogs: [
        {
          id: generateId("aud"),
          actorType: "user" as const,
          actorId: "Scrapper",
          toolName: "scrape_whatsapp_group",
          targetSummary: `Saved ${merged.addedCount} new number(s) from "${merged.group.groupName}"`,
          approvalStatus: "auto" as const,
          piiRedacted: true,
          createdAt: now,
        },
        ...loaded.state.auditLogs,
      ].slice(0, 100),
    };

    let persistedToCloud = false;
    if (ctx) {
      const saved = await saveCloudCrmState(ctx, nextState);
      persistedToCloud = saved.ok;
    }

    return NextResponse.json(
      {
        ok: true,
        persistedToCloud,
        addedCount: merged.addedCount,
        group: merged.group,
        scrapedGroups: nextState.scrapedGroups,
      },
      { headers: CORS_HEADERS }
    );
  } catch {
    return NextResponse.json(
      { error: "Failed to save scraped group numbers." },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}
