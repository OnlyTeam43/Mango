import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
const child = spawn(process.execPath, ["server.js"], {
  env: { ...process.env, PORT: "3288", DB_PATH: ":memory:" },
});
process.on("exit", () => child.kill());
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
  console.log("New screens passed");
} catch (e) {
  console.error(e, (await p.locator("body").innerText()).slice(-640));
  await shot("failure");
  process.exitCode = 1;
} finally {
  await b.close();
  child.kill();
}
