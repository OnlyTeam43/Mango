import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import express from "express";
import pg from "pg";
import { cloudApp } from "../cloud.js";
import { database } from "../relational.js";
import { createCRM } from "../crm.js";
import { relationalContext, importAccount } from "../relational.js";
import { allowEnquiry } from "../limits.js";
import { prioritize, retrieve, callRule } from "../intelligence.js";
import { readToken } from "../device-auth.js";

test("Priorities respect future promises, closed deals and source outcomes", () => {
  const contacts = [
    { id: "a", source: "Phone", lastStatus: "Missed" },
    { id: "b", source: "Web" },
    { id: "c", lastStatus: "Missed" },
  ];
  const tasks = ["a", "b", "c"].map((c) => ({
    c,
    due: c === "c" ? "2100-01-01" : "2020-01-01",
  }));
  const history = Array.from({ length: 12 }, () => ({
    source: "Phone",
    stage: "Won",
  }));
  const ranked = prioritize([...contacts, ...history], tasks);
  assert.equal(ranked.length, 3);
  assert.equal(ranked[0].id, "a");
  assert.equal(ranked[0].history.won, 12);
  assert.equal(ranked[2].score, 0);
  assert.equal(callRule("Missed", "Lost"), null);
  assert.deepEqual(
    retrieve(
      "tractor price",
      ["tractor service", "unrelated", "tractor price quote"],
      1,
    ),
    ["tractor price quote"],
  );
});

