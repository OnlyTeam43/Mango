import { installFollowups } from "./followups.js";
import { installCalls } from "./calls.js";
import { rateKey } from "./limits.js";
import { setup } from "./workflow.js";
import express from "express";
import { DatabaseSync } from "node:sqlite";
import {
  randomUUID as id,
  randomBytes,
  scryptSync,
  timingSafeEqual,
  createHash,
} from "node:crypto";
import { mkdirSync } from "node:fs";
import {
  contactTypes,
  stages,
  sources,
  closed,
  phone,
  batch,
  matches,
} from "./src/core.js";
import { migrateLegacy, restore, snapshot } from "./storage.js";
export async function createCRM(cloud = null) {
  if (!cloud && process.env.DB_PATH !== ":memory:")
    mkdirSync("data", { recursive: true });
  const pg = cloud?.db;
  const db =
    pg ||
    new DatabaseSync(
      cloud ? ":memory:" : process.env.DB_PATH || "data/mango.sqlite",
    );
  if (!pg)
    db.exec(`
PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS devices(id TEXT PRIMARY KEY,w TEXT,name TEXT,token TEXT,expires TEXT);
CREATE TABLE IF NOT EXISTS calls(id TEXT PRIMARY KEY,w TEXT,c TEXT,at TEXT,direction TEXT,status TEXT,seconds INTEGER,device TEXT);
CREATE INDEX IF NOT EXISTS phone_history ON calls(w,c,at DESC);
CREATE INDEX IF NOT EXISTS call_feed ON calls(w,at DESC);
CREATE TABLE IF NOT EXISTS rate_limits(bucket TEXT PRIMARY KEY,hits INTEGER,expires INTEGER);
CREATE TABLE IF NOT EXISTS accounts(id TEXT PRIMARY KEY,email TEXT UNIQUE,pass TEXT,salt TEXT);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,account TEXT,workspace TEXT,expires INTEGER);
CREATE TABLE IF NOT EXISTS workspaces(id TEXT PRIMARY KEY,owner TEXT,name TEXT,demo INTEGER,delay INTEGER DEFAULT 24);
CREATE TABLE IF NOT EXISTS contacts(id TEXT PRIMARY KEY,w TEXT,name TEXT,phone TEXT,city TEXT,audience TEXT,consent INTEGER,stage TEXT,source TEXT,amount INTEGER,created TEXT,updated TEXT,version INTEGER DEFAULT 1, UNIQUE(w,phone));
CREATE TABLE IF NOT EXISTS events(id TEXT PRIMARY KEY,w TEXT,c TEXT,kind TEXT,body TEXT,at TEXT);
CREATE TABLE IF NOT EXISTS tasks(id TEXT PRIMARY KEY,w TEXT,c TEXT,title TEXT,due TEXT,status TEXT,auto INTEGER);
CREATE TABLE IF NOT EXISTS groups(id TEXT PRIMARY KEY,w TEXT,name TEXT,city TEXT,audience TEXT,url TEXT,count INTEGER);
CREATE TABLE IF NOT EXISTS invites(w TEXT,g TEXT,c TEXT,status TEXT, PRIMARY KEY(w,g,c));
CREATE TABLE IF NOT EXISTS receipts(w TEXT,ref TEXT,contact TEXT, PRIMARY KEY(w,ref));
CREATE INDEX IF NOT EXISTS event_contact ON events(w,c);
CREATE INDEX IF NOT EXISTS task_contact ON tasks(w,c);
`);
  const app = express()
      .enable("case sensitive routing")
      .enable("strict routing"),
    sql = (s) => db.prepare(s),
    one = (s, ...p) => sql(s).get(...p),
    run = (s, ...p) => sql(s).run(...p),
    all = (s, ...p) => sql(s).all(...p);
  const now = () => new Date().toISOString(),
    key = (s) => createHash("sha256").update(s).digest("hex");
  function check(ok, msg = "Check required fields.", code = 400) {
    if (!ok) throw Object.assign(Error(msg), { code });
  }
  function clean(v, n = 120) {
    return String(v ?? "")
      .trim()
      .slice(0, n);
  }
  async function transaction(fn) {
    if (pg) return pg.transaction(fn);
    db.exec("BEGIN IMMEDIATE");
    try {
      const out = await fn();
      db.exec("COMMIT");
      return out;
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
  async function log(w, c, kind, body, at = now(), eid = id()) {
    await run(
      "INSERT INTO events(id,w,c,kind,body,at) VALUES(?,?,?,?,?,?)",
      eid,
      w,
      c,
      kind,
      body,
      at,
    );
    return eid;
  }
  async function task(
    w,
    c,
    title,
    due,
    automatic = 0,
    priority = "Medium",
    repeat = "Never",
  ) {
    check(
      title && Number.isFinite(Date.parse(due)),
      "Enter the task and time.",
    );
    const tid = id();
    await run(
      "INSERT INTO tasks(id,w,c,title,due,status,auto,priority,repeat) VALUES(?,?,?,?,?,'Open',?,?,?)",
      tid,
      w,
      c,
      title,
      new Date(due).toISOString(),
      automatic,
      ["Low", "Medium", "High"].includes(priority) ? priority : "Medium",
      ["Daily", "Weekly", "Monthly"].includes(repeat) ? repeat : "Never",
    );
    return tid;
  }
  async function next(w, c, stage, hours) {
    await run(
      "UPDATE tasks SET status='Cancelled' WHERE w=? AND c=? AND status='Open' AND (auto=1 OR ?=1)",
      w,
      c,
      +closed(stage),
    );
    if (!closed(stage))
      await task(
        w,
        c,
        [
          "Make first contact",
          "Confirm requirements",
          "Schedule a meeting",
          "Check meeting outcome",
          "Follow up on offer",
        ][stages.indexOf(stage)],
        new Date(Date.now() + hours * 3600000).toISOString(),
        1,
      );
  }
  function fields(p) {
    const name = clean(p.name),
      mobile = phone(p.phone),
      amount = Number(p.amount || 0);
    check(name, "Add a name.");
    check(
      !p.phone || mobile,
      "Use 10 digits for India or include the international country code.",
    );
    check(
      Number.isSafeInteger(amount) && amount >= 0 && amount < 1e12,
      "Enter a valid amount.",
    );
    return [
      name,
      mobile || null,
      clean(p.city),
      contactTypes.includes(p.audience) ? p.audience : "Customer",
      p.consent === true || p.consent === 1 ? 1 : 0,
      amount,
    ];
  }
  async function add(w, p, stage = "New", at = now(), schedule = true) {
    const c = id(),
      [name, mobile, city, audience, consent, amount] = fields(p);
    check(
      !mobile ||
        !(await one(
          "SELECT 1 FROM contacts WHERE w=? AND phone=?",
          w.id,
          mobile,
        )),
      "This number is already in Contacts.",
    );
    await run(
      "INSERT INTO contacts(id,w,name,phone,city,audience,consent,stage,source,amount,created,updated,version) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,1)",
      c,
      w.id,
      name,
      mobile,
      city,
      audience,
      consent,
      stage,
      sources.includes(p.source) ? p.source : "Phone",
      amount,
      at,
      at,
    );
    await log(
      w.id,
      c,
      "Activity",
      stage ? "Lead created · " + stage : "Contact imported",
      at,
    );
    if (consent)
      await log(
        w.id,
        c,
        "Consent",
        "WhatsApp invitation permission recorded",
        at,
      );
    if (clean(p.note)) await log(w.id, c, "Note", clean(p.note, 4000), at);
    if (p.tags)
      await run("UPDATE contacts SET tags=? WHERE id=?", clean(p.tags, 400), c);
    if (p.marketing === true) {
      await run("UPDATE contacts SET marketing=1 WHERE id=?", c);
      await log(
        w.id,
        c,
        "Consent",
        "WhatsApp campaign permission recorded",
        at,
      );
    }
    if (schedule && stage) await next(w.id, c, stage, w.delay);
    return c;
  }
  async function workspace(owner, name) {
    check(clean(name), "Enter a workspace name.");
    const w = { id: id(), delay: 24 };
    await run(
      "INSERT INTO workspaces VALUES(?,?,?,?,?)",
      w.id,
      owner,
      clean(name),
      0,
      w.delay,
    );
    return w.id;
  }

  app.use("/api", express.json({ limit: "18mb" }), async (req, res, next) => {
    res.set("Cache-Control", "no-store");
    if (req.method === "POST")
      check(
        req.is("application/json") &&
          req.headers["sec-fetch-site"] !== "cross-site",
        "Use the Mango app.",
        403,
      );
    // Keep the cloud save wrapper around the final result, while forwarding
    // chat text immediately. Errors before the first delta stay ordinary JSON.
    if (
      req.path === "/monga" &&
      req.body?.mode === "Chat" &&
      req.body.stream === true
    ) {
      const json = res.json.bind(res);
      res.json = (body) =>
        res.headersSent
          ? res.end(
              JSON.stringify(
                body.error ? { error: body.error } : { result: body },
              ) + "\n",
            )
          : json(body);
      req.onChatText = (delta) => {
        if (res.destroyed) return;
        if (!res.headersSent) res.type("application/x-ndjson");
        res.write(JSON.stringify({ delta }) + "\n");
      };
    }
    if (pg) {
      req.session = {
        workspace: cloud.active,
        account: cloud.owner,
        token: cloud.user.id,
      };
      if (
        cloud.role === "caller" &&
        ["/gemini-check", "/team", "/devices"].includes(req.path)
      )
        return res
          .status(403)
          .json({ error: "Workspace owner access required." });
      return next();
    }
    if (cloud) {
      req.session = await one("SELECT * FROM sessions");
      const json = res.json.bind(res);
      if (
        (req.method === "POST" && req.path !== "/gemini-check") ||
        cloud.initial
      ) {
        res.json = (body) => {
          if (res.statusCode >= 400) return json(body);
          cloud
            .save(snapshot(db))
            .then(() => json(body))
            .catch((err) => {
              res.status(err.status || 503);
              json({ error: err.message });
            });
          return res;
        };
      }
      return next();
    }
    const token =
      req.headers.cookie?.match(/(?:^|; *)mango=([a-f0-9]+)/)?.[1] || "";
    req.session = await one(
      "SELECT * FROM sessions WHERE token=? AND expires>?",
      key(token),
      Date.now(),
    );
    next();
  });
  async function requireUser(req) {
    check(req.session, "Please sign in again.", 401);
    const w = await one(
      "SELECT * FROM workspaces WHERE owner=? AND id=?",
      req.session.account,
      req.session.workspace,
    );
    check(w, "Workspace unavailable.", 403);
    return w;
  }
  if (!cloud)
    app.post("/api/access", async (req, res) => {
      const { action, password = "", name } = req.body,
        email = clean(req.body.email, 200).toLowerCase();
      if (action === "logout") {
        if (req.session)
          await run("DELETE FROM sessions WHERE token=?", req.session.token);
        res.clearCookie("mango");
        return res.json({});
      }
      check(
        ["register", "login"].includes(action),
        "Choose sign in or create an account.",
      );
      await run("DELETE FROM rate_limits WHERE expires<=?", Date.now());
      const limit = await one(
        "INSERT INTO rate_limits VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET hits=rate_limits.hits+1 RETURNING hits",
        rateKey(req, "login"),
        Date.now() + 120000,
      );
      check(limit.hits <= 40, "Please retry in a minute.", 429);
      const token = randomBytes(32).toString("hex");
      await transaction(async () => {
        let owner = id(),
          wid;
        {
          check(
            email.includes("@") &&
              password.length >= 10 &&
              password.length <= 256,
            "Use your email and a password of 10–256 characters.",
          );
          if (action === "register") {
            check(
              !(await one("SELECT 1 FROM accounts WHERE email=?", email)),
              "Email registered. Sign in instead.",
            );
            const salt = id();
            await run(
              "INSERT INTO accounts VALUES(?,?,?,?)",
              owner,
              email,
              scryptSync(password, salt, 64).toString("hex"),
              salt,
            );
            wid = await workspace(owner, name);
          } else {
            const user = await one(
              "SELECT * FROM accounts WHERE email=?",
              email,
            );
            check(
              user &&
                timingSafeEqual(
                  Buffer.from(user.pass, "hex"),
                  scryptSync(password, user.salt, 64),
                ),
              "Incorrect email or password.",
            );
            owner = user.id;
            wid = (await one("SELECT id FROM workspaces WHERE owner=?", owner))
              .id;
          }
        }
        await run(
          "INSERT INTO sessions VALUES(?,?,?,?)",
          key(token),
          owner,
          wid,
          Date.now() + 14 * 86400000,
        );
      });
      res
        .cookie("mango", token, {
          httpOnly: true,
          sameSite: "lax",
          maxAge: 14 * 86400000,
          secure: req.headers["x-forwarded-proto"] === "https",
        })
        .json({});
    });
  const flow = await setup({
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
  });
  if (cloud && !pg) {
    try {
      await transaction(async () => {
        const { state, user } = cloud;
        const active = state.mangoV2
          ? restore(db, state.mangoV2, user.id)
          : await migrateLegacy(state, user, {
              workspace,
              run,
              add,
              task,
              log,
              now,
              clean,
            });
        await run(
          "INSERT INTO sessions VALUES(?,?,?,?)",
          id(),
          user.id,
          active,
          Date.now() + 3600000,
        );
      });
    } catch (e) {
      db.close();
      throw e;
    }

    app.locals.exportSnapshot = () => {
      try {
        return snapshot(db);
      } finally {
        db.close();
      }
    };
    app.use((req, res, next) => {
      res.once("close", () => db.close());
      next();
    });
  } else if (!pg) {
    // Only purge records owned by the obsolete sample workspaces.
    await transaction(async () => {
      for (const { id: w } of await all(
        "select id from workspaces where demo=1",
      )) {
        for (const table of [
          "contacts",
          "events",
          "tasks",
          "groups",
          "invites",
          "receipts",
          "brain",
          "library",
          "campaigns",
          "recipients",
          "decisions",
          "pushes",
        ])
          await run("DELETE FROM " + table + " WHERE w=?", w);
        await run("DELETE FROM sessions WHERE workspace=?", w);
        await run("DELETE FROM workspaces WHERE id=?", w);
      }
    });
    app.get("/api/config", (req, res) => res.json({ provider: "local" }));
  }
  installFollowups({app, cloud, requireUser, one, check, transaction, communication: flow.communication});
  installCalls({
    app,
    cloud,
    one,
    all,
    run,
    requireUser,
    transaction,
    check,
    clean,
    add,
    log,
    task,
    now,
  });
  if (pg) {
    app.post("/api/team", async (req, res) => {
      const w = await requireUser(req);
      const { action, value, workspace } = req.body;
      check(
        cloud.role === "owner" && workspace === w.id,
        "Workspace owner access required.",
        403,
      );
      check(["list", "add", "remove"].includes(action));
      if (action !== "list")
        await transaction(() => pg.team(action, clean(value, 300)));
      res.json({ members: await pg.team("list") });
    });
  }
  app.get("/api/state", async (req, res) => {
    if (!req.session) return res.json(null);
    const w = await requireUser(req),
      from = async (t) => await all("SELECT * FROM " + t + " WHERE w=?", w.id);
    res.json({
      w,
      enquiryRef: cloud?.enquiryRef?.(w.id),
      email:
        cloud?.user.email ??
        (await one("select email from accounts where id=?", w.owner))?.email,
      ...(await flow.state(w)),
      role: cloud?.role || "owner",
      relational: !!pg,
      spaces: pg
        ? await pg.spaces()
        : await all("SELECT id,name FROM workspaces WHERE owner=?", w.owner),
      contacts: await all(
        "SELECT * FROM contacts WHERE w=? ORDER BY created DESC,rowid DESC",
        w.id,
      ),
      groups: await from("groups"),
      invites: await from("invites"),
      tasks: await all(
        "SELECT * FROM tasks WHERE w=? AND status='Open' ORDER BY due",
        w.id,
      ),
      events: await all(
        "SELECT id,c,body,at,folder,tags,pinned,filename,mime FROM events WHERE w=? AND kind='Note' AND (c IS NOT NULL OR ?=1) ORDER BY pinned DESC,at DESC",
        w.id,
        +(cloud?.role !== "caller"),
      ),
    });
  });
  app.get("/api/history/:c", async (req, res) =>
    res.json(
      await all(
        "SELECT id,c,kind,body,at,filename,mime FROM events WHERE w=? AND c=? ORDER BY at DESC,rowid DESC",
        (await requireUser(req)).id,
        req.params.c,
      ),
    ),
  );
  app.post("/api/enquiry/:id", async (req, res) => {
    const p = req.body,
      w = await one("SELECT * FROM workspaces WHERE id=?", req.params.id);
    if (!pg) {
      await run("DELETE FROM rate_limits WHERE expires<=?", Date.now());
      const result = await one(
        "INSERT INTO rate_limits VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET hits=rate_limits.hits+1 RETURNING hits",
        rateKey(req, req.params.id),
        Date.now() + 120000,
      );
      check(result.hits <= 20, "Please retry in a minute.", 429);
    }
    check(
      w && phone(p.phone) && clean(p.name) && clean(p.note) && clean(p.ref),
      "Enter your name, mobile and enquiry.",
    );
    await transaction(async () => {
      if (
        await one(
          "SELECT 1 FROM receipts WHERE w=? AND ref=?",
          w.id,
          clean(p.ref),
        )
      )
        return;
      const existing = await one(
        "SELECT * FROM contacts WHERE w=? AND phone=?",
        w.id,
        phone(p.phone),
      );
      let c;
      if (existing) {
        c = existing.id;
        await log(w.id, c, "Note", "Website enquiry · " + clean(p.note, 2000));
        if (p.consent === true && !existing.consent)
          await log(
            w.id,
            c,
            "Activity",
            "WhatsApp invitation requested on the form. Confirm permission with this existing contact before enabling it.",
          );
        await run(
          "UPDATE contacts SET lastStatus='Replied',lastAt=?,draft='' WHERE id=?",
          now(),
          c,
        );
        const stage = existing.stage || "New";
        await run(
          "UPDATE contacts SET stage=?,updated=?,version=version+1 WHERE w=? AND id=?",
          stage,
          now(),
          w.id,
          c,
        );
        if (closed(stage))
          await task(w.id, c, "Review returning customer", now(), 1);
        else await next(w.id, c, stage, w.delay);
      } else
        c = await add(w, {
          name: p.name,
          phone: p.phone,
          city: p.city,
          note: p.note,
          source: "Website",
          consent: p.consent === true,
        });
      await run("INSERT INTO receipts VALUES(?,?,?)", w.id, clean(p.ref), c);
    });
    res.json({ ok: true });
  });
  app.post("/api/action", async (req, res) => {
    const w = await requireUser(req),
      p = req.body,
      a = p.action;
    if (cloud?.role === "caller")
      check(
        [
          "switch",
          "lead",
          "edit",
          "interaction",
          "task",
          "done",
          "reschedule",
          "note",
          "revise",
        ].includes(a),
        "Owner access required.",
        403,
      );
    check(
      w.id === p.workspace,
      "This tab changed businesses. Refresh before saving.",
      409,
    );
    const contact = async () => {
      const c = await one(
        "SELECT * FROM contacts WHERE id=? AND w=?",
        p.id,
        w.id,
      );
      check(c, "Contact not found");
      return c;
    };
    res.json(
      await transaction(async () => {
        switch (a) {
          case "switch":
          case "workspace": {
            const target =
              a === "workspace" ? await workspace(w.owner, p.name) : p.id;
            if (pg) {
              await pg.switchTo(target, a === "workspace");
              break;
            }
            check(
              await one(
                "SELECT id FROM workspaces WHERE id=? AND owner=?",
                target,
                w.owner,
              ),
            );
            await run(
              "UPDATE sessions SET workspace=? WHERE token=?",
              target,
              req.session.token,
            );
            break;
          }
          case "settings":
            check(clean(p.name) && [1, 12, 24, 48, 72].includes(+p.delay));
            await run(
              "UPDATE workspaces SET name=?,delay=? WHERE id=?",
              clean(p.name),
              +p.delay,
              w.id,
            );
            break;
          case "lead":
            return { id: await add(w, p) };
          case "edit": {
            const c = await contact();
            check(
              c.version === p.version,
              "Contact changed. Reopen it before saving.",
              409,
            );
            const [name, mobile, city, audience, consent, amount] = fields(p);
            check(
              !mobile ||
                !(await one(
                  "SELECT id FROM contacts WHERE phone=? AND w=? AND id<>?",
                  mobile,
                  w.id,
                  c.id,
                )),
              "Duplicate number.",
            );
            check(stages.includes(p.stage) || (!c.stage && !p.stage));
            const stage = p.stage || null;
            check(
              stage !== "Lost" || c.stage === "Lost" || clean(p.reason),
              "Record the loss reason first.",
            );
            if (stage !== c.stage) {
              await log(
                w.id,
                c.id,
                "Stage",
                (c.stage || "Contact") +
                  " → " +
                  stage +
                  (stage === "Lost" ? " · " + clean(p.reason) : ""),
              );
              await next(w.id, c.id, stage, w.delay);
            }
            if (p.tags !== undefined)
              await run(
                "UPDATE contacts SET tags=? WHERE id=?",
                clean(p.tags, 400),
                c.id,
              );
            if (p.marketing !== undefined || mobile !== c.phone) {
              const allow =
                mobile === c.phone &&
                (p.marketing === true || p.marketing === 1);
              if (+allow !== c.marketing) {
                await run(
                  "UPDATE contacts SET marketing=? WHERE id=?",
                  +allow,
                  c.id,
                );
                await log(
                  w.id,
                  c.id,
                  "Consent",
                  allow ? "Campaigns allowed" : "Campaigns disabled",
                );
              }
            }
            if (consent !== c.consent)
              await log(
                w.id,
                c.id,
                "Consent",
                consent
                  ? "WhatsApp invitations allowed"
                  : "WhatsApp consent withdrawn",
              );
            if (
              !consent ||
              mobile !== c.phone ||
              city !== c.city ||
              audience !== c.audience ||
              stage === "Lost"
            )
              await run(
                "DELETE FROM invites WHERE w=? AND c=? AND status='Queued'",
                w.id,
                c.id,
              );
            await run(
              "UPDATE contacts SET name=?,phone=?,city=?,audience=?,consent=?,amount=?,stage=?,updated=?,version=version+1 WHERE id=? AND w=?",
              name,
              mobile,
              city,
              audience,
              consent,
              amount,
              stage,
              now(),
              c.id,
              w.id,
            );
            break;
          }
          case "import": {
            check(
              Array.isArray(p.rows) && p.rows.length <= 10000,
              "Import up to 10,000 rows at once.",
            );
            const out = batch(
              p.rows,
              (await all("SELECT phone FROM contacts WHERE w=?", w.id)).map(
                (r) => r.phone,
              ),
            );
            const at = now();
            if (pg) {
              const events = [],
                tasks = [],
                contacts = [];
              for (const r of out.added) {
                const [name, mobile, city, audience, consent] = fields({
                  ...r,
                  phone: "+" + r.phone,
                  audience: p.audience,
                });
                const c = id();
                contacts.push({
                  id: c,
                  w: w.id,
                  name,
                  phone: mobile,
                  city,
                  audience,
                  consent,
                  marketing: +r.marketing,
                  amount: 0,
                  stage: "New",
                  source: "Import",
                  created: at,
                  updated: at,
                });
                const event = (kind, body) =>
                  events.push({ id: id(), w: w.id, c, kind, body, at });
                event("Activity", "Lead created · New");
                if (consent)
                  event("Consent", "WhatsApp invitation permission recorded");
                if (r.marketing)
                  event("Consent", "WhatsApp campaign permission recorded");
                if (clean(r.note)) event("Note", clean(r.note, 4000));
                tasks.push({
                  id: id(),
                  w: w.id,
                  c,
                  title: "Make first contact",
                  due: new Date(
                    Date.parse(at) + w.delay * 3600000,
                  ).toISOString(),
                  status: "Open",
                  auto: 1,
                });
              }
              await pg.bulk("contacts", contacts);
              await pg.bulk("events", events);
              await pg.bulk("tasks", tasks);
            } else
              for (const r of out.added)
                await add(
                  w,
                  {
                    ...r,
                    phone: "+" + r.phone,
                    audience: p.audience,
                    source: "Import",
                  },
                  "New",
                  at,
                );
            return {
              added: out.added.length,
              invalid: out.invalid,
              duplicates: out.duplicates,
            };
          }
          case "group": {
            check(
              clean(p.name) &&
                /^https:\/\/chat\.whatsapp\.com\/[a-zA-Z0-9_-]{16,40}(\?[^\s]*)?$/.test(
                  p.url,
                ),
              "Paste a WhatsApp group invite link.",
            );
            check(
              Number.isInteger(+p.count) && +p.count >= 0 && +p.count <= 1024,
              "Check member count.",
            );
            const gid = p.id || id();
            if (p.id) {
              const old = await one(
                "SELECT * FROM groups WHERE id=? AND w=?",
                p.id,
                w.id,
              );
              check(old);
              if (
                old.city !== clean(p.city) ||
                old.audience !== clean(p.audience)
              )
                await run(
                  "DELETE FROM invites WHERE w=? AND g=? AND status='Queued'",
                  w.id,
                  p.id,
                );
            }
            check(
              !(await one(
                "SELECT 1 FROM groups WHERE w=? AND url=? AND id<>?",
                w.id,
                p.url.split("?")[0],
                gid,
              )),
              "Invite already registered.",
            );
            await run(
              "INSERT INTO groups VALUES(?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,city=excluded.city,audience=excluded.audience,url=excluded.url,count=excluded.count WHERE groups.w=excluded.w",
              gid,
              w.id,
              clean(p.name),
              clean(p.city),
              clean(p.audience),
              p.url.split("?")[0],
              +p.count,
            );
            return { id: gid };
          }
          case "queue":
          case "invite": {
            const g = await one(
              "SELECT * FROM groups WHERE id=? AND w=?",
              p.g,
              w.id,
            );
            check(g);
            if (a === "queue") {
              const list = (
                await all(
                  "SELECT * FROM contacts WHERE w=? ORDER BY created DESC",
                  w.id,
                )
              ).filter((c) => matches(c, g));
              const taken = await all(
                  "SELECT c,status FROM invites WHERE w=? AND g=?",
                  w.id,
                  g.id,
                ),
                known = new Set(taken.map((x) => x.c));
              const room =
                1024 -
                g.count -
                taken.filter(
                  (t) => t.status !== "Joined" && t.status !== "Skipped",
                ).length;
              const selected = list
                .filter((c) => !known.has(c.id))
                .slice(0, Math.max(0, room));
              const insert = sql("INSERT INTO invites VALUES(?,?,?,'Queued')");
              if (pg)
                await pg.bulk(
                  "invites",
                  selected.map((c) => ({
                    w: w.id,
                    g: g.id,
                    c: c.id,
                    status: "Queued",
                  })),
                );
              else for (const c of selected) await insert.run(w.id, g.id, c.id);
              return { added: selected.length };
            }
            const c = await contact(),
              old = await one(
                "SELECT status FROM invites WHERE w=? AND g=? AND c=?",
                w.id,
                g.id,
                c.id,
              );
            check(
              old &&
                ["Queued", "Invited"].includes(old.status) &&
                ["Invited", "Joined", "Skipped"].includes(p.status),
            );
            if (p.status === "Invited")
              check(
                matches(c, g) && g.count < 1024,
                "Check consent and available seats.",
              );
            if (p.status === "Joined") {
              check(g.count < 1024, "Group full");
              await run("UPDATE groups SET count=count+1 WHERE id=?", g.id);
            }
            await run(
              "UPDATE invites SET status=? WHERE w=? AND g=? AND c=?",
              p.status,
              w.id,
              g.id,
              c.id,
            );
            await log(w.id, c.id, "WhatsApp", g.name + " · " + p.status);
            break;
          }
          default:
            return await flow.action(w, p, contact);
        }
        return { ok: true };
      }),
    );
  });
  if (!cloud)
    app.use(
      express.static("dist", {
        setHeaders: (res) => res.set("Referrer-Policy", "no-referrer"),
      }),
    );
  app.use((e, req, res, next) => {
    const status =
      Number.isInteger(e.code) && e.code >= 400 && e.code <= 599
        ? e.code
        : e.status || 500;
    if (status === 500)
      console.error(
        "CRM request failed",
        e.code,
        e.stack?.split("\n").slice(1, 4),
      );
    res.status(status).json({
      error: status === 500 ? "Could not save. Try again." : e.message,
    });
  });
  return app;
}
