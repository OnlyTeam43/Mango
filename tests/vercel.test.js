import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import express from "express";
import handler from "../api/index.js";

async function serve(t, app) {
  const server = createServer(app);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => server.close());
  return "http://127.0.0.1:" + server.address().port;
}
test("Google PKCE, Supabase session and owner snapshot survive independent requests", async (t) => {
  const stub = express();
  const user = {
    id: "780d7507-0c76-44f4-9381-fdccbb4aaf7f",
    email: "owner@example.org",
  };
  let row = {
    owner_id: user.id,
    state: {
      contacts: [{ id: "old", name: "Existing customer", phone: "9810000000" }],
      tasks: [{ title: "Quote", contactId: "old" }],
      notes: [{ body: "Old note", entityId: "old" }],
      deals: [{ contactId: "old", value: 150, stageId: "qualified" }],
    },
    updated_at: new Date().toISOString(),
  };
  const token = "test-access";
  stub.use(express.json());
  stub.get("/auth/v1/settings", (req, res) =>
    res.json({ external: { google: true } }),
  );
  stub.post("/auth/v1/token", (req, res) => {
    if (!req.body.code_verifier || req.body.auth_code !== "test")
      return res.sendStatus(400);
    res.json({
      access_token: token,
      expires_in: 3600,
      refresh_token: "test-refresh",
      token_type: "bearer",
      user,
    });
  });
  stub.get("/auth/v1/user", (req, res) =>
    req.headers.authorization === "Bearer " + token
      ? res.json(user)
      : res.sendStatus(401),
  );
  stub.get(
    [
      "/rest/v1/mango_crm_leads",
      "/rest/v1/mango_notes_docs",
      "/rest/v1/crm_records",
    ],
    (req, res) => res.json([]),
  );
  stub.all("/rest/v1/mango_crm_platform_state", (req, res) => {
    if (req.query.limit === "0") return res.json([]);
    if (
      req.query.owner_id !== "eq." + user.id ||
      req.headers.authorization !== "Bearer " + token
    )
      return res.sendStatus(403);
    if (req.method === "PATCH") {
      if (req.query.updated_at !== "eq." + row.updated_at) return res.json([]);
      Object.assign(row, req.body);
    }
    res.json([row]);
  });
  process.env.NEXT_PUBLIC_SUPABASE_URL = await serve(t, stub);
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "test-anon";
  const base = await serve(t, handler);
  const cookies = new Map();
  async function request(path, body) {
    const res = await fetch(base + path, {
      redirect: "manual",
      headers: {
        "Content-Type": "application/json",
        cookie: [...cookies].map(([k, v]) => k + "=" + v).join("; "),
      },
      method: body ? "POST" : "GET",
      body: JSON.stringify(body),
    });
    for (const h of res.headers.getSetCookie()) {
      const raw = h.split(";")[0];
      const split = raw.indexOf("=");
      cookies.set(raw.slice(0, split), raw.slice(split + 1));
    }
    return res;
  }
  assert.equal((await (await request("/api/config")).json()).google, true);
  assert.equal(await (await request("/api/state")).json(), null);
  assert.equal((await request("/api/access", { action: "demo" })).status, 400);
  const auth = await request("/api/google");
  assert.match(auth.headers.get("location"), /provider=google/);
  assert.match(auth.headers.get("location"), /code_challenge=/);
  assert.equal(
    (await request("/api?route=callback&code=test")).headers.get("location"),
    "/workspace",
  );
  const state = await (await request("/api/state")).json();
  assert.equal(state.contacts?.length, 1, JSON.stringify(state.error));
  assert.equal(state.contacts[0].stage, "Qualified");
  assert.equal(state.events[0].body, "Old note");
  assert.equal(state.tasks[0].c, state.contacts[0].id);
  assert.equal(
    (
      await request("/api/action", {
        workspace: state.w.id,
        action: "lead",
        name: "New customer",
      })
    ).status,
    200,
  );
  assert.equal((await (await request("/api/state")).json()).contacts.length, 2);
  assert.equal(row.state.contacts.length, 1);
  process.env.MANGO_ENCRYPTION_KEY = "test-only-encryption";
  const workspace = state.w.id,
    apiKey = "test-workspace-key";
  assert.equal(
    (await request("/api/action", { workspace, action: "brain", apiKey }))
      .status,
    200,
  );
  const saved = await (await request("/api/state")).json();
  assert.equal(saved.hasWorkspaceKey, true);
  assert.ok(!JSON.stringify([saved, row]).includes(apiKey));
  const original = globalThis.fetch;
  let checked = false;
  t.mock.method(globalThis, "fetch", (url, options) => {
    if (!String(url).startsWith("https://generativelanguage.googleapis.com/"))
      return original(url, options);
    checked = true;
    assert.equal(options.headers["x-goog-api-key"], apiKey);
    if (options.method === "POST") {
      assert.deepEqual(JSON.parse(options.body), {
        contents: [{ role: "user", parts: [{ text: "Reply with OK." }] }],
      });
      return Promise.resolve(
        Response.json({
          candidates: [{ content: { parts: [{ text: "OK" }] } }],
        }),
      );
    }
    assert.equal(options.body, undefined);
    return Promise.resolve(
      new Response(
        JSON.stringify({
          models: [
            {
              name: "models/gemini-2.5-flash",
              supportedGenerationMethods: ["generateContent"],
            },
          ],
        }),
      ),
    );
  });
  assert.equal((await request("/api/gemini-check", { workspace })).status, 200);
  assert.ok(checked);
  assert.equal(
    (
      await request("/api/action", {
        workspace,
        action: "brain",
        disconnect: true,
      })
    ).status,
    200,
  );
  assert.equal(
    (await (await request("/api/state")).json()).hasWorkspaceKey,
    false,
  );
  cookies.clear();
  assert.equal((await request("/api/history/a")).status, 401);
});

