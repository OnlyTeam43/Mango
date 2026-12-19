import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import handler from "../api/index.js";

test("Vercel routes serve an isolated demo without disk writes or account registration", async (t) => {
  delete process.env.MANGO_API_ORIGIN;
  process.env.DB_PATH = "/missing-directory/mango.db";
  const server = createServer(handler);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => server.close());
  const base = "http://127.0.0.1:" + server.address().port;
  const access = (action) =>
    fetch(base + "/api?route=access", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
  assert.equal((await access("register")).status, 503);
  const demo = await access("demo");
  assert.equal(demo.status, 200);
  const cookie = demo.headers.get("set-cookie").split(";")[0];
  const state = await (
    await fetch(base + "/api/state", { headers: { cookie } })
  ).json();
  assert.equal(state.temporary, true);
  assert.ok(state.contacts.length);
  const history = await fetch(
    base + "/api?route=history%2F" + state.contacts[0].id,
    { headers: { cookie } },
  );
  assert.equal(history.status, 200);
  process.env.MANGO_API_ORIGIN = "http://invalid";
  assert.equal((await fetch(base + "/api/state")).status, 502);
});
