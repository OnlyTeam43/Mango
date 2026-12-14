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
  const isMobile =
    searchParams.get("mobile") === "1" ||
    cookieStore.get("mango_mobile_oauth")?.value === "1";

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
  if (isMobile) {
    redirectResp.cookies.delete("mango_mobile_oauth");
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
      const at = encodeURIComponent(data.session.access_token);
      const rt = encodeURIComponent(data.session.refresh_token);
      const deepLink = `mangoleads://auth?access_token=${at}&refresh_token=${rt}`;
      const intentUri = `intent://auth?access_token=${at}&refresh_token=${rt}#Intent;scheme=mangoleads;package=app.mangoleads.bot;end`;

      const html = `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>Returning to MangoLeads</title>
    <style>
      body { font-family: -apple-system, sans-serif; display:flex; align-items:center; justify-content:center; min-height:100vh; margin:0; background:#F5F5F7; color:#1D1D1F; text-align:center; padding:24px; }
      .card { background:#fff; padding:28px; border-radius:20px; max-width:340px; border:1px solid rgba(29,29,31,0.08); }
      a { display:inline-block; margin-top:16px; padding:12px 24px; border-radius:999px; background:#FF9F0A; color:#fff; text-decoration:none; font-weight:600; font-size:14px; }
    </style>
  </head>
  <body>
    <div class="card">
      <h2 style="margin:0 0 8px;font-size:18px;">Signed in!</h2>
      <p style="margin:0;color:#86868B;font-size:13px;">Returning you to the MangoLeads app...</p>
      <a href="${intentUri}">Open MangoLeads App</a>
    </div>
    <script>
      window.location.href = ${JSON.stringify(intentUri)};
      setTimeout(function () { window.location.href = ${JSON.stringify(deepLink)}; }, 500);
    </script>
  </body>
</html>`;

      const resp = new NextResponse(html, {
        status: 200,
        headers: { "Content-Type": "text/html; charset=utf-8" },
      });
      resp.cookies.delete("mango_mobile_oauth");
      return resp;
    }
  } catch {
    // Fall through to workspace redirect
  }

  return redirectResp;
}
