import { NextResponse } from "next/server";
import { z } from "zod";
import {
  createSupabaseAdminClient,
  ensureUserProfile,
  generateMcpToken,
  isSupabaseAdminConfigured,
} from "@/lib/supabase/admin";
import {
  createSupabaseServerClient,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";

const CreateKeySchema = z.object({
  label: z.string().trim().min(1).max(60),
});

export async function GET() {
  if (!isSupabaseServerConfigured()) {
    return NextResponse.json(
      { error: "Supabase not configured" },
      { status: 503 }
    );
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data, error } = await supabase
    .from("mcp_tokens")
    .select("id, label, token_prefix, scopes, last_used_at, created_at")
    .eq("owner_id", user.id)
    .is("revoked_at", null)
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json(
      {
        error: error.message,
        migrationRequired:
          error.code === "42P01" ||
          error.code === "PGRST205" ||
          error.message.includes("Could not find the table"),
        keys: [],
      },
      { status: 200 }
    );
  }

  return NextResponse.json({ keys: data ?? [], migrationRequired: false });
}

export async function POST(request: Request) {
  if (!isSupabaseServerConfigured()) {
    return NextResponse.json(
      { error: "Supabase not configured" },
      { status: 503 }
    );
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = CreateKeySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Key label is required (1–60 characters)" },
      { status: 400 }
    );
  }

  if (isSupabaseAdminConfigured()) {
    await ensureUserProfile(createSupabaseAdminClient(), user);
  }

  const { rawToken, prefix, hash } = generateMcpToken();

  const { data, error } = await supabase
    .from("mcp_tokens")
    .insert({
      owner_id: user.id,
      label: parsed.data.label,
      token_prefix: prefix,
      token_hash: hash,
      scopes: ["read", "write"],
    })
    .select("id, label, token_prefix, scopes, last_used_at, created_at")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ key: data, rawToken }, { status: 201 });
}

export async function DELETE(request: Request) {
  if (!isSupabaseServerConfigured()) {
    return NextResponse.json(
      { error: "Supabase not configured" },
      { status: 503 }
    );
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Missing key id" }, { status: 400 });
  }

  const { error } = await supabase
    .from("mcp_tokens")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", id)
    .eq("owner_id", user.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
