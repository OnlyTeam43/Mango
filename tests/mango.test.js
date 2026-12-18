import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import { vcards } from "../src/core.js";
test("Mango pilot", async (t) => {
  const child = spawn(process.execPath, ["server.js"], {
    env: { ...process.env, PORT: 3299, DB_PATH: ":memory:" },
    stdio: "inherit",
  });
  t.after(() => child.kill());
  let cookie = "",
    workspace;
  async function req(path, body, expected = 200) {
    const r = await fetch("http://localhost:3299/api/" + path, {
      method: body ? "POST" : "GET",
      headers: { cookie, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (r.headers.get("set-cookie"))
      cookie = r.headers.get("set-cookie").split(";")[0];
    const json = await r.json();
    assert.equal(r.status, expected, json?.error);
    return json;
  }
  const send = (action, data = {}, code) =>
    req("action", { workspace, action, ...data }, code);
  for (let i = 0; i < 50; i++) {
    try {
      await req("state");
      break;
    } catch {
      await sleep(100);
    }
  }
  await req("access", {
    action: "register",
    email: "owner@example.com",
    password: "long test only",
    name: "Business A",
  });
  workspace = (await req("state")).w.id;
  let c;
  await t.test(
    "repeated form submissions, new message, one active follow-up",
    async () => {
      const payload = {
        name: "Test",
        note: "Need a room",
        phone: "9810000000",
        ref: "one",
      };
      for (let ref of ["one", "one", "two"])
        await req("enquiry/" + workspace, { ...payload, ref });
      const data = await req("state");
      assert.equal(data.contacts.length, 1);
      assert.equal(data.tasks.length, 1);
      assert.equal(data.events.length, 2);
      c = data.contacts[0];
    },
  );
  await t.test(
    "selected lead note, edit and conversion cancel reminders",
    async () => {
      await send("lead", { name: "Another", source: "Phone" });
      await send("note", {
        id: c.id,
        body: "Call tomorrow",
        due: "2030-01-01T12:00:00+05:30",
      });
      let n = (await req("state")).events.find(
        (x) => x.body === "Call tomorrow",
      );
      assert.equal(n.c, c.id);
      await send("revise", {
        id: n.id,
        previous: n.body,
        body: "Call at noon",
      });
      await send("edit", { ...c, stage: "Won", amount: 1234 });
      const state = await req("state");
      assert.equal(state.tasks.filter((x) => x.c === c.id).length, 0);
      assert.equal(
        state.events.find((x) => x.id === n.id).body,
        "Call at noon",
      );
      await send("edit", { ...c, stage: "Lost" }, 409);
    },
  );
  await t.test("businesses stay separate", async () => {
    const orig = workspace;
    await send("workspace", { name: "Business B" });
    const data = await req("state");
    assert.equal(data.contacts.length, 0);
    await send("lead", { name: "Stale tab" }, 409);
    workspace = data.w.id;
    assert.deepEqual(await req("history/" + c.id), []);
    await send("switch", { id: orig });
    workspace = orig;
  });
  await t.test(
    "10,000 rows · duplicates, invitations, opt-out, limits and confirmed joins",
    async () => {
      const rows = Array.from({ length: 10000 }, (_, i) => ({
        phone: 9000000000 + i,
        name: "Test " + i,
        city: "Bhopal",
        consent: i % 2 === 0,
      }));
      const added = await send("import", { rows });
      assert.equal(added.added, 10000);
      const again = await send("import", { rows });
      assert.equal(again.duplicates, 10000);
      const g = (
        await send("group", {
          name: "Group",
          city: "Bhopal",
          audience: "Customer",
          url: "https://chat.whatsapp.com/abcdefghijklmnopqrstuv",
          count: 1,
        })
      ).id;
      assert.equal((await send("queue", { g })).added, 1023);
      assert.equal((await send("queue", { g })).added, 0);
      const data = await req("state");
      const ids = new Set(data.invites.map((i) => i.c));
      const queue = data.contacts.filter((x) => ids.has(x.id));
      assert.ok(queue.every((c) => c.consent));
      assert.equal(vcards(queue).match(/BEGIN:VCARD/g).length, 1023);
      await send("edit", { ...queue[0], consent: false });
      await send("invite", { g, id: queue[0].id, status: "Invited" }, 400);
      await send("invite", { g, id: queue[1].id, status: "Invited" });
      await send("invite", { g, id: queue[1].id, status: "Joined" });
      assert.equal((await req("state")).groups[0].count, 2);
    },
  );
});
