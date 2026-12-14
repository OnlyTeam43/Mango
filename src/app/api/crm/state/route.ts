import { NextResponse } from "next/server";
import {
  loadCloudCrmState,
  resolveCrmWorkspaceContext,
  saveCloudCrmState,
} from "@/lib/crm/cloudStore";
import type { CrmPlatformState } from "@/types/crmPlatform";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, PUT, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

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
      authMode: ctx.authMode,
      persisted: loaded.persisted,
      migrationRequired: Boolean(loaded.migrationRequired),
      state: loaded.state,
    },
    { headers: CORS_HEADERS }
  );
}

export async function PUT(request: Request) {
  const ctx = await resolveCrmWorkspaceContext(request);
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: CORS_HEADERS });
  }

  try {
    const body = (await request.json()) as { state?: CrmPlatformState };
    if (!body?.state || !body.state.brandProfile || !Array.isArray(body.state.contacts)) {
      return NextResponse.json(
        { error: "Invalid CRM state payload" },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const saved = await saveCloudCrmState(ctx, body.state);
    return NextResponse.json(saved, { headers: CORS_HEADERS });
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400, headers: CORS_HEADERS });
  }
}
