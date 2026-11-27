import { NextResponse } from "next/server";
import { z } from "zod";
import { signOAuthCode } from "@/lib/mcp/oauthCrypto";
import {
  createSupabaseServerClient,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";

const ApproveSchema = z.object({
  client_id: z.string().min(1).max(160),
  redirect_uri: z.string().url(),
  code_challenge: z.string().min(10).max(200),
  code_challenge_method: z.string().default("S256"),
  scope: z.string().default("read write"),
  state: z.string().optional(),
});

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
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = ApproveSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid authorization parameters" },
      { status: 400 }
    );
  }

  const arg = parsed.data;
  if (
    !arg.redirect_uri.startsWith("https://") &&
    !arg.redirect_uri.startsWith("http://localhost")
  ) {
    return NextResponse.json(
      { error: "Invalid redirect_uri" },
      { status: 400 }
    );
  }

  const code = signOAuthCode({
    userId: user.id,
    userEmail: user.email ?? "",
    clientId: arg.client_id,
    redirectUri: arg.redirect_uri,
    codeChallenge: arg.code_challenge,
    codeChallengeMethod: arg.code_challenge_method,
    scope: arg.scope,
    exp: Date.now() + 5 * 60 * 1000,
  });

  const redirect = new URL(arg.redirect_uri);
  redirect.searchParams.set("code", code);
  if (arg.state) redirect.searchParams.set("state", arg.state);

  return NextResponse.json({ redirectTo: redirect.toString() });
}
