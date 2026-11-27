import { cookies } from "next/headers";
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
  const cookieStore = await cookies();
  const cookieNext = cookieStore.get("mango_oauth_return")?.value;
  const rawNext =
    searchParams.get("next") ??
    (cookieNext ? decodeURIComponent(cookieNext) : "/workspace");
  const nextPath =
    rawNext.startsWith("/") && !rawNext.startsWith("//")
      ? rawNext
      : "/workspace";

  const redirectResp = NextResponse.redirect(new URL(nextPath, baseOrigin));
  if (cookieNext) {
    redirectResp.cookies.delete("mango_oauth_return");
  }

  if (!code || !isSupabaseServerConfigured()) {
    return redirectResp;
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

  return redirectResp;
}