test("Private Supabase Storage survives reload and rejects stale and cross-owner updates", async () => {
  const { openVault } = await import("../vault.js");
  const objects = new Map();
  const store = {
    async list(prefix) {
      return {
        data: [...objects.keys()]
          .filter((name) => name.startsWith(prefix + "/"))
          .sort()
          .reverse()
          .map((name) => ({ name: name.split("/").pop() })),
      };
    },
    async download(path) {
      return { data: new Blob([objects.get(path)]) };
    },
    async upload(path, bytes) {
      if (objects.has(path)) return { error: { statusCode: 409 } };
      objects.set(path, bytes);
      return {};
    },
    async remove(paths) {
      for (const k of paths) objects.delete(k);
    },
  };
  const a = await openVault(store, "a");
  await a.save({ version: 1, contacts: [{ name: "A" }] });
  assert.deepEqual((await openVault(store, "a")).state.mangoV2.contacts, [
    { name: "A" },
  ]);
  assert.deepEqual((await openVault(store, "b")).state, {});
  await assert.rejects(() => a.save({ version: 1 }), { status: 409 });
});

test("Google sign-in stays on a configured production alias and never trusts arbitrary hosts", async () => {
  const { loginOrigin } = await import("../cloud.js");
  const env = {
    VERCEL_ENV: "production",
    VERCEL: "1",
    VERCEL_PROJECT_PRODUCTION_URL: "primary.example.com",
    MANGO_PUBLIC_HOSTS: "crm.example.org, crm.example.net",
  };
  assert.equal(loginOrigin("crm.example.org", env), "https://crm.example.org");
  assert.equal(
    loginOrigin("crm.example.org.other.test", env),
    "https://primary.example.com",
  );
  assert.equal(
    loginOrigin("crm.example.net", {
      ...env,
      VERCEL_ENV: "preview",
      VERCEL_URL: "preview.example.com",
    }),
    "https://preview.example.com",
  );
});
