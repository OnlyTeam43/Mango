import {serverReady} from "./server-ready.mjs";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
const child = spawn(process.execPath, ["server.js"], {
  env: { ...process.env, PORT: "3297", DB_PATH: ":memory:" },
});
process.on("exit", () => child.kill());
await serverReady(child,3297);
const b = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
const p = await b.newPage({
  viewport: { width: 820, height: 1080 },
  hasTouch: true,
  isMobile: true,
});
p.on("pageerror", (e) => {
  console.log(e.message);
  process.exitCode = 1;
});
p.setDefaultTimeout(5000);
const click = (name) =>
  p.getByRole("button", { name, exact: true }).first().tap();
const fill = (label, v) => p.getByLabel(label).first().fill(v);
const nav = async (name) => {
  await click("Menu");
  await click(name);
};
try {
  await p.goto("http://127.0.0.1:3297");
  await p.getByLabel("Business name").fill("Test business");
  await p.getByLabel("Email").fill("test@example.com");
  await p.getByLabel("Password").fill("fictional password");
  await click("Create account");
  await click("New lead");
  await fill("Full name", "Test Prospect");
  await fill("First note", "Need room");
  await click("Create lead");
  await p.getByText("Test Prospect", { exact: true }).first().tap();
  await click("Add note");
  await p.locator("textarea").fill("Visit Friday");
  await click("Save");
  await p.getByText("Visit Friday").waitFor();
  await click("Edit details");
  await p.getByLabel("Deal stage").selectOption("Won");
  await click("Save changes");
  await nav("WhatsApp");
  await click("Import");
  await p.locator("input[type=file]").setInputFiles({
    name: "contacts.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(
      "Name,Phone,City,Consent\nTest User,9000000001,Bhopal,Yes\nTest User 2,9000000002,Bhopal,No\nTest User,9000000001,Bhopal,Yes",
    ),
  });
  await click("Import 2 contacts");
  await nav("WhatsApp");
  await p.getByRole("button", { name: /Groups Invite/ }).tap();
  await click("Add group");
  await fill("Group name", "Demo group");
  await fill(
    "WhatsApp group invite link",
    "https://chat.whatsapp.com/abcdefghijklmnopqrstuv",
  );
  await click("Save group");
  await click("Prepare 1 invitations");
  await p.getByText("Open chat").waitFor();
  assert.match(
    await p.getByText("Open chat").getAttribute("href"),
    /^https:\/\/wa.me\/919000000001/,
  );
  const [file] = await Promise.all([
    p.waitForEvent("download"),
    p.getByText(/Export 1 queued/).tap(),
  ]);
  assert.ok((await file.suggestedFilename()).endsWith("vcf"));
  await click("Mark sent");
  await click("Confirm joined");
  await p.getByText(/2 confirmed members/).waitFor();

  console.log("Tablet test passed");
} catch (e) {
  console.error(e, (await p.locator("body").innerText()).slice(-500));
  process.exitCode = 1;
} finally {
  await b.close();
  child.kill();
}
