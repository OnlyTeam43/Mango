import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

const RegisterSchema = z.object({
  client_name: z.string().max(120).optional(),
  redirect_uris: z.array(z.string().url()).min(1).max(10),
  token_endpoint_auth_method: z.string().optional(),
});

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "invalid_client_metadata" },
      { status: 400, headers: CORS }
    );
  }

  const parsed = RegisterSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "invalid_client_metadata", details: parsed.error.flatten() },
      { status: 400, headers: CORS }
    );
  }

  const validUris = parsed.data.redirect_uris.filter(
    (u) => u.startsWith("https://") || u.startsWith("http://localhost")
  );
  if (validUris.length === 0) {
    return NextResponse.json(
      { error: "invalid_redirect_uri" },
      { status: 400, headers: CORS }
    );
  }

  const clientId = `mango-mcp-${randomBytes(8).toString("hex")}`;
  return NextResponse.json(
    {
      client_id: clientId,
      client_name: parsed.data.client_name ?? "MCP Client",
      redirect_uris: validUris,
      grant_types: ["authorization_code"],
      response_types: ["code"],
      token_endpoint_auth_method: "none",
      client_id_issued_at: Math.floor(Date.now() / 1000),
    },
    { status: 201, headers: CORS }
  );
}
