import {serverReady} from "./server-ready.mjs";
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
const child = spawn(process.execPath, ["server.js"], {
  env: { ...process.env, PORT: "3292", DB_PATH: ":memory:" },
});
process.on("exit", () => child.kill());
await serverReady(child,3292);
const b = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
const p = await b.newPage({
  viewport: { width: 820, height: 1080 },
  hasTouch: true,
  isMobile: true,
});
p.setDefaultTimeout(15000);
p.on("pageerror", (e) => {
  console.error(e);
  process.exitCode = 1;
});
const click = (name) =>
  p.getByRole("button", { name, exact: true }).first().tap();
const shot = async (name) => {
  await p.waitForTimeout(200);
  if (process.env.SHOTS)
    await p.screenshot({ path: process.env.SHOTS + "/mango-" + name + ".png" });
};
import assert from "node:assert/strict";
const root = "http://127.0.0.1:3292";
try {
  const register = await p.request.post(root + "/api/access", {
    data: {
      action: "register",
      email: "chat@example.org",
      password: "test password only",
      name: "Mango Studio",
    },
  });
  assert.equal(register.status(), 200);
  await p.goto(root + "/?calls=1");
  await click("Link phone");
  await p.getByPlaceholder("Business phone name").fill("Store 1");
  await click("Create device key");
  const token = await p.getByLabel(/Private device key/).inputValue();
  const stamp = Date.now() - 20000;
  const sync = () =>
    p.request.post(root + "/api/calls/sync", {
      headers: { Authorization: "Bearer " + token },
      data: {
        calls: ["missed", "in", "out"].map((direction, i) => ({
          at: stamp + i,
          seconds: i === 1 ? 48 : 0,
          phone: "982560000" + i,
          direction,
        })),
      },
    });
  const response = await sync();
  assert.deepEqual(await response.json(), { added: 2, leads: 2 });
  await p.reload();
  await p.getByRole("button", { name: /Missed\s*1/ }).waitFor();
  await shot("calls");
  await p.getByRole("button", { name: /^Connected\s*1/ }).tap();
  assert.equal(await p.locator(".call-row a").count(), 1);
  await click("Link phone");
  await click("Revoke");
  await p
    .getByRole("button", { name: "Revoke" })
    .waitFor({ state: "detached" });
  assert.equal((await sync()).status(), 401);
  await p.setViewportSize({ width: 390, height: 780 });
  await click("Close setup");
  await shot("calls-phone");
  assert.ok(
    await p.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth + 1,
    ),
  );
  console.log(
    "Phone pairing, call ingestion, filters, mobile and revoke passed",
  );
} catch (e) {
  console.error(e);
  process.exitCode = 1;
} finally {
  await b.close();
  child.kill();
}
