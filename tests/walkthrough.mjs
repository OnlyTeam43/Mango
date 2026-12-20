import {serverReady} from "./server-ready.mjs";
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
const child = spawn(process.execPath, ["server.js"], {
  env: { ...process.env, PORT: "3288", DB_PATH: ":memory:" },
});
process.on("exit", () => child.kill());
await serverReady(child,3288);
const b = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
const p = await b.newPage({
  viewport: { width: 820, height: 1080 },
  hasTouch: true,
  isMobile: true,
});
p.setDefaultTimeout(5000);
p.on("pageerror", (e) => {
  console.error(e);
  process.exitCode = 1;
});
const click = (name) =>
  p.getByRole("button", { name, exact: true }).first().tap();
const nav = async (name) => {
  await click("Menu");
  await p
    .getByRole("button", { name: new RegExp("^" + name) })
    .first()
    .tap();
};
const shot = async (name) => {
  await p.waitForTimeout(200);
  if (process.env.SHOTS)
    await p.screenshot({ path: process.env.SHOTS + "/mango-" + name + ".png" });
};
try {
  await p.goto("http://127.0.0.1:3288");
  await p.getByLabel("Business name").fill("Test business");
  await p.getByLabel("Email").fill("test@example.com");
  await p.getByLabel("Password").fill("fictional password");
  await click("Create account");
  await click("New lead");
  for (const [k, v] of Object.entries({
    name: "Meera Sen",
    phone: "+1 202 555 0135",
    city: "New Delhi",
    amount: "38000",
    note: "Requested a quote for 12 seats. Wants a short product demo on Friday.",
  }))
    await p.locator("[name=" + k + "]").fill(v);
  await p.getByLabel("Separate permission").check();
  await click("Create lead");
  await p.getByText("Meera Sen").first().tap();
  await shot("workspace");
  await p.getByLabel("Channel").selectOption("WhatsApp");
  await p.getByLabel("Outcome").selectOption("Replied");
  await p
    .getByLabel("Conversation or reply")
    .fill("Please send the quote and confirm Friday’s slot.");
  await click("Save & analyse");
  await p.getByText("Confirm 1 lead update").waitFor();
  await shot("monga");
  await click("Confirm 1 lead update");
  await p.getByText("Personal workspace", { exact: true }).waitFor();
  await click("Close");
  await nav("Tasks");
  await shot("tasks");
  await nav("WhatsApp");
  await shot("whatsapp");
  await p.getByText("Campaigns", { exact: true }).tap();
  await p.getByLabel("Campaign name").fill("Invitations");
  await click("Review · 1 contacts");
  await click("Confirm queue · 1 contacts");
  await p.getByText("Mark Sent").waitFor();
  await nav("Notes");
  await shot("notes");
  await nav("Settings");
  await shot("brain");
  const field = p.getByLabel("Gemini API key", { exact: true });
  await field.fill("local-test-only");
  await click("Save API key");
  await p.getByText("Workspace key saved").waitFor();
  if (await field.inputValue()) throw Error("Key not cleared");
  await p.reload();
  await nav("Settings");
  await p.getByText("Workspace key saved").waitFor();
  await click("Remove key");
  await click("Confirm removal");
  await p.getByText("Workspace key removed.").waitFor();
  await p.goto("http://127.0.0.1:3288/?screen=1");
  await p.getByText("Screen assistant", { exact: true }).waitFor();
  const screenshot = await p.screenshot();
  await p.locator('input[aria-label="Screenshot"]').setInputFiles({
    name: "demo.png",
    mimeType: "image/png",
    buffer: screenshot,
  });
  await p.getByAltText("Screen preview").waitFor();
  await p.getByLabel("Screen context").fill("Test screenshot note");
  await shot("screen");
  await click("Save as personal note");
  await nav("Notes");
  await p.getByText("Test screenshot note", { exact: true }).waitFor();
  await nav("Tools");
  await click("Open screen assistant");
  await click("Monga Brain");
  await p.getByText("Save Monga settings").waitFor();
  await p.route("**/api/state", async (route) => {
    const response = await route.fetch();
    const state = await response.json();
    await route.fulfill({ response, json: { ...state, aiReady: true } });
  });
  await p.route("**/api/monga", (route) =>
    route.fulfill({
      json: {
        provider: "Mock",
        answer: "Test reply",
        changes: [],
        lead: {
          name: "Nisha Rao",
          source: "Instagram",
          city: "Pune",
          note: "Demo on Tuesday",
        },
      },
    }),
  );
  await p.goto("http://127.0.0.1:3288/?screen=1");
  await p
    .getByLabel("Screen context")
    .fill("Nisha Rao, Pune. Demo on Tuesday.");
  await click("Analyse with Gemini");
  await click("Review new lead · Nisha Rao");
  if (
    (await p.locator("[name=name]").inputValue()) !== "Nisha Rao" ||
    (await p.locator("[name=source]").inputValue()) !== "Instagram"
  )
    throw Error("Wrong lead preview");
  await click("Create lead");
  await p.getByText("Nisha Rao", { exact: true }).first().waitFor();
  console.log("New screens passed");
} catch (e) {
  console.error(e, (await p.locator("body").innerText()).slice(-640));
  await shot("failure");
  process.exitCode = 1;
} finally {
  await b.close();
  child.kill();
}