test(
  "PostgreSQL migration, concurrent callers, phone sync, revocation and isolation",
  { skip: !process.env.MANGO_TEST_DATABASE_URL },
  async (t) => {
    const pool = new pg.Pool({
      connectionString: process.env.MANGO_TEST_DATABASE_URL,
    });

    const migration = readFileSync("supabase/migrations/0008_relational_crm.sql", "utf8");
    // Re-running from a fresh SQL editor session must not depend on search_path.
    await pool.query(migration);
    await pool.query(migration);
    const check = await pool.query(
      "SELECT to_regclass('mango.members') IS NOT NULL AS members, to_regclass('mango.by_account') IS NOT NULL AS indexed",
    );
    assert.deepEqual(check.rows[0], { members: true, indexed: true });
    const users = ["owner", "caller", "other"].map((name) => ({
      id: randomUUID(),
      email: randomUUID() + "@example.org",
      name,
    }));
    const ids = users.map((u) => u.id);
    const master = randomUUID();
    for (const user of users) {
      const legacy = await createCRM({
        user,
        state: {
          contacts: [{ id: "legacy", name: "Existing", phone: "9800000000" }],
        },
      });
      const snapshot = legacy.locals.exportSnapshot();
      user.w = snapshot.active;
      await Promise.all(
        [0, 1].map(() => importAccount(pool, user, async () => snapshot)),
      );
    }
    t.after(async () => {
      await pool.query("DELETE FROM mango.profiles WHERE account=ANY($1)", [
        ids,
      ]);
      await pool.query("DELETE FROM mango.workspaces WHERE owner=ANY($1)", [
        ids,
      ]);
      await pool.end();
    });
    const [owner, caller, other] = users;
    const app = express();
    app.use(async (req, res, next) => {
      const user = users[Number(req.get("test-user"))];
      const context = await relationalContext(pool, user, null, master);
      const router = await createCRM({
        ...context,
        deviceEnabled: true,
        deviceKey: master,
      });
      router(req, res, next);
    });
    const server = app.listen(0, "127.0.0.1");
    await new Promise((r) => server.once("listening", r));
    t.after(() => server.close());
    async function api(path, body, user = owner, status = 200, token = "") {
      const result = await fetch(
        "http://127.0.0.1:" + server.address().port + "/api/" + path,
        {
          method: body ? "POST" : "GET",
          headers: {
            "content-type": "application/json",
            "test-user": String(users.indexOf(user)),
            authorization: "Bearer " + token,
          },
          body: body
            ? JSON.stringify({ workspace: owner.w, ...body })
            : undefined,
        },
      );
      assert.equal(
        result.status,
        status,
        path + " " + (result.ok ? "" : await result.clone().text()),
      );
      if (path.startsWith("file")) return result.text();
      return result.json();
    }
    assert.equal((await api("state")).contacts.length, 1);
    await api("team", { action: "add", value: caller.email });
    await api(
      "action",
      { action: "switch", workspace: caller.w, id: owner.w },
      caller,
    );
    await api(
      "action",
      { action: "switch", workspace: other.w, id: owner.w },
      other,
      403,
    );
    await api("action", { action: "brain" }, caller, 403);
    await api("whatsapp", { action: "connect" }, caller, 403);
    await api("action", {
      action: "note",
      body: "Owner private",
      contactId: "",
    });
    assert.equal((await api("state", null, caller)).events.length, 0);
    const device = await api("devices", { action: "pair", name: "Test" });
    assert.equal(readToken(device.token, master).workspace, owner.w);
    const sync = (calls, status = 200) =>
      api("calls/sync", { calls }, owner, status, device.token);
    const base = Date.now() - 600000;
    const miss = {
      at: base,
      phone: "9811111111",
      seconds: 0,
      direction: "missed",
    };
    // Exercise the same no-cookie device endpoint used by Vercel. Supabase Auth
    // must not be contacted for device tokens.
    process.env.MANGO_DATABASE_URL = process.env.MANGO_TEST_DATABASE_URL;
    process.env.MANGO_ENCRYPTION_KEY = master;
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.invalid";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "local-test";
    const production = cloudApp().listen(0, "127.0.0.1");
    await new Promise((r) => production.once("listening", r));
    t.after(async () => {
      production.close();
      await database().end();
    });
    const endpoint =
      "http://127.0.0.1:" + production.address().port + "/api/calls/sync";
    const phonePost = (token) =>
      fetch(endpoint, {
        method: "POST",
        headers: {
          authorization: "Bearer " + token,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ calls: [] }),
      });
    assert.equal((await phonePost(device.token + "a")).status, 401);
    assert.equal((await phonePost(device.token)).status, 200);
    const outputs = await Promise.all([sync([miss]), sync([miss])]);
    assert.equal(outputs[0].leads + outputs[1].leads, 1);
    await sync([{ ...miss, at: base + 1000, direction: "out" }]);
    const c = (await api("state", null, caller)).contacts.find(
      (c) => c.phone === "919811111111",
    );
    assert.equal(c.lastStatus, "Not connected");
    const later = { ...miss, at: base + 5000, direction: "out", seconds: 15 };
    await Promise.all([
      sync([later]),
      api(
        "action",
        {
          action: "note",
          id: c.id,
          body: "Follow up",
          file: { name: "a.pdf", mime: "application/pdf", data: "eA==" },
        },
        caller,
      ),
    ]);
    await sync([{ ...miss, at: base + 2000 }]);
    const saved = await api("state");
    assert.equal(
      saved.contacts.find((x) => x.id === c.id).lastStatus,
      "Connected",
    );
    assert.equal(saved.tasks.filter((x) => x.c === c.id).length, 1);
    assert.equal((await api("calls")).calls.length, 4);
    assert.equal((await api("calls", null, other)).calls.length, 0);
    const note = saved.events.find((e) => e.c === c.id);
    assert.equal(await api("file/" + note.id), "x");
    await api("file/" + note.id, null, other, 404);
    const inbox = {...later, ref: randomUUID(), choice:"auto", body:"Please send a quotation", name:"Phone customer", due:Date.now()+86400000};
    const pushNote = (token, input) => fetch(endpoint, {
      method:"POST", headers: {authorization:"Bearer "+token,"Content-Type":"application/json"},
      body: JSON.stringify({calls:[],inbox:input}),
    });
    const second = await api("devices",{action:"pair",name:"Second phone"});
    assert.equal((await pushNote(second.token,inbox)).status,409);
    assert.equal((await pushNote(device.token,{...inbox,phone:"9800000000"})).status,409);
    const result = await pushNote(device.token,inbox);
    assert.equal(result.status,200);
    assert.equal((await result.json()).followup,"Follow up on pricing");
    assert.equal((await (await pushNote(device.token,inbox)).json()).repeated,true);
    const annotated = await api("state");
    const person = annotated.contacts.find(x=>x.id===c.id);
    assert.equal(person.name,inbox.name);
    assert.match(person.memory,/quotation/);
    assert.match(person.draft,/quotation/);
    assert.equal(annotated.events.filter(e=>e.c===c.id && e.folder==="Call inbox").length,1);
    const next=annotated.tasks.filter(t=>t.c===c.id);
    assert.equal(next.length,1);
    assert.equal(Date.parse(next[0].due),inbox.due);
    await api("devices",{action:"revoke",id:(await api("calls")).devices.find(d=>d.name==="Second phone").id});
    await api("action", { action: "brain", rules: "Test" });
    await api("action", { action: "template", name: "Test", body: "Hi" });
    await api("action", {
      action: "group",
      name: "Group",
      url: "https://chat.whatsapp.com/abcdefghijklmnop",
      count: 1,
    });
    const rows = Array.from({ length: 501 }, (_, i) => ({
      name: "buyer " + i,
      phone: String(9824000000 + i),
      marketing: "yes",
      consent: "yes",
    }));
    const out = await api("action", { action: "import", rows });
    assert.equal(out.added, 501);
    const imported = await api("state");
    assert.equal(
      (await api("action", { action: "queue", g: imported.groups[0].id }))
        .added,
      501,
    );
    await api("action", {
      action: "campaign",
      ids: imported.contacts
        .filter((c) => c.source === "Import" && c.marketing)
        .map((c) => c.id),
      name: "New rate sheet",
      body: "Hello {{Name}}",
    });
    assert.equal((await api("state")).recipients.length, 501);
    const target = imported.contacts.find((c) => c.marketing);
    await api("action", { ...target, stage: "Won", action: "edit" });
    await api(
      "action",
      { ...target, stage: "Won", action: "edit" },
      caller,
      409,
    );
    await api("action", { action: "workspace", name: "Second" });
    const secondary = await api("state");
    assert.equal(secondary.contacts.length, 0);
    await api("action", {
      workspace: secondary.w.id,
      action: "switch",
      id: owner.w,
    });
    const key = randomUUID();
    const results = await Promise.all(
      Array.from({ length: 25 }, () => allowEnquiry(pool, key)),
    );
    assert.equal(results.filter(Boolean).length, 20);
    await api("devices", {
      action: "revoke",
      id: (await api("calls")).devices[0].id,
    });
    await sync([miss], 401);
    assert.equal((await phonePost(device.token)).status, 401);
    await api("team", { action: "remove", value: caller.id });
    assert.equal((await api("state", null, caller)).w.id, caller.w);
  },
);

test("Local search and priority questions never invoke Gemini", async () => {
  const { plan } = await import("../monga.js");
  const args = {
    w: { id: "test" },
    apiKey: "mock",
    all: (sql) =>
      sql.includes("FROM events")
        ? [{ body: "Tractor quote" }]
        : sql.includes("FROM contacts")
          ? [{ id: "1", name: "Asha", stage: "New", lastStatus: "Missed" }]
          : [{ c: "1", title: "Call back", due: "2020-05-22T10:00:00Z" }],
    settings: { allowNotes: true },
    check: assert.ok,
    clean: (x) => x,
  };
  const ask = (prompt) =>
    plan({ ...args, p: { mode: "Chat", prompt } }, () =>
      assert.fail("Gemini called"),
    );
  assert.match((await ask("Plan my day")).answer, /Asha/);
  assert.match((await ask("Search notes tractor")).answer, /Tractor quote/);
  args.settings.allowNotes = false;
  assert.doesNotMatch(
    (await ask("Search notes tractor")).answer,
    /Tractor quote/,
  );
});
