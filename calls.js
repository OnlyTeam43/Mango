import { saveCallNote } from "./inbox.js";
import { randomUUID, randomBytes } from "node:crypto";
import { phone } from "./src/core.js";
import { issueToken, digest, readToken } from "./device-auth.js";
import { callRule } from "./intelligence.js";

export function installCalls({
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
}) {
  const secret = cloud
    ? cloud.deviceKey
    : process.env.MANGO_ENCRYPTION_KEY || randomBytes(32);
  app.post("/api/devices", async (req, res) => {
    const w = await requireUser(req);
    check(
      w.id === req.body.workspace && cloud?.role !== "caller",
      "Owner access required.",
      403,
    );
    check(
      !cloud || cloud.deviceEnabled,
      "Configure the server key and database before linking a device.",
      503,
    );
    const { action, id } = req.body;
    const token = await transaction(async () => {
      if (action === "revoke") {
        await run("DELETE FROM devices WHERE w=? AND id=?", w.id, id);
        return;
      }
      check(action === "pair");
      const value = issueToken(w.owner, w.id, secret);
      await run(
        "INSERT INTO devices VALUES(?,?,?,?,?)",
        randomUUID(),
        w.id,
        clean(req.body.name) || "Business phone",
        digest(value),
        new Date(Date.now() + 90 * 86400000).toISOString(),
      );
      return value;
    });
    res.json({ token });
  });
  app.get("/api/calls", async (req, res) => {
    const w = await requireUser(req);
    const after = String(req.query.after || "");
    const before = String(req.query.before || "");
    const calls = await all(
      "SELECT id,c,at,direction,status,seconds FROM calls WHERE w=? AND at>=? AND at<? ORDER BY at DESC,id DESC LIMIT 500",
      w.id,
      after,
      before || "9999",
    );
    const devices =
      cloud?.role === "caller"
        ? []
        : await all("SELECT id,name,expires FROM devices WHERE w=?", w.id);
    res.json({ calls, devices });
  });
  app.post("/api/calls/sync", async (req, res) => {
    const token = (req.get("authorization") || "").replace(/^Bearer /, "");
    const claims = readToken(token, secret);
    check(claims, "Pair this phone again.", 401);
    const input = req.body.calls;
    check(Array.isArray(input) && input.length <= 100, "Send up to 100 calls.");
    const sorted = input
      .map((e) => {
        const number = phone(e?.phone);
        const { at, seconds, direction } = e || {};
        check(
          Number.isSafeInteger(at) &&
            at > Date.now() - 31 * 86400000 &&
            at <= Date.now() + 300000 &&
            Number.isSafeInteger(seconds) &&
            seconds >= 0 &&
            seconds <= 86400 &&
            ["in", "out", "missed"].includes(direction),
          "Invalid call.",
        );
        return {
          number,
          at: new Date(at).toISOString(),
          direction,
          seconds,
          status:
            direction === "missed"
              ? "Missed"
              : seconds > 0
                ? "Connected"
                : "Not connected",
        };
      })
      .sort((a, b) => a.at.localeCompare(b.at));
    const result = await transaction(async () => {
      const w = await one(
        "SELECT * FROM workspaces WHERE id=? AND owner=?",
        claims.workspace,
        claims.owner,
      );
      const device = await one(
        "SELECT id FROM devices WHERE w=? AND token=? AND expires>?",
        claims.workspace,
        digest(token),
        now(),
      );
      check(w && device, "Pair this phone again.", 401);
      if (req.body.inbox) {
        check(!input.length, "Sync calls before saving a note.");
        return saveCallNote({w, device, input:req.body.inbox, check, one, run, now, task, log});
      }
      let added = 0,
        leads = 0;
      for (const e of sorted) {
        if (!e.number) continue;
        const id = digest([w.id, e.number, e.at, e.direction].join("/"));
        if (await one("SELECT 1 FROM calls WHERE w=? AND id=?", w.id, id))
          continue;
        let c = await one(
          "SELECT id,stage,lastAt FROM contacts WHERE w=? AND phone=?",
          w.id,
          e.number,
        );
        if (!c) {
          // Outbound calls to unknown numbers must not create sales leads.
          if (e.direction === "out") continue;
          c = {
            id: await add(
              w,
              { name: "+" + e.number, phone: "+" + e.number, source: "Phone" },
              "New",
              e.at,
              false,
            ),
            stage: "New",
          };
          leads++;
        }
        await run(
          "INSERT INTO calls(id,w,c,at,direction,status,seconds,device) VALUES(?,?,?,?,?,?,?,?)",
          id,
          w.id,
          c.id,
          e.at,
          e.direction,
          e.status,
          e.seconds,
          device.id,
        );
        added++;
        await log(
          w.id,
          c.id,
          "Call",
          e.status +
            " · " +
            (e.direction === "out" ? "Outgoing" : "Incoming") +
            " · " +
            e.seconds +
            "s",
          e.at,
        );
        if (c.lastAt && c.lastAt >= e.at) continue;
        await run(
          "UPDATE contacts SET lastAt=?,lastStatus=?,updated=?,version=version+1,draft='' WHERE w=? AND id=?",
          e.at,
          e.status,
          now(),
          w.id,
          c.id,
        );
        const rule = callRule(e.status, c.stage);
        if (rule) {
          await run(
            "UPDATE tasks SET status='Cancelled' WHERE w=? AND c=? AND auto=1 AND status='Open' AND title IN ('Return missed call','Retry unanswered call','Record call outcome and next step','Make first contact','Follow up on pricing','Confirm meeting or demo','Call customer back','Follow up on conversation')",
            w.id,
            c.id,
          );
          await task(
            w.id,
            c.id,
            rule.title,
            new Date(Date.parse(e.at) + 60000 * rule.minutes).toISOString(),
            1,
            rule.priority,
          );
        }
      }
      return { added, leads };
    });
    res.json(result);
  });
}
