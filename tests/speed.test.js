import test from "node:test";
import assert from "node:assert/strict";
import { greeting } from "../src/greeting.js";
import { generate, readGeminiStream, replyText } from "../gemini.js";

test("Only standalone greetings are answered on device", () => {
  for (const input of ["Hi", "hello!", "Hey Monga 👋", "नमस्ते मोंगा।", "हेलो"])
    assert.ok(greeting(input));
  for (const input of [
    "Hi, plan my day",
    "hello world",
    "history",
    "नमस्ते, आज क्या करूँ?",
    "",
  ])
    assert.equal(greeting(input), "");
});
test("Gemini chat streams visible UTF-8 fragments and keeps final token count", async () => {
  const events = ["नमस्ते", " मित्र"].map((text) => ({
    candidates: [
      { content: { parts: [{ thought: true, text: "private" }, { text }] } },
    ],
  }));
  events.push({ usageMetadata: { totalTokenCount: 12 } });
  const bytes = new TextEncoder().encode(
    events.map((e) => "data: " + JSON.stringify(e)).join("\r\n\r\n"),
  );
  const { response } = await generate(
    "mock",
    "auto",
    {},
    async (url) => {
      assert.match(url, /:streamGenerateContent\?alt=sse$/);
      return new Response(
        new ReadableStream({
          start(c) {
            for (const byte of bytes) c.enqueue(Uint8Array.of(byte));
            c.close();
          },
        }),
      );
    },
    true,
  );
  const parts = [];
  const out = await readGeminiStream(response.body, (d) => parts.push(d));
  assert.deepEqual(parts, ["नमस्ते", " मित्र"]);
  assert.equal(replyText(out), "नमस्ते मित्र");
  assert.equal(out.usageMetadata.totalTokenCount, 12);
});

test("Chat API delivers partial text before generation finishes", async (t) => {
  process.env.DB_PATH = ":memory:";
  process.env.GEMINI_API_KEY = "mock";
  const { createCRM } = await import("../crm.js");
  const server = (await createCRM()).listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  t.after(() => server.close());
  const url = "http://127.0.0.1:" + server.address().port + "/api/";
  const post = (path, data, cookie = "") =>
    fetch(url + path, {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie },
      body: JSON.stringify(data),
      signal: AbortSignal.timeout(5000),
    });
  const access = await post("access", {
    action: "register",
    email: "speed@example.org",
    password: "test password only",
    name: "Speed",
  });
  const cookie = access.headers.get("set-cookie").split(";")[0];
  const state = await (
    await fetch(url + "state", { headers: { cookie } })
  ).json();
  const original = globalThis.fetch;
  let finish;
  t.mock.method(globalThis, "fetch", async (address, options) => {
    if (!address.startsWith("https://generativelanguage.googleapis.com/"))
      return original(address, options);
    const stream = new ReadableStream({
      start(c) {
        const send = (text) =>
          c.enqueue(
            new TextEncoder().encode(
              "data: " +
                JSON.stringify({
                  candidates: [{ content: { parts: [{ text }] } }],
                }) +
                "\n\n",
            ),
          );
        send("First");
        finish = () => {
          send(" second");
          c.close();
        };
      },
    });
    return new Response(stream, {
      headers: { "Content-Type": "text/event-stream" },
    });
  });
  const response = await post(
    "monga",
    {
      workspace: state.w.id,
      mode: "Chat",
      prompt: "Test streaming",
      stream: true,
    },
    cookie,
  );
  assert.match(response.headers.get("content-type"), /ndjson/);
  const { lines } = await import("../chat-stream.js");
  const rows = lines(response.body);
  assert.equal(JSON.parse((await rows.next()).value).delta, "First");
  finish();
  assert.equal(JSON.parse((await rows.next()).value).delta, " second");
  assert.equal(
    JSON.parse((await rows.next()).value).result.answer,
    "First second",
  );
  assert.equal((await rows.next()).done, true);
});
