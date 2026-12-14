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
  const isMobile = searchParams.get("mobile") === "1";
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

    if (!error && isMobile && data.session) {
      const deepLink = `mangoleads://auth?access_token=${encodeURIComponent(
        data.session.access_token
      )}&refresh_token=${encodeURIComponent(data.session.refresh_token)}`;

      const html = `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>Returning to MangoLeads</title>
    <style>
      body { font-family: -apple-system, sans-serif; display:flex; align-items:center; justify-content:center; min-height:100vh; margin:0; background:#F5F5F7; color:#1D1D1F; text-align:center; padding:24px; }
      a { display:inline-block; margin-top:16px; padding:12px 24px; border-radius:999px; background:#FF9F0A; color:#fff; text-decoration:none; font-weight:600; }
    </style>
  </head>
  <body>
    <div>
      <h2>Signed in!</h2>
      <p>Tap below if MangoLeads does not open automatically.</p>
      <a href="${deepLink}">Open MangoLeads App</a>
    </div>
    <script>window.location.replace(${JSON.stringify(deepLink)});</script>
  </body>
</html>`;

      return new NextResponse(html, {
        status: 200,
        headers: { "Content-Type": "text/html; charset=utf-8" },
      });
    }
  } catch {
    // Fall through to workspace redirect
  }

  return redirectResp;
}
