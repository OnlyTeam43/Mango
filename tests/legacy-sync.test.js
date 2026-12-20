import test from "node:test";
import assert from "node:assert/strict";
import { createCRM } from "../crm.js";
import express from "express";
import { randomUUID } from "node:crypto";

test("Legacy snapshots persist device data and the public enquiry budget across separate apps", async (t) => {
  const user = { id: randomUUID(), email: "test@local.test" },
    key = randomUUID();
  let state = {};
  const app = express();
  app.use(async (req, res, next) => {
    const routes = await createCRM({
      user,
      state: structuredClone(state),
      initial: !state.mangoV2,
      deviceEnabled: true,
      deviceKey: key,
      save: async (data) => {
        state = { mangoV2: data };
      },
    });
    routes(req, res, next);
  });
  const server = app.listen(0, "127.0.0.1");
  t.after(() => server.close());
  await new Promise((resolve) => server.once("listening", resolve));
  const root = "http://127.0.0.1:" + server.address().port + "/api/";
  const send = (path, data, token = "") =>
    fetch(root + path, {
      method: data ? "POST" : "GET",
      headers: {
        "content-type": "application/json",
        authorization: "Bearer " + token,
      },
      body: JSON.stringify(data),
    });
  const workspace = (await (await send("state")).json()).w.id;
  const { token } = await (
    await send("devices", { workspace, action: "pair" })
  ).json();
  const calls = [
    { phone: "9810000000", direction: "missed", at: Date.now(), seconds: 0 },
  ];
  assert.equal((await send("calls/sync", { calls }, token + "a")).status, 401);
  assert.deepEqual(await (await send("calls/sync", { calls }, token)).json(), {
    leads: 1,
    added: 1,
  });
  assert.deepEqual(await (await send("calls/sync", { calls }, token)).json(), {
    leads: 0,
    added: 0,
  });
  assert.equal((await (await send("calls")).json()).calls.length, 1);
  const time = Date.now();
  t.mock.method(Date, "now", () => time);
  for (let i = 0; i <= 20; i++) {
    const response = await send("enquiry/" + workspace, {
      name: "Test",
      ref: "one",
      note: "Hello",
      phone: "9800000000",
    });
    assert.equal(response.status, i < 20 ? 200 : 429);
  }
});
