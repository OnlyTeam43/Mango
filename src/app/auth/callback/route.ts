import { NextResponse } from "next/server";
import {
  createSupabaseAdminClient,
  ensureUserProfile,
  isSupabaseAdminConfigured,
} from "@/lib/supabase/admin";
import {
  createSupabaseServerClient,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const forwardedHost = request.headers.get("x-forwarded-host");
  const baseOrigin =
    forwardedHost && !origin.includes("localhost")
      ? `https://${forwardedHost}`
      : origin;
  const code = searchParams.get("code");
  const rawNext = searchParams.get("next") ?? "/workspace";
  const nextPath =
    rawNext.startsWith("/") && !rawNext.startsWith("//")
      ? rawNext
      : "/workspace";

  if (!code || !isSupabaseServerConfigured()) {
    return NextResponse.redirect(new URL(nextPath, baseOrigin));
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error && data.user && isSupabaseAdminConfigured()) {
      const admin = createSupabaseAdminClient();
      await ensureUserProfile(admin, data.user);
    }
  } catch {
    // Fall through to workspace redirect
  }

  return NextResponse.redirect(new URL(nextPath, baseOrigin));
}
