import { NextResponse } from "next/server";
import { verifyOAuthCode, verifyPkceS256 } from "@/lib/mcp/oauthCrypto";
import {
  createSupabaseAdminClient,
  ensureUserProfile,
  generateMcpToken,
  isSupabaseAdminConfigured,
} from "@/lib/supabase/admin";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}

async function parseTokenParams(request: Request): Promise<Record<string, string>> {
  const ct = request.headers.get("content-type") ?? "";
  if (ct.includes("application/json")) {
    const json = (await request.json()) as Record<string, unknown>;
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(json)) {
      if (typeof v === "string") out[k] = v;
    }
    return out;
  }
  const text = await request.text();
  const params = new URLSearchParams(text);
  const out: Record<string, string> = {};
  params.forEach((v, k) => {
    out[k] = v;
  });
  return out;
}

export async function POST(request: Request) {
  if (!isSupabaseAdminConfigured()) {
    return NextResponse.json(
      { error: "server_error", error_description: "Supabase admin not configured" },
      { status: 500, headers: CORS }
    );
  }

  let body: Record<string, string>;
  try {
    body = await parseTokenParams(request);
  } catch {
    return NextResponse.json(
      { error: "invalid_request" },
      { status: 400, headers: CORS }
    );
  }

  if (body.grant_type !== "authorization_code") {
    return NextResponse.json(
      { error: "unsupported_grant_type" },
      { status: 400, headers: CORS }
    );
  }

  const codePayload = verifyOAuthCode(body.code ?? "");
  if (!codePayload) {
    return NextResponse.json(
      { error: "invalid_grant", error_description: "Invalid or expired code" },
      { status: 400, headers: CORS }
    );
  }

  if (body.redirect_uri && body.redirect_uri !== codePayload.redirectUri) {
    return NextResponse.json(
      { error: "invalid_grant", error_description: "redirect_uri mismatch" },
      { status: 400, headers: CORS }
    );
  }

  if (codePayload.codeChallenge) {
    const verifier = body.code_verifier ?? "";
    if (!verifier || !verifyPkceS256(verifier, codePayload.codeChallenge)) {
      return NextResponse.json(
        { error: "invalid_grant", error_description: "PKCE verification failed" },
        { status: 400, headers: CORS }
      );
    }
  }

  const admin = createSupabaseAdminClient();
  await ensureUserProfile(admin, {
    id: codePayload.userId,
    email: codePayload.userEmail || undefined,
  });

  const { rawToken, prefix, hash } = generateMcpToken();
  const { error } = await admin.from("mcp_tokens").insert({
    owner_id: codePayload.userId,
    label: `OAuth · ${codePayload.clientId.slice(0, 32)}`,
    token_prefix: prefix,
    token_hash: hash,
    scopes: ["read", "write"],
  });

  if (error) {
    return NextResponse.json(
      { error: "server_error", error_description: error.message },
      { status: 500, headers: CORS }
    );
  }

  return NextResponse.json(
    {
      access_token: rawToken,
      token_type: "Bearer",
      scope: codePayload.scope || "read write",
    },
    { headers: CORS }
  );
}
