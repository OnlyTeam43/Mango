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
import { stages, sources, closed, phone, batch, matches } from "./src/core.js";
import { migrateLegacy, restore, snapshot } from "./storage.js";
export function createCRM(cloud = null) {
  if (!cloud && process.env.DB_PATH !== ":memory:")
    mkdirSync("data", { recursive: true });
  const db = new DatabaseSync(
    cloud ? ":memory:" : process.env.DB_PATH || "data/mango.sqlite",
  );
  db.exec(`
PRAGMA journal_mode=WAL;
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
  const app = express(),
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
  function transaction(fn) {
    db.exec("BEGIN IMMEDIATE");
    try {
      const out = fn();
      db.exec("COMMIT");
      return out;
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
  function log(w, c, kind, body, at = now()) {
    const eid = id();
    run(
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
  function task(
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
    run(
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
  function next(w, c, stage, hours) {
    run(
      "UPDATE tasks SET status='Cancelled' WHERE w=? AND c=? AND status='Open' AND (auto=1 OR ?=1)",
      w,
      c,
      +closed(stage),
    );
    if (!closed(stage))
      task(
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
      ["Owner", "Partner", "Business", "Other"].includes(p.audience)
        ? p.audience
        : "Customer",
      p.consent === true || p.consent === 1 ? 1 : 0,
      amount,
    ];
  }
  function add(w, p, stage = "New", at = now(), schedule = true) {
    const c = id(),
      [name, mobile, city, audience, consent, amount] = fields(p);
    check(
      !mobile ||
        !one("SELECT 1 FROM contacts WHERE w=? AND phone=?", w.id, mobile),
      "This number is already in Contacts.",
    );
    run(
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
    log(
      w.id,
      c,
      "Activity",
      stage ? "Lead created · " + stage : "Contact imported",
      at,
    );
    if (consent)
      log(w.id, c, "Consent", "WhatsApp invitation permission recorded", at);
    if (clean(p.note)) log(w.id, c, "Note", clean(p.note, 4000), at);
    if (p.tags)
      run("UPDATE contacts SET tags=? WHERE id=?", clean(p.tags, 400), c);
    if (p.marketing === true) {
      run("UPDATE contacts SET marketing=1 WHERE id=?", c);
      log(w.id, c, "Consent", "WhatsApp campaign permission recorded", at);
    }
    if (schedule && stage) next(w.id, c, stage, w.delay);
    return c;
  }
  function workspace(owner, name) {
    check(clean(name), "Enter a workspace name.");
    const w = { id: id(), delay: 24 };
    run(
      "INSERT INTO workspaces VALUES(?,?,?,?,?)",
      w.id,
      owner,
      clean(name),
      0,
      w.delay,
    );
    return w.id;
  }
  const rates = new Map();
  app.use("/api", express.json({ limit: "18mb" }), (req, res, next) => {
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
    if (cloud) {
      req.session = one("SELECT * FROM sessions");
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
    req.session = one(
      "SELECT * FROM sessions WHERE token=? AND expires>?",
      key(token),
      Date.now(),
    );
    next();
  });
  function requireUser(req) {
    check(req.session, "Please sign in again.", 401);
    const w = one(
      "SELECT * FROM workspaces WHERE owner=? AND id=?",
      req.session.account,
      req.session.workspace,
    );
    check(w, "Workspace unavailable.", 403);
    return w;
  }
  if (!cloud)
    app.post("/api/access", (req, res) => {
      const { action, password = "", name } = req.body,
        email = clean(req.body.email, 200).toLowerCase();
      if (action === "logout") {
        if (req.session)
          run("DELETE FROM sessions WHERE token=?", req.session.token);
        res.clearCookie("mango");
        return res.json({});
      }
      check(
        ["register", "login"].includes(action),
        "Choose sign in or create an account.",
      );
      const bucket = Math.floor(Date.now() / 60000),
        limit = rates.get(bucket) || 0;
      check(limit < 40, "Please retry in a minute.", 429);
      rates.set(bucket, limit + 1);
      rates.delete(bucket - 1);
      const token = randomBytes(32).toString("hex");
      transaction(() => {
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
              !one("SELECT 1 FROM accounts WHERE email=?", email),
              "Email registered. Sign in instead.",
            );
            const salt = id();
            run(
              "INSERT INTO accounts VALUES(?,?,?,?)",
              owner,
              email,
              scryptSync(password, salt, 64).toString("hex"),
              salt,
            );
            wid = workspace(owner, name);
          } else {
            const user = one("SELECT * FROM accounts WHERE email=?", email);
            check(
              user &&
                timingSafeEqual(
                  Buffer.from(user.pass, "hex"),
                  scryptSync(password, user.salt, 64),
                ),
              "Incorrect email or password.",
            );
            owner = user.id;
            wid = one("SELECT id FROM workspaces WHERE owner=?", owner).id;
          }
        }
        run(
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
  const flow = setup({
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
  if (cloud) {
    try {
      transaction(() => {
        const { state, user } = cloud;
        const active = state.mangoV2
          ? restore(db, state.mangoV2, user.id)
          : migrateLegacy(state, user, {
              workspace,
              run,
              add,
              task,
              log,
              now,
              clean,
            });
        run(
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

    app.use((req, res, next) => {
      res.once("close", () => db.close());
      next();
    });
  } else {
    // Only purge records owned by the obsolete sample workspaces.
    transaction(() => {
      for (const { id: w } of all("select id from workspaces where demo=1")) {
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
          run("DELETE FROM " + table + " WHERE w=?", w);
        run("DELETE FROM sessions WHERE workspace=?", w);
        run("DELETE FROM workspaces WHERE id=?", w);
      }
    });
    app.get("/api/config", (req, res) => res.json({ provider: "local" }));
  }
  app.get("/api/state", (req, res) => {
    if (!req.session) return res.json(null);
    const w = requireUser(req),
      from = (t) => all("SELECT * FROM " + t + " WHERE w=?", w.id);
    res.json({
      w,
      enquiryRef: cloud?.enquiryRef?.(w.id),
      email:
        cloud?.user.email ||
        one("select email from accounts where id=?", w.owner)?.email,
      ...flow.state(w),
      spaces: all("SELECT id,name FROM workspaces WHERE owner=?", w.owner),
      contacts: all(
        "SELECT * FROM contacts WHERE w=? ORDER BY created DESC,rowid DESC",
        w.id,
      ),
      groups: from("groups"),
      invites: from("invites"),
      tasks: all(
        "SELECT * FROM tasks WHERE w=? AND status='Open' ORDER BY due",
        w.id,
      ),
      events: all(
        "SELECT id,c,body,at,folder,tags,pinned,filename,mime FROM events WHERE w=? AND kind='Note' ORDER BY pinned DESC,at DESC",
        w.id,
      ),
    });
  });
  app.get("/api/history/:c", (req, res) =>
    res.json(
      all(
        "SELECT id,c,kind,body,at,filename,mime FROM events WHERE w=? AND c=? ORDER BY at DESC,rowid DESC",
        requireUser(req).id,
        req.params.c,
      ),
    ),
  );
  app.post("/api/enquiry/:id", (req, res) => {
    const p = req.body,
      w = one("SELECT * FROM workspaces WHERE id=?", req.params.id);
    check(
      w && phone(p.phone) && clean(p.name) && clean(p.note) && clean(p.ref),
      "Enter your name, mobile and enquiry.",
    );
    transaction(() => {
      if (one("SELECT 1 FROM receipts WHERE w=? AND ref=?", w.id, clean(p.ref)))
        return;
      const existing = one(
        "SELECT * FROM contacts WHERE w=? AND phone=?",
        w.id,
        phone(p.phone),
      );
      let c;
      if (existing) {
        c = existing.id;
        log(w.id, c, "Note", "Website enquiry · " + clean(p.note, 2000));
        if (p.consent === true && !existing.consent)
          log(
            w.id,
            c,
            "Activity",
            "WhatsApp invitation requested on the form. Confirm permission with this existing contact before enabling it.",
          );
        run(
          "UPDATE contacts SET lastStatus='Replied',lastAt=?,draft='' WHERE id=?",
          now(),
          c,
        );
        const stage = existing.stage || "New";
        run(
          "UPDATE contacts SET stage=?,updated=?,version=version+1 WHERE w=? AND id=?",
          stage,
          now(),
          w.id,
          c,
        );
        if (closed(stage)) task(w.id, c, "Review returning customer", now(), 1);
        else next(w.id, c, stage, w.delay);
      } else
        c = add(w, {
          name: p.name,
          phone: p.phone,
          city: p.city,
          note: p.note,
          source: "Website",
          consent: p.consent === true,
        });
      run("INSERT INTO receipts VALUES(?,?,?)", w.id, clean(p.ref), c);
    });
    res.json({ ok: true });
  });
  app.post("/api/action", (req, res) => {
    const w = requireUser(req),
      p = req.body,
      a = p.action;
    check(
      w.id === p.workspace,
      "This tab changed businesses. Refresh before saving.",
      409,
    );
    const contact = () => {
      const c = one("SELECT * FROM contacts WHERE id=? AND w=?", p.id, w.id);
      check(c, "Contact not found");
      return c;
    };
    res.json(
      transaction(() => {
        switch (a) {
          case "switch":
          case "workspace": {
            const target =
              a === "workspace" ? workspace(w.owner, p.name) : p.id;
            check(
              one(
                "SELECT id FROM workspaces WHERE id=? AND owner=?",
                target,
                w.owner,
              ),
            );
            run(
              "UPDATE sessions SET workspace=? WHERE token=?",
              target,
              req.session.token,
            );
            break;
          }
          case "settings":
            check(clean(p.name) && [1, 12, 24, 48, 72].includes(+p.delay));
            run(
              "UPDATE workspaces SET name=?,delay=? WHERE id=?",
              clean(p.name),
              +p.delay,
              w.id,
            );
            break;
          case "lead":
            return { id: add(w, p) };
          case "edit": {
            const c = contact();
            check(
              c.version === p.version,
              "Contact changed. Reopen it before saving.",
              409,
            );
            const [name, mobile, city, audience, consent, amount] = fields(p);
            check(
              !mobile ||
                !one(
                  "SELECT id FROM contacts WHERE phone=? AND w=? AND id<>?",
                  mobile,
                  w.id,
                  c.id,
                ),
              "Duplicate number.",
            );
            check(stages.includes(p.stage) || (!c.stage && !p.stage));
            const stage = p.stage || null;
            check(
              stage !== "Lost" || c.stage === "Lost" || clean(p.reason),
              "Record the loss reason first.",
            );
            if (stage !== c.stage) {
              log(
                w.id,
                c.id,
                "Stage",
                (c.stage || "Contact") +
                  " → " +
                  stage +
                  (stage === "Lost" ? " · " + clean(p.reason) : ""),
              );
              next(w.id, c.id, stage, w.delay);
            }
            if (p.tags !== undefined)
              run(
                "UPDATE contacts SET tags=? WHERE id=?",
                clean(p.tags, 400),
                c.id,
              );
            if (p.marketing !== undefined || mobile !== c.phone) {
              const allow =
                mobile === c.phone &&
                (p.marketing === true || p.marketing === 1);
              if (+allow !== c.marketing) {
                run("UPDATE contacts SET marketing=? WHERE id=?", +allow, c.id);
                log(
                  w.id,
                  c.id,
                  "Consent",
                  allow ? "Campaigns allowed" : "Campaigns disabled",
                );
              }
            }
            if (consent !== c.consent)
              log(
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
              run(
                "DELETE FROM invites WHERE w=? AND c=? AND status='Queued'",
                w.id,
                c.id,
              );
            run(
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
              all("SELECT phone FROM contacts WHERE w=?", w.id).map(
                (r) => r.phone,
              ),
            );
            const at = now();
            for (const r of out.added)
              add(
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
              const old = one(
                "SELECT * FROM groups WHERE id=? AND w=?",
                p.id,
                w.id,
              );
              check(old);
              if (
                old.city !== clean(p.city) ||
                old.audience !== clean(p.audience)
              )
                run(
                  "DELETE FROM invites WHERE w=? AND g=? AND status='Queued'",
                  w.id,
                  p.id,
                );
            }
            check(
              !one(
                "SELECT 1 FROM groups WHERE w=? AND url=? AND id<>?",
                w.id,
                p.url.split("?")[0],
                gid,
              ),
              "Invite already registered.",
            );
            run(
              "INSERT OR REPLACE INTO groups VALUES(?,?,?,?,?,?,?)",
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
            const g = one("SELECT * FROM groups WHERE id=? AND w=?", p.g, w.id);
            check(g);
            if (a === "queue") {
              const list = all(
                "SELECT * FROM contacts WHERE w=? ORDER BY created DESC",
                w.id,
              ).filter((c) => matches(c, g));
              const taken = all(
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
              for (const c of selected) insert.run(w.id, g.id, c.id);
              return { added: selected.length };
            }
            const c = contact(),
              old = one(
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
              run("UPDATE groups SET count=count+1 WHERE id=?", g.id);
            }
            run(
              "UPDATE invites SET status=? WHERE w=? AND g=? AND c=?",
              p.status,
              w.id,
              g.id,
              c.id,
            );
            log(w.id, c.id, "WhatsApp", g.name + " · " + p.status);
            break;
          }
          default:
            return flow.action(w, p, contact);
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
    const status = Number.isInteger(e.code) ? e.code : e.status || 500;
    res.status(status).json({
      error: status === 500 ? "Could not save. Try again." : e.message,
    });
  });
  return app;
}
