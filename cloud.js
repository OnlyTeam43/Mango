import express from "express";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { parse, serialize } from "cookie";
import { createHmac } from "node:crypto";
import { openVault, privateBucket } from "./vault.js";
import { previousRecords } from "./legacy.js";
import { createCRM } from "./crm.js";

const table = "mango_crm_platform_state";
export function env() {
  const url =
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL;
  const anon =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY;
  const admin =
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;
  return { url, anon, admin };
}
export function configured() {
  const { url, anon } = env();
  return Boolean(url && anon);
}
const fail = (status, message) => Object.assign(new Error(message), { status });
const missing =
  "Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in the Vercel production project and redeploy.";
function databaseError(error) {
  if (["42P01", "PGRST205"].includes(error?.code))
    return fail(
      503,
      "Supabase needs migration 0007_crm_state_snapshot.sql before data can be saved.",
    );
  if (error?.code === "23505")
    return fail(409, "Your workspace was just created. Refresh to continue.");
  return fail(
    503,
    "Supabase could not access your workspace. Check the database and row policies, then retry.",
  );
}
export async function loadWorkspace(client, user) {
  const { data, error } = await client
    .from(table)
    .select("state,updated_at")
    .eq("owner_id", user.id)
    .maybeSingle();
  const missingTable = ["42P01", "PGRST205"].includes(error?.code);
  if (error && !missingTable) throw databaseError(error);
  let state = data?.state ?? {};
  let vault;
  if (!state.mangoV2) {
    const config = env();
    const store = await privateBucket(config, missingTable);
    if (store) vault = await openVault(store, user.id);
    else if (missingTable) {
      if (config.admin) throw databaseError(error);
      vault = await openVault(client.storage.from("mango-vault"), user.id);
    }
    if (vault?.state.mangoV2) state = { ...state, ...vault.state };
    else state = await previousRecords(client, user.id, state);
  }
  const master = process.env.MANGO_ENCRYPTION_KEY || env().admin;
  return {
    user,
    state,
    enquiryRef: env().admin
      ? (wid) =>
          user.id +
          "." +
          createHmac("sha256", env().admin)
            .update("enquiry:" + user.id + ":" + wid)
            .digest("base64url")
      : null,

    initial: !state.mangoV2 || (!missingTable && !data?.state?.mangoV2),
    key: master
      ? createHmac("sha256", master)
          .update("mango-key:" + user.id)
          .digest()
      : null,
    async save(mangoV2) {
      if (missingTable) return vault.save(mangoV2);
      const updated_at = new Date(
        Math.max(Date.now(), Date.parse(data?.updated_at || "1970-01-01") + 1),
      ).toISOString();
      const fields = { state: { ...state, mangoV2 }, updated_at };
      const q = data
        ? client
            .from(table)
            .update(fields)
            .eq("owner_id", user.id)
            .eq("updated_at", data.updated_at)
        : client.from(table).insert({ ...fields, owner_id: user.id });
      const response = await q.select("owner_id").maybeSingle();
      if (response.error) throw databaseError(response.error);
      if (!response.data)
        throw fail(
          409,
          "This workspace changed elsewhere. Refresh and try again.",
        );
    },
  };
}
export function cloudApp() {
  const app = express();
  app.disable("x-powered-by");
  app.use((req, res, next) => {
    res.set("Cache-Control", "private, no-store");
    if (
      req.method === "POST" &&
      (req.headers["sec-fetch-site"] === "cross-site" ||
        !req.is("application/json"))
    )
      return res.status(403).json({ error: "Use Mango to make changes." });
    next();
  });
  app.get("/api/config", async (req, res) => {
    const { url, anon } = env();
    if (!configured())
      return res.json({ provider: "supabase", error: missing });
    try {
      const headers = { apikey: anon };
      const [auth, storage] = await Promise.all(
        [
          "/auth/v1/settings",
          "/rest/v1/" + table + "?select=owner_id&limit=0",
        ].map((path) =>
          fetch(url + path, { headers, signal: AbortSignal.timeout(6000) }),
        ),
      );
      const google = auth.ok && Boolean((await auth.json()).external?.google);
      let backend = storage.ok ? "database" : "requires login";
      if (storage.status === 404) {
        if (env().admin) {
          backend = (await privateBucket(env()))
            ? "private storage"
            : "migration required";
        } else {
          const legacy = await fetch(
            url + "/rest/v1/mango_crm_leads?select=owner_id&limit=0",
            { headers, signal: AbortSignal.timeout(5000) },
          );
          backend = legacy.ok ? "private vault" : "migration required";
        }
      }
      return res.json({
        provider: "supabase",
        google,
        storage: backend,
        error: !auth.ok
          ? "Check the Supabase URL and public key."
          : !google
            ? "Enable Google in Supabase Authentication providers."
            : backend === "migration required"
              ? "Apply Supabase migration 0007_crm_state_snapshot.sql."
              : undefined,
      });
    } catch {
      return res.json({
        provider: "supabase",
        error: "Cannot reach Supabase. Check project availability.",
      });
    }
  });
  app.use((req, res, next) => {
    if (!configured())
      return req.path === "/api/state"
        ? res.json(null)
        : res.status(503).json({ error: missing });
    const { url, anon } = env();
    const secure =
      process.env.VERCEL === "1" ||
      req.headers["x-forwarded-proto"] === "https" ||
      req.secure;
    const cookies = parse(req.headers.cookie || "");
    req.supabase = createServerClient(url, anon, {
      cookies: {
        getAll: () =>
          Object.entries(cookies).map(([name, value]) => ({ name, value })),
        setAll: (entries) => {
          for (const { name, value, options } of entries) {
            cookies[name] = value;
            res.append(
              "Set-Cookie",
              serialize(name, value, {
                ...options,
                path: "/",
                secure,
                httpOnly: true,
                sameSite: "lax",
              }),
            );
          }
        },
      },
    });
    next();
  });
  app.get("/api/google", async (req, res) => {
    const origin =
      process.env.MANGO_SITE_URL ||
      (process.env.VERCEL_ENV === "production"
        ? "https://mangoleads.vercel.app"
        : process.env.VERCEL_URL
          ? "https://" + process.env.VERCEL_URL
          : "http://localhost:" + (process.env.PORT || 3000));
    const { data, error } = await req.supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: new URL("/auth/callback", origin).href,
        skipBrowserRedirect: true,
      },
    });
    if (error || !data.url) return res.redirect("/?login=failed");
    res.redirect(data.url);
  });
  app.get(["/auth/callback", "/api/callback"], async (req, res) => {
    if (!req.query.code) return res.redirect("/?login=failed");
    const { error } = await req.supabase.auth.exchangeCodeForSession(
      req.query.code,
    );
    res.redirect(error ? "/?login=failed" : "/");
  });
  app.post("/api/access", express.json(), async (req, res) => {
    if (req.body.action !== "logout")
      return res.status(400).json({ error: "Sign in with Google." });
    const { error } = await req.supabase.auth.signOut({ scope: "local" });
    if (error) throw fail(503, "Sign out failed. Please retry.");
    res.json({});
  });
  app.use(async (req, res, next) => {
    if (!req.path.startsWith("/api/")) return next();
    let client = req.supabase,
      user;
    if (
      req.method === "POST" &&
      /^\/api\/enquiry\/[a-f0-9-]{36}$/.test(req.path)
    ) {
      const { url, admin } = env();
      if (!admin)
        throw fail(503, "Public enquiries require SUPABASE_SERVICE_ROLE_KEY.");
      client = createClient(url, admin, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const wid = req.path.split("/").pop();
      if (req.query.ref) {
        const [owner, signature] = String(req.query.ref).split(".");
        if (
          !/^[a-f0-9-]{36}$/.test(owner) ||
          signature !==
            createHmac("sha256", admin)
              .update("enquiry:" + owner + ":" + wid)
              .digest("base64url")
        )
          throw fail(404, "Enquiry form unavailable.");
        user = { id: owner };
      } else {
        const result = await client
          .from(table)
          .select("owner_id")
          .contains("state", { mangoV2: { workspaces: [{ id: wid }] } })
          .single();
        if (!result.data) throw fail(404, "Enquiry form unavailable.");
        user = { id: result.data.owner_id };
      }
    } else {
      const result = await client.auth.getUser();
      user = result.data.user;
      if (!user)
        return req.path === "/api/state"
          ? res.json(null)
          : res.status(401).json({ error: "Sign in with Google to continue." });
    }
    const context = await loadWorkspace(client, user);
    createCRM(context)(req, res, next);
  });
  app.use((err, req, res, next) =>
    res.status(err.status || 503).json({
      error: err.status
        ? err.message
        : "Unable to open your Supabase workspace. Please retry.",
    }),
  );
  return app;
}
