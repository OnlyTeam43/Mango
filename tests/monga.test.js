import test from "node:test";
import assert from "node:assert/strict";
import { plan } from "../monga.js";
test("Gemini proposals use selected lead, current version and valid fields only", async () => {
  const c = {
    id: "1",
    name: "Asha",
    version: 3,
    stage: "New",
    source: "Website",
  };
  const args = {
    w: { name: "Studio", id: "w" },
    apiKey: "mock",
    all: (q) =>
      q.includes("FROM contacts")
        ? [c, { ...c, id: "2", name: "Unrelated" }]
        : [],
    c,
    settings: { rules: "No discounts" },
    p: { prompt: "Suggest next step" },
    check: assert.ok,
    clean: (s) => s || "",
  };
  const fake = async (url, request) => {
    assert.ok(!request.body.includes("Unrelated"));
    assert.equal(
      request.body.includes("No discounts"),
      args.p.mode !== "Transcription",
    );
    const text = JSON.stringify({
      answer: "Review",
      lead: { name: "Test customer", marketing: true },
      changes: [
        { id: "2", stage: "Won" },
        { id: "1", version: 7, draft: "Hi Asha", stage: "Fake", due: "Friday" },
      ],
    });
    return {
      ok: true,
      json: async () => ({
        candidates: [{ content: { parts: [{ text }] } }],
        usageMetadata: { totalTokenCount: 81 },
      }),
    };
  };
  const result = await plan(args, fake);
  assert.deepEqual(result.changes, [{ id: "1", version: 3, draft: "Hi Asha" }]);
  assert.equal(result.tokens, 81);
  const screen = await plan(
    { ...args, c: null, p: { mode: "Screen", prompt: "Read profile" } },
    fake,
  );
  assert.equal(screen.lead.name, "Test customer");
  assert.equal(screen.lead.marketing, undefined);
  assert.deepEqual(screen.changes, []);
  args.p.mode = "Transcription";
  assert.deepEqual((await plan(args, fake)).changes, []);
});

test("Chat carries turns, uses selected model, and returns plain text without CRM proposals", async () => {
  const args = {
    w: { id: "w", name: "Studio" },
    apiKey: "test",
    settings: {},
    p: {
      mode: "Chat",
      model: "gemini-2.5-pro",
      prompt: "In Hindi?",
      previous: [{ question: "Say hello", answer: "Hello" }],
    },
    all: () => [],
    check: assert.ok,
    clean: (s) => s || "",
  };
  const r = await plan(args, async (url, options) => {
    assert.match(url, /gemini-2.5-pro:generateContent$/);
    const payload = JSON.parse(options.body);
    assert.deepEqual(
      payload.contents.map((x) => x.role),
      ["user", "model", "user"],
    );
    assert.equal(payload.generationConfig.responseSchema, undefined);
    return {
      ok: true,
      json: async () => ({
        candidates: [{ content: { parts: [{ text: "नमस्ते!" }] } }],
      }),
    };
  });
  assert.equal(r.answer, "नमस्ते!");
  assert.deepEqual(r.changes, []);
  await assert.rejects(
    plan({ ...args, p: { ...args.p, model: "other/model" } }),
    /Choose a Gemini/,
  );
});
test("Auto retries a retired model with an available text model", async () => {
  const { generate } = await import("../gemini.js");
  let calls = 0;
  const r = await generate("test", null, {}, async (url) => {
    calls++;
    if (calls === 1) return { status: 404 };
    if (calls === 2)
      return {
        ok: true,
        json: async () => ({
          models: ["gemini-3-image", "gemini-3-flash"].map((id) => ({
            name: "models/" + id,
            supportedGenerationMethods: ["generateContent"],
          })),
        }),
      };
    assert.match(url, /gemini-3-flash:generateContent/);
    return { ok: true };
  });
  assert.equal(r.id, "gemini-3-flash");
  assert.equal(calls, 3);
});

test("Hi in Auto skips a stale first listing and continues after a second model fails", async (t) => {
  const before = process.env.GEMINI_MODEL;
  process.env.GEMINI_MODEL = "gemini-2.5-flash";
  t.after(() => {
    if (before === undefined) delete process.env.GEMINI_MODEL;
    else process.env.GEMINI_MODEL = before;
  });
  const attempted = [];
  const result = await plan(
    {
      w: { id: "w", name: "Test" },
      p: { prompt: "Hi", mode: "Chat", model: "auto" },
      settings: {},
      apiKey: "fake",
      all: () => [],
      check: assert.ok,
      clean: (s) => s || "",
    },
    async (url, options) => {
      if (!options.body)
        return Response.json({
          models: [
            "gemini-2.5-flash",
            "gemini-2.5-flash",
            "gemini-3-flash",
            "gemini-3-flash-lite",
          ].map((id) => ({
            name: "models/" + id,
            supportedGenerationMethods: ["generateContent"],
          })),
        });
      const model = url.split("/").pop().split(":")[0];
      attempted.push(model);
      assert.equal(
        JSON.parse(JSON.parse(options.body).contents[0].parts[0].text).request,
        "Hi",
      );
      if (attempted.length < 3) return new Response("", { status: 404 });
      return Response.json({
        candidates: [{ content: { parts: [{ text: "Hello!" }] } }],
      });
    },
  );
  assert.deepEqual(attempted, [
    "gemini-2.5-flash",
    "gemini-3-flash",
    "gemini-3-flash-lite",
  ]);
  assert.equal(result.model, "gemini-3-flash-lite");
  assert.equal(result.answer, "Hello!");
});

test("Pinned models stay pinned and Auto stops on key or quota failures", async () => {
  const { generate } = await import("../gemini.js");
  for (const [choice, status] of [
    ["gemini-2.5-flash", 404],
    ["auto", 403],
    ["auto", 429],
  ]) {
    let calls = 0;
    await generate("test", choice, {}, async () => {
      calls++;
      return new Response("", { status });
    });
    assert.equal(calls, 1);
  }
});
