import { NextResponse } from "next/server";
import { z } from "zod";
import { authenticateMcpBearer, executeMangoTool } from "@/lib/mcp/mangoMcpService";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

const IngestBodySchema = z.object({
  tool: z.enum([
    "mango_save_research_note",
    "mango_list_notes",
    "mango_create_lead",
    "mango_list_leads",
    "mango_save_file_or_image",
    "mango_add_plan_or_event",
    "mango_log_outreach",
    "mango_enrich_and_import_lead",
  ]),
  arguments: z.record(z.unknown()).default({}),
});

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function POST(request: Request) {
  const ctx = await authenticateMcpBearer(request);
  if (!ctx) {
    return NextResponse.json(
      { error: "Unauthorized. Missing or invalid Bearer token." },
      { status: 401, headers: CORS_HEADERS }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload" },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  const parsed = IngestBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  const result = await executeMangoTool(
    ctx,
    parsed.data.tool,
    parsed.data.arguments
  );

  return NextResponse.json(
    { ok: result.ok, message: result.text, data: result.data },
    { status: result.ok ? 200 : 400, headers: CORS_HEADERS }
  );
}
