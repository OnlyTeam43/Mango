import {
  availableModels,
  preferredModel,
  generate,
  replyText,
  apiError,
} from "./gemini.js";
import {
  randomUUID as id,
  randomBytes,
  createCipheriv,
  createDecipheriv,
} from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import * as webpush from "web-push";
import { closed, stages, day } from "./src/core.js";
import { channels, defaults, personalize, localTime } from "./src/recipes.js";
import { plan } from "./monga.js";

export async function setup({
  app,
  cloud,
  db,
  one,
  all,
  run,
  requireUser,
  clean,
  check,
  log,
  task,
  next,
  transaction,
  now,
}) {
  const addColumns = async (t, columns) => {
    const existing = (await all("pragma table_info(" + t + ")")).map(
      (col) => col.name,
    );
    for (const [k, def] of Object.entries(columns))
      if (!existing.includes(k))
        db.exec("ALTER TABLE " + t + " ADD COLUMN " + k + " " + def);
  };
  const str = "TEXT DEFAULT ''";
  if (!cloud?.db)
    await transaction(async () => {
      await addColumns("tasks", {
        priority: "TEXT DEFAULT 'Medium'",
        repeat: "TEXT DEFAULT 'Never'",
        completed: str,
      });
      await addColumns("contacts", {
        memory: str,
        requirement: str,
        draft: str,
        lastAt: str,
        lastStatus: str,
        marketing: "INTEGER DEFAULT 0",
        tags: str,
      });
      await addColumns("events", {
        folder: str,
        tags: str,
        pinned: "INTEGER DEFAULT 0",
        filename: str,
        mime: str,
        file: "BLOB",
      });
      db.exec(`
 CREATE TABLE IF NOT EXISTS brain(w TEXT PRIMARY KEY,config TEXT,secret TEXT);
 CREATE TABLE IF NOT EXISTS library(id TEXT PRIMARY KEY,w TEXT,name TEXT,body TEXT);
 CREATE TABLE IF NOT EXISTS campaigns(id TEXT PRIMARY KEY,w TEXT,name TEXT,due TEXT,body TEXT);
 CREATE TABLE IF NOT EXISTS recipients(w TEXT,campaign TEXT,c TEXT,status TEXT,message TEXT,PRIMARY KEY(campaign,c));
 CREATE TABLE IF NOT EXISTS decisions(id TEXT PRIMARY KEY,w TEXT,at TEXT,kind TEXT,detail TEXT,tokens INTEGER);
 CREATE TABLE IF NOT EXISTS pushes(w TEXT,session TEXT,endpoint TEXT PRIMARY KEY,subscription TEXT);
 CREATE TABLE IF NOT EXISTS alerts(endpoint TEXT,task TEXT,due TEXT,PRIMARY KEY(endpoint,task,due));
 CREATE INDEX IF NOT EXISTS scheduled ON tasks(status,due);
 CREATE INDEX IF NOT EXISTS activity ON events(w,c,at);
 UPDATE contacts SET stage='Meeting booked' WHERE stage='Visit booked';

 `);
      for (const row of await all(
        "SELECT c.id,c.w,w.delay FROM contacts c JOIN workspaces w ON w.id=c.w WHERE c.stage IS NULL",
      )) {
        await run("UPDATE contacts SET stage='New' WHERE id=?", row.id);
        await next(row.w, row.id, "New", row.delay);
      }
    });
  const ephemeral = cloud || process.env.DB_PATH === ":memory:";
  function privateFile(name, create) {
    const path = "data/" + name;
    if (ephemeral) return create();
    if (!existsSync(path))
      writeFileSync(path, JSON.stringify(create()), {
        mode: 0o600,
        flag: "wx",
      });
    return JSON.parse(readFileSync(path, "utf8"));
  }
  const secret =
    cloud?.key ||
    Buffer.from(
      privateFile("monga.key", () => randomBytes(32).toString("hex")),
      "hex",
    );
  const pushKeys = privateFile("push.key", () => webpush.generateVAPIDKeys());
  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT || "mailto:admin@example.com",
    pushKeys.publicKey,
    pushKeys.privateKey,
  );
  function seal(w, s) {
    const iv = randomBytes(12),
      cipher = createCipheriv("aes-256-gcm", secret, iv);
    cipher.setAAD(Buffer.from(w));
    return Buffer.concat([
      iv,
      cipher.update(s),
      cipher.final(),
      cipher.getAuthTag(),
    ]).toString("base64");
  }
  function unseal(w, s) {
    const b = Buffer.from(s, "base64"),
      cipher = createDecipheriv("aes-256-gcm", secret, b.subarray(0, 12));
    cipher.setAAD(Buffer.from(w));
    cipher.setAuthTag(b.subarray(-16));
    return Buffer.concat([
      cipher.update(b.subarray(12, -16)),
      cipher.final(),
    ]).toString();
  }
  const brain = async (w) =>
    (await one("SELECT * FROM brain WHERE w=?", w)) || {};
  const config = async (w) => ({
    identity: "Monga, a helpful business assistant",
    knowledge: "",
    style: "Concise, friendly. Match the customer’s language.",
    rules: "",
    learned: "",
    waitDays: 2,
    escalateDays: 7,
    enabled: true,
    allowNotes: false,
    rate: 0,
    ...JSON.parse((await brain(w)).config || "{}"),
    ...(cloud?.role === "caller" ? { allowNotes: false } : {}),
  });
  const record = async (w, kind, detail, tokens = 0) =>
    await run(
      "INSERT INTO decisions VALUES(?,?,?,?,?,?)",
      id(),
      w,
      now(),
      kind,
      detail,
      tokens,
    );
  async function state(w) {
    const read = async (t) =>
      await all("SELECT * FROM " + t + " WHERE w=? ORDER BY rowid DESC", w.id);
    return {
      completed: await all(
        "SELECT * FROM tasks WHERE w=? AND status='Done' ORDER BY completed DESC",
        w.id,
      ),
      brain: await config(w.id),
      hasWorkspaceKey: !!(await brain(w.id)).secret,
      aiReady: !!((await brain(w.id)).secret || process.env.GEMINI_API_KEY),
      model: preferredModel(),
      pushKey: pushKeys.publicKey,
      decisions:
        cloud?.role === "caller"
          ? []
          : await all(
              "SELECT * FROM decisions WHERE w=? ORDER BY at DESC LIMIT 50",
              w.id,
            ),
      tokens: (
        await one(
          "SELECT COALESCE(SUM(tokens),0) n FROM decisions WHERE w=?",
          w.id,
        )
      ).n,
      templates: [...(await read("library")), ...defaults],
      campaigns: await read("campaigns"),
      recipients: await read("recipients"),
    };
  }
  async function scope(req) {
    const w = await requireUser(req);
    check(w.id === req.body.workspace, "Reopen this business.", 409);
    return w;
  }
  function attachment(a) {
    check(
      a &&
        /^(?:image\/(?:jpeg|png|webp)|application\/(?:pdf|msword|vnd.openxmlformats-officedocument.wordprocessingml.document)|text\/plain|audio\/(?:webm|ogg|mpeg|mp4|wav|x-m4a))$/.test(
          a.mime,
        ),
      "Unsupported attachment.",
    );
    const data = Buffer.from(a.data, "base64");
    check(data.length && data.length <= 8 * 1024 ** 2, "File limit is 8 MB.");
    return data;
  }
  app.get("/api/file/:id", async (req, res) => {
    const f = await one(
      "SELECT filename,mime,file FROM events WHERE id=? AND w=? AND (c IS NOT NULL OR ?=1)",
      req.params.id,
      (await requireUser(req)).id,
      +(cloud?.role !== "caller"),
    );
    check(f?.file, "Attachment unavailable.", 404);
    res.set({
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    });
    if (!f.mime.startsWith("audio/")) res.attachment(f.filename);
    res.type(f.mime).send(Buffer.from(f.file));
  });
  async function workspaceKey(w, key) {
    const stored = (await brain(w.id)).secret;
    const apiKey =
      key || (stored ? unseal(w.id, stored) : process.env.GEMINI_API_KEY);
    check(apiKey, "Enter a Gemini API key in Settings.");
    return apiKey;
  }
  app.get("/api/models", async (req, res) => {
    const apiKey = await workspaceKey(await requireUser(req));
    try {
      res.json({ models: await availableModels(apiKey) });
    } catch (e) {
      check(false, e.message, 502);
    }
  });
  app.post("/api/gemini-check", async (req, res) => {
    const apiKey = await workspaceKey(
      await scope(req),
      clean(req.body.apiKey, 300),
    );
    const { id, response } = await generate(apiKey, "auto", {
      contents: [{ role: "user", parts: [{ text: "Reply with OK." }] }],
    });
    check(response?.ok, apiError(response?.status, true), 502);
    check(
      replyText(await response.json()),
      "Gemini returned no text. Try again.",
      502,
    );
    res.json({ ok: true, model: id });
  });
  app.post("/api/monga", async (req, res) => {
    const w = await scope(req),
      p = req.body,
      settings = await config(w.id);
    check(settings.enabled, "Enable Monga in Settings.");
    const c = p.id
      ? await one("SELECT * FROM contacts WHERE id=? AND w=?", p.id, w.id)
      : null;
    check(!p.id || c, "Unknown lead");
    const key = (await brain(w.id)).secret;
    const apiKey = key ? unseal(w.id, key) : process.env.GEMINI_API_KEY;
    if (p.file) attachment(p.file);
    const result = await plan({
      onText: req.onChatText,
      all,
      one,
      w,
      c,
      settings,
      apiKey,
      p,
      check,
      clean,
    });
    await record(
      w.id,
      result.provider + " · " + (p.mode || "Ask"),
      p.mode === "Chat"
        ? "Chat · " + (result.model || "Local preview")
        : p.mode === "Screen"
          ? "Screen review"
          : clean(p.prompt, 240),
      result.tokens,
    );
    res.json(result);
  });
  async function saveFile(w, e, a) {
    if (a)
      await run(
        "UPDATE events SET filename=?,mime=?,file=? WHERE id=? AND w=?",
        clean(a.name),
        a.mime,
        attachment(a),
        e,
        w,
      );
  }
  async function reschedule(w, c, due, title, priority) {
    check(!closed(c.stage), "Reopen this lead to schedule a follow-up.");
    await run(
      "UPDATE tasks SET status='Cancelled' WHERE w=? AND c=? AND auto=1 AND status='Open'",
      w,
      c.id,
    );
    await task(w, c.id, title, due, 1, priority);
    await log(
      w,
      c.id,
      "Follow-up",
      title + " · " + localTime(due).replace("T", " ") + " IST",
    );
  }
  async function communication(w, c, p, eventId) {
    check(
      channels[p.channel]?.includes(p.status) ||
        (p.status === "Opened" && Object.hasOwn(channels, p.channel)),
      "Check the channel and outcome.",
    );
    const body = clean(p.body, 4000);
    const e = await log(
      w.id,
      c.id,
      p.channel,
      p.status + (body ? " · " + body : ""),
      now(),
      eventId,
    );
    await saveFile(w.id, e, p.file);
    if (p.status === "Opened") return;
    await run(
      "UPDATE contacts SET lastAt=?,lastStatus=?,draft='',version=version+1 WHERE id=? AND w=?",
      now(),
      p.status,
      c.id,
      w.id,
    );
    const rules = await config(w.id);
    if (!closed(c.stage)) {
      if (p.due)
        await reschedule(w.id, c, p.due, clean(p.title) || "Follow up", "High");
      else if (p.status === "Sent" && rules.waitDays) {
        await reschedule(
          w.id,
          c,
          new Date(Date.now() + rules.waitDays * day).toISOString(),
          "Follow up if no reply",
          "Medium",
        );
        if (rules.escalateDays > rules.waitDays)
          await task(
            w.id,
            c.id,
            "Review unanswered message",
            new Date(Date.now() + rules.escalateDays * day).toISOString(),
            1,
            "High",
          );
      } else if (["Replied", "Connected"].includes(p.status))
        await next(w.id, c.id, c.stage, w.delay);
    }
  }
  async function action(w, p, contact) {
    const a = p.action,
      isNote = a === "note" || a === "revise",
      b = clean(p.body, isNote ? 20000 : 4000);
    if (isNote)
      check(
        String(p.body ?? "").length <= 20000,
        "Notes can contain up to 20,000 characters.",
      );
    switch (a) {
      case "brain": {
        const prev = await brain(w.id),
          s = await config(w.id);
        for (const k of ["identity", "style", "knowledge", "rules", "learned"])
          s[k] = clean(p[k] ?? s[k], 8000);
        for (const k of ["enabled", "allowNotes"])
          if (typeof p[k] === "boolean") s[k] = p[k];
        for (const k of ["waitDays", "escalateDays", "rate"]) {
          s[k] = Number(p[k] ?? s[k]);
          check(Number.isFinite(s[k]) && s[k] >= 0 && s[k] <= 3650);
        }
        const supplied = clean(p.apiKey, 300);
        if (supplied)
          check(
            !cloud || cloud.key,
            "Configure MANGO_ENCRYPTION_KEY on the server first.",
          );
        await run(
          "INSERT INTO brain VALUES(?,?,?) ON CONFLICT(w) DO UPDATE SET config=excluded.config,secret=excluded.secret",
          w.id,
          JSON.stringify(s),
          supplied
            ? seal(w.id, supplied)
            : p.disconnect
              ? ""
              : prev.secret || "",
        );
        await record(w.id, "Settings", "Monga settings updated");
        break;
      }
      case "feedback": {
        check(b);
        const s = await config(w.id),
          prev = await brain(w.id);
        s.learned = (s.learned + "\n" + b).slice(-8000);
        await run(
          "INSERT INTO brain VALUES(?,?,?) ON CONFLICT(w) DO UPDATE SET config=excluded.config,secret=excluded.secret",
          w.id,
          JSON.stringify(s),
          prev.secret || "",
        );
        await record(w.id, "Preference approved", b);
        break;
      }
      case "interaction":
        await communication(w, await contact(), p);
        break;
      case "apply": {
        check(
          Array.isArray(p.changes) &&
            p.changes.length > 0 &&
            p.changes.length <= 50,
        );
        for (const x of p.changes) {
          const c = await one(
            "SELECT * FROM contacts WHERE id=? AND w=?",
            x.id,
            w.id,
          );
          check(
            c && c.version === x.version,
            "Lead changed. Review the latest details first.",
            409,
          );
          const stage = x.stage || c.stage;
          check(stages.includes(stage));
          if (stage !== c.stage) {
            check(
              stage !== "Lost" || clean(x.note),
              "Add a reason for marking this lead lost.",
            );
            await next(w.id, c.id, stage, w.delay);
            await log(w.id, c.id, "Stage", c.stage + " → " + stage);
          }
          const amount =
            x.amount == null || x.amount === "" ? c.amount : Number(x.amount);
          check(
            Number.isSafeInteger(amount) && amount >= 0 && amount < 1e12,
            "Check deal value.",
          );
          await run(
            "UPDATE contacts SET memory=?,requirement=?,draft=?,stage=?,amount=?,updated=?,version=version+1 WHERE id=? AND w=?",
            clean(x.memory ?? c.memory, 4000),
            clean(x.requirement ?? c.requirement, 500),
            clean(x.draft ?? c.draft, 3000),
            stage,
            amount,
            now(),
            c.id,
            w.id,
          );
          if (clean(x.note)) await log(w.id, c.id, "Note", clean(x.note, 4000));
          if (x.due)
            await reschedule(
              w.id,
              { ...c, stage },
              x.due,
              clean(x.title, 300) || "Follow up",
              x.priority,
            );
          await log(
            w.id,
            c.id,
            "Memory",
            "Reviewed and saved lead context" + (x.due ? " and next step" : ""),
          );
          await record(
            w.id,
            "Approved",
            c.name + " · " + stage + (x.due ? " · " + x.due : ""),
          );
        }
        break;
      }
      case "revise":
      case "note": {
        const old =
          a === "revise"
            ? await one(
                "SELECT id,body,filename,(file IS NOT NULL) AS file,c,folder,tags,pinned FROM events WHERE w=? AND id=? AND kind='Note'",
                w.id,
                p.id,
              )
            : null;
        if (a === "revise")
          check(
            old && old.body === p.previous,
            "Reopen the note to see recent changes.",
            409,
          );
        const cid = (a === "note" ? p.id : (p.contactId ?? old.c)) || null;
        check(
          !cid ||
            (await one("SELECT 1 FROM contacts WHERE w=? AND id=?", w.id, cid)),
        );
        if (cloud?.role === "caller")
          check(
            cid && (!old || old.c),
            "Callers can only edit lead notes.",
            403,
          );
        check(b || p.file || old?.file, "Write a note or add a file.");
        const body = b || clean(p.file?.name || old?.filename);
        const eid = old?.id || (await log(w.id, cid, "Note", body));
        await run(
          "UPDATE events SET body=?,c=?,folder=?,tags=?,pinned=? WHERE w=? AND id=?",
          body,
          cid,
          clean(p.folder ?? old?.folder),
          clean(p.tags ?? old?.tags, 400),
          +(p.pinned ?? old?.pinned ?? false),
          w.id,
          eid,
        );
        if (old?.c !== cid && old?.c)
          await log(w.id, old.c, "Activity", "Note moved");
        await saveFile(w.id, eid, p.file);
        await run(
          "UPDATE contacts SET version=version+1 WHERE w=? AND (id=? OR id=?)",
          w.id,
          cid,
          old?.c || null,
        );
        if (p.due)
          await task(
            w.id,
            cid,
            body.slice(0, 300),
            p.due,
            0,
            p.priority,
            p.repeat,
          );
        break;
      }
      case "task": {
        const cid = p.id ? (await contact()).id : null;
        await task(w.id, cid, b, p.due, 0, p.priority, p.repeat);
        if (cid)
          await log(w.id, cid, "Task", b + " · " + localTime(p.due) + " IST");
        break;
      }
      case "reschedule":
      case "done": {
        const t = await one(
          "SELECT * FROM tasks WHERE id=? AND w=? AND status='Open'",
          p.id,
          w.id,
        );
        check(t, "Task no longer open");
        if (a === "reschedule") {
          check(Number.isFinite(Date.parse(p.due)), "Check due date.");
          await run(
            "UPDATE tasks SET due=? WHERE id=?",
            new Date(p.due).toISOString(),
            t.id,
          );
          if (t.c)
            await log(
              w.id,
              t.c,
              "Rescheduled",
              t.title + " · " + localTime(p.due) + " IST",
            );
          break;
        }
        await run(
          "UPDATE tasks SET status='Done',completed=? WHERE id=?",
          now(),
          t.id,
        );
        if (t.c) await log(w.id, t.c, "Completed", t.title);
        if (t.repeat !== "Never") {
          const d = new Date(Date.parse(t.due) + 19800000);
          do {
            if (t.repeat === "Monthly") {
              const n = d.getUTCDate();
              d.setUTCDate(1);
              d.setUTCMonth(d.getUTCMonth() + 1);
              d.setUTCDate(
                Math.min(
                  n,
                  new Date(
                    Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0),
                  ).getUTCDate(),
                ),
              );
            } else
              d.setUTCDate(d.getUTCDate() + (t.repeat === "Daily" ? 1 : 7));
          } while (+d <= Date.now() + 19800000);
          await task(
            w.id,
            t.c,
            t.title,
            new Date(+d - 19800000).toISOString(),
            0,
            t.priority,
            t.repeat,
          );
        }
        break;
      }
      case "template": {
        check(b && clean(p.name));
        if (p.id)
          check(
            await one("SELECT 1 FROM library WHERE id=? AND w=?", p.id, w.id),
          );
        await run(
          "INSERT INTO library VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,body=excluded.body WHERE library.w=excluded.w",
          p.id || id(),
          w.id,
          clean(p.name),
          b,
        );
        break;
      }
      case "campaign": {
        check(
          b &&
            clean(p.name) &&
            Array.isArray(p.ids) &&
            p.ids.length &&
            p.ids.length <= 10000,
          "Choose eligible recipients and enter a message.",
        );
        const campaign = id();
        check(!p.due || Number.isFinite(Date.parse(p.due)));
        await run(
          "INSERT INTO campaigns VALUES(?,?,?,?,?)",
          campaign,
          w.id,
          clean(p.name),
          p.due ? new Date(p.due).toISOString() : now(),
          b,
        );
        const select = db.prepare("SELECT * FROM contacts WHERE id=? AND w=?"),
          insert = db.prepare(
            "INSERT INTO recipients VALUES(?,?,?,'Queued',?)",
          );
        const rows = [];
        const contacts = cloud?.db
          ? new Map(
              (await all("SELECT * FROM contacts WHERE w=?", w.id)).map((c) => [
                c.id,
                c,
              ]),
            )
          : null;
        for (const cid of new Set(p.ids)) {
          const c = contacts ? contacts.get(cid) : await select.get(cid, w.id);
          check(
            c?.marketing && c.phone && !closed(c.stage),
            "Recipient eligibility changed. Refresh contacts.",
          );
          if (contacts)
            rows.push({
              w: w.id,
              campaign,
              c: cid,
              status: "Queued",
              message: personalize(b, c, w),
            });
          else await insert.run(w.id, campaign, cid, personalize(b, c, w));
        }
        if (contacts) await cloud.db.bulk("recipients", rows);
        await record(w.id, "Campaign created", p.name);
        break;
      }
      case "campaignStatus": {
        const c = await contact();
        const r = await one(
          "SELECT r.*,a.due FROM recipients r JOIN campaigns a ON a.id=r.campaign WHERE r.w=? AND r.c=? AND r.campaign=?",
          w.id,
          c.id,
          p.campaign,
        );
        check(
          r &&
            new Date(r.due) <= new Date() &&
            c.marketing &&
            c.phone &&
            !closed(c.stage),
          "Campaign unavailable or consent withdrawn.",
        );
        check(
          { Queued: ["Sent"], Sent: ["Seen", "Replied"], Seen: ["Replied"] }[
            r.status
          ]?.includes(p.status),
        );
        await run(
          "UPDATE recipients SET status=? WHERE w=? AND c=? AND campaign=?",
          p.status,
          w.id,
          c.id,
          p.campaign,
        );
        await communication(w, c, {
          channel: "WhatsApp",
          status: p.status,
          body: p.status === "Replied" ? b : r.message,
        });
        break;
      }
      default:
        check(false);
    }
    return { ok: true };
  }
  app.post("/api/push", async (req, res) => {
    const w = await scope(req),
      s = req.body.subscription;
    const dest = new URL(s.endpoint);
    check(
      dest.protocol === "https:" &&
        [
          "fcm.googleapis.com",
          "updates.push.services.mozilla.com",
          "web.push.apple.com",
        ].includes(dest.hostname) &&
        !dest.port,
      "Unsupported push provider.",
    );
    if (req.body.check)
      return res.json({
        active: !!(await one(
          "SELECT 1 FROM pushes WHERE w=? AND endpoint=? AND session=?",
          w.id,
          s.endpoint,
          req.session.token,
        )),
      });
    if (req.body.disable)
      await run(
        "DELETE FROM pushes WHERE w=? AND endpoint=?",
        w.id,
        s.endpoint,
      );
    else
      await run(
        cloud?.db
          ? "INSERT INTO pushes VALUES(?,?,?,?) ON CONFLICT(w,endpoint) DO UPDATE SET session=excluded.session,subscription=excluded.subscription"
          : "INSERT OR REPLACE INTO pushes VALUES(?,?,?,?)",
        w.id,
        req.session.token,
        s.endpoint,
        JSON.stringify(s),
      );
    res.json({ ok: true });
  });
  let running = false;
  async function notify() {
    if (running) return;
    running = true;
    try {
      await run(
        "DELETE FROM pushes WHERE NOT EXISTS(SELECT 1 FROM sessions WHERE token=pushes.session AND workspace=pushes.w AND expires>?)",
        Date.now(),
      );
      for (const r of await all("SELECT * FROM pushes")) {
        const list = await all(
          "SELECT id,due FROM tasks t WHERE status='Open' AND w=? AND due<=? AND NOT EXISTS(SELECT 1 FROM alerts WHERE endpoint=? AND task=t.id AND due=t.due)",
          r.w,
          now(),
          r.endpoint,
        );
        if (!list.length) continue;
        try {
          await webpush.sendNotification(
            JSON.parse(r.subscription),
            JSON.stringify({ count: list.length }),
            { TTL: 1800, timeout: 9000 },
          );
          const stmt = db.prepare("INSERT OR IGNORE INTO alerts VALUES(?,?,?)");
          await transaction(async () => {
            for (const t of list) await stmt.run(r.endpoint, t.id, t.due);
          });
        } catch (e) {
          if ([404, 410].includes(e.statusCode))
            await run("DELETE FROM pushes WHERE endpoint=?", r.endpoint);
        }
      }
    } finally {
      running = false;
    }
  }
  if (!cloud)
    setInterval(
      () => notify().catch(() => console.warn("Reminder check failed")),
      30000,
    ).unref();
  return { state, action, communication };
}
