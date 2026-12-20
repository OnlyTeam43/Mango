import pg from "pg";
import { createHmac } from "node:crypto";
import { tables } from "./storage.js";

let pool;
export function database() {
  if (!process.env.MANGO_DATABASE_URL) return null;
  if (!pool) {
    pool = new pg.Pool({
      connectionString: process.env.MANGO_DATABASE_URL,
      max: 4,
      idleTimeoutMillis: 10000,
      connectionTimeoutMillis: 8000,
      allowExitOnIdle: true,
    });
    pool.on("error", (e) => console.error("Postgres pool", e.code));
  }
  return pool;
}
export const failure = (status, message) =>
  Object.assign(Error(message), { status });
export async function atomic(pool, work) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await work(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
const relations = [...tables, "pushes", "rate_limits"];
const tablePattern = new RegExp(
  "\\b(FROM|JOIN|UPDATE|INTO) (" + relations.join("|") + ")\\b",
  "gi",
);
// SQL strings come only from the server. Parameter values are always bound separately.
function compile(sql) {
  let index = 0;
  return sql
    .replace(tablePattern, "$1 mango.$2")
    .replace(/\bw\b/g, "workspace_id")
    .replace(/\b(lastAt|lastStatus)\b/g, '"$1"')
    .replace(/\?/g, () => "$" + ++index);
}
function row(data) {
  if ("workspace_id" in data) {
    data.w = data.workspace_id;
    delete data.workspace_id;
  }
  delete data.rowid;
  for (const key of ["amount", "n"])
    if (typeof data[key] === "string") data[key] = Number(data[key]);
  return data;
}
export function adapter(pool, active, user) {
  let target = pool;
  const query = (s, values) => target.query(compile(s), values);
  return {
    prepare(s) {
      return {
        all: async (...args) => (await query(s, args)).rows.map(row),
        get: async (...args) => (await query(s, args)).rows.map(row)[0],
        run: async (...args) => ({ changes: (await query(s, args)).rowCount }),
      };
    },
    async transaction(fn) {
      return atomic(pool, async (client) => {
        target = client;
        try {
          const r = await client.query(
            "select 1 from mango.workspaces where id=$1 for update",
            [active],
          );
          if (!r.rowCount) throw failure(403, "Workspace unavailable.");
          const member = await client.query(
            "select 1 from mango.members where workspace_id=$1 and account=$2",
            [active, user.id],
          );
          if (!member.rowCount) throw failure(403, "Membership expired.");
          return await fn();
        } finally {
          target = pool;
        }
      });
    },
    async switchTo(w, create) {
      if (create)
        await target.query("insert into mango.members values($1,$2,'owner')", [
          w,
          user.id,
        ]);
      const change = await target.query(
        "update mango.profiles set active=$1 where account=$2 and exists(select 1 from mango.members where account=$2 and workspace_id=$1)",
        [w, user.id],
      );
      if (!change.rowCount) throw failure(403, "Business unavailable.");
    },
    async spaces() {
      return (
        await target.query(
          "select id,name from mango.workspaces join mango.members on id=workspace_id where account=$1 order by name",
          [user.id],
        )
      ).rows;
    },
    async team(action, value) {
      if (action === "list")
        return (
          await target.query(
            "select account,email,role from mango.members join mango.profiles using(account) where workspace_id=$1",
            [active],
          )
        ).rows;
      if (action === "remove")
        return target.query(
          "delete from mango.members where workspace_id=$1 and account=$2 and role='caller'",
          [active, value],
        );
      const added = await target.query(
        "insert into mango.members select $1,account,'caller' from mango.profiles where lower(email)=lower($2) and account<>$3 on conflict do nothing",
        [active, value, user.id],
      );
      if (added.rowCount !== 1)
        throw failure(
          400,
          "Ask the caller to sign in first or check existing members.",
        );
    },
    async bulk(table, rows) {
      if (!rows.length) return;
      if (!tables.includes(table)) throw new Error("Unknown table");
      const keys = Object.keys(rows[0]);
      if (!keys.every((k) => /^[A-Za-z_]+$/.test(k)))
        throw Error("Invalid column");
      for (let i = 0; i < rows.length; i += 500) {
        const values = [];
        const tuples = rows
          .slice(i, i + 500)
          .map(
            (r) =>
              "(" + keys.map((k) => "$" + values.push(r[k])).join(",") + ")",
          );
        await target.query(
          "insert into mango." +
            table +
            " (" +
            keys
              .map((k) => '"' + (k === "w" ? "workspace_id" : k) + '"')
              .join(",") +
            ") values " +
            tuples.join(","),
          values,
        );
      }
    },
  };
}

// One-time import, under a per-account lock. Never update the original snapshot.
export async function importAccount(pool, user, getSnapshot) {
  return atomic(pool, async (client) => {
    await client.query("select pg_advisory_xact_lock(hashtext($1))", [user.id]);
    if (
      (
        await client.query("select 1 from mango.profiles where account=$1", [
          user.id,
        ])
      ).rowCount
    )
      return;
    const state = await getSnapshot();
    if (state.version !== 1)
      throw failure(409, "Unsupported legacy workspace.");
    const owned = new Set(state.workspaces.map((w) => w.id));
    if (!owned.has(state.active))
      throw failure(409, "Invalid active workspace.");
    const db = adapter(client, state.active, user);
    for (const table of tables) {
      const fields = (
        await client.query(
          "select column_name from information_schema.columns where table_schema='mango' and table_name=$1 and is_identity='NO' order by ordinal_position",
          [table],
        )
      ).rows.map((r) => r.column_name);
      if (!fields.length)
        throw failure(503, "Apply the relational schema first.");
      const rows = (state[table] || []).map((r) => {
        if (table !== "workspaces" && !owned.has(r.w))
          throw failure(409, "Inconsistent workspace in snapshot.");
        const record = Object.fromEntries(
          fields.map((k) => [k, k === "workspace_id" ? r.w : r[k]]),
        );
        if (table === "workspaces") {
          record.owner = user.id;
          record.demo = 0;
        }
        if (table === "events" && r.file)
          record.file = Buffer.from(r.file, "base64");
        return record;
      });
      await db.bulk(table, rows);
    }
    for (const w of owned)
      await client.query("insert into mango.members values($1,$2,'owner')", [
        w,
        user.id,
      ]);
    await client.query("insert into mango.profiles values($1,$2,$3)", [
      user.id,
      state.active,
      user.email || "",
    ]);
  });
}
export async function relationalContext(pool, user, selected, master) {
  const r = await pool.query(
    `select m.workspace_id,m.role,w.owner from mango.members m
  join mango.workspaces w on w.id=m.workspace_id join mango.profiles p on p.account=m.account
  where m.account=$1 and m.workspace_id=coalesce($2,p.active)`,
    [user.id, selected || null],
  );
  if (!r.rowCount) {
    if (!selected) {
      const restored = await pool.query(
        "update mango.profiles set active=(select workspace_id from mango.members where account=$1 and role='owner' limit 1) where account=$1 returning active",
        [user.id],
      );
      if (restored.rows[0]?.active)
        return relationalContext(pool, user, restored.rows[0].active, master);
    }
    throw failure(403, "Workspace unavailable.");
  }
  const { workspace_id: active, owner, role } = r.rows[0];
  return {
    user,
    owner,
    role,
    active,
    db: adapter(pool, active, user),
    key: master
      ? createHmac("sha256", master)
          .update("mango-key:" + owner)
          .digest()
      : null,
  };
}
