import {serverReady} from "./server-ready.mjs";
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
const child = spawn(process.execPath, ["server.js"], {
  env: { ...process.env, PORT: "3289", DB_PATH: ":memory:" },
});
process.on("exit", () => child.kill());
await serverReady(child,3289);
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
const root = "http://127.0.0.1:3289";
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
  await p.goto(root + "/?chat=1");
  const box = p.getByLabel("Ask Monga", { exact: true });
  await box.fill("Hello");
  await box.press("Enter");
  await p.getByText(/Hi! How can I help/).waitFor();
  await click("New chat");
  await p.route("**/api/state", async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      json: { ...(await response.json()), aiReady: true },
    });
  });
  await p.route("**/api/models", (route) =>
    route.fulfill({ json: { models: ["gemini-2.5-flash", "gemini-2.5-pro"] } }),
  );
  const requests = [];
  await p.route("**/api/monga", async (route) => {
    const data = route.request().postDataJSON();
    requests.push(data);
    if (requests.length === 3)
      return route.fulfill({ status: 502, json: { error: "Please retry." } });
    const answer =
      requests.length === 1
        ? "नमस्ते! आज मैं आपकी क्या मदद कर सकता हूँ?"
        : "ज़रूर। आप किस तरह के ग्राहकों तक पहुँचना चाहते हैं?";
    if (requests.length === 1)
      return route.fulfill({
        contentType: "application/x-ndjson",
        body: [
          { delta: "नमस्ते!" },
          {
            result: {
              answer,
              model: data.model,
              provider: "Gemini",
              changes: [],
            },
          },
        ]
          .map((x) => JSON.stringify(x))
          .join("\n"),
      });
    return route.fulfill({
      json: { answer, model: data.model, provider: "Gemini", changes: [] },
    });
  });
  await p.reload();
  await p
    .locator('option[value="gemini-2.5-pro"]')
    .waitFor({ state: "attached" });
  await box.fill("Hi");
  const start = performance.now();
  await box.press("Enter");
  await p.getByText(/On device/).waitFor();
  console.log("Local greeting ms", Math.round(performance.now() - start));
  assert.equal(requests.length, 0);
  await box.fill("Hi, what is on my schedule?");
  await box.press("Enter");
  await p.locator(".reply").nth(1).waitFor();
  assert.equal(requests[0].stream, true);
  assert.equal(requests[0].previous[0].question, "Hi");
  assert.equal(requests[0].model, "auto");
  await click("New chat");
  requests.length = 0;
  await p.getByLabel("Choose model").selectOption("gemini-2.5-pro");
  await shot("chat");
  await box.fill("नमस्ते Monga, आज क्या करूँ?");
  await click("Send message");
  await p.locator(".reply").waitFor();
  await box.fill("मेरी मार्केटिंग में मदद करोगे?");
  await box.press("Enter");
  await p.locator(".reply").nth(1).waitFor();
  assert.equal(requests[1].previous[0].question, "नमस्ते Monga, आज क्या करूँ?");
  assert.equal(requests[1].model, "gemini-2.5-pro");
  await shot("conversation");
  await click("Plan my day");
  await click("Retry");
  await p.locator(".reply").nth(2).waitFor();
  await click("Close");
  await click("Open Monga");
  await p.locator(".reply").nth(2).waitFor();
  await p.setViewportSize({ width: 390, height: 780 });
  await shot("chat-phone");
  assert.ok(
    await p
      .locator(".ai-dialog")
      .evaluate((e) => e.scrollWidth <= e.clientWidth + 1),
  );
  await click("New chat");
  await p.getByText("What’s on your mind?").waitFor();
  console.log("Monga chat passed");
} catch (e) {
  console.error(e);
  await shot("chat-error");
  process.exitCode = 1;
} finally {
  await b.close();
  child.kill();
}
