import { phone } from "./src/core.js";

export const tables = [
  "workspaces",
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
  "devices",
  "calls",
];
export function snapshot(db) {
  const state = {
    version: 1,
    active: db.prepare("SELECT workspace FROM sessions").get().workspace,
  };
  for (const table of tables) {
    const rows = db.prepare("SELECT * FROM " + table + " ORDER BY rowid").all();
    if (table === "events")
      for (const event of rows)
        if (event.file) event.file = Buffer.from(event.file).toString("base64");
    state[table] = rows;
  }
  state.limits = db
    .prepare("select * from rate_limits where expires>?")
    .all(Date.now());
  return state;
}
export function restore(db, state, owner) {
  if (state.version !== 1) throw Error("Unsupported snapshot");
  for (const table of tables) {
    const fields = db
      .prepare("pragma table_info(" + table + ")")
      .all()
      .map((f) => f.name);
    const insert = db.prepare(
      "insert into " +
        table +
        " values (" +
        fields.map(() => "?").join(",") +
        ")",
    );
    for (const row of state[table] || []) {
      if (table === "workspaces") {
        row.owner = owner;
        row.demo = 0;
      }
      if (table === "events" && row.file)
        row.file = Buffer.from(row.file, "base64");
      insert.run(...fields.map((k) => row[k] ?? null));
    }
  }
  for (const limit of state.limits || [])
    db.prepare("insert into rate_limits values(?,?,?)").run(
      limit.bucket,
      limit.hits,
      limit.expires,
    );
  return state.active;
}

export async function migrateLegacy(
  state,
  user,
  { workspace, run, add, task, log, now, clean },
) {
  const wid = await workspace(
    user.id,
    clean(state.brandProfile?.companyName) || "My business",
  );
  const keys = new Map(),
    phones = new Map();
  const deals = new Map((state.deals || []).map((d) => [d.contactId, d]));
  const time = (t) =>
    Number.isFinite(Date.parse(t)) ? new Date(t).toISOString() : now();
  const stages = {
    contacted: "Contacted",
    qualified: "Qualified",
    proposal_sent: "Negotiation",
    negotiation: "Negotiation",
    won: "Won",
    lost: "Lost",
  };
  for (const item of state.contacts || []) {
    const deal = deals.get(item.id);
    const mobile = phone(item.phone) || phone(item.whatsappHandle);
    const stage = stages[deal?.stageId] || "New";
    const amount = Number(deal?.value || item.approxDealPrice || 0);
    const source = item.source?.startsWith("instagram")
      ? "Instagram"
      : item.source === "whatsapp"
        ? "WhatsApp"
        : item.source?.startsWith("website")
          ? "Website"
          : "Import";
    const cid =
      phones.get(mobile) ||
      (await add(
        { id: wid, delay: 24 },
        {
          name: clean(item.name) || mobile || item.email || "Contact",
          phone: mobile ? "+" + mobile : "",
          city: item.location,
          amount: amount > 0 && amount < 1e12 ? Math.round(amount) : 0,
          tags: item.tags?.join(", "),
          source,
        },
        stage,
        time(item.createdAt),
        false,
      ));
    if (mobile) phones.set(mobile, cid);
    keys.set(item.id, cid);
    if (item.memory?.summary)
      await run(
        "UPDATE contacts SET memory=?,updated=? WHERE id=?",
        clean(item.memory?.summary, 4000),
        time(item.updatedAt),
        cid,
      );
    const detail = [
      item.about,
      item.email,
      item.company,
      item.role,
      item.instagramHandle,
      !mobile && item.phone,
      deal?.title,
      deal?.lostReason,
    ]
      .filter(Boolean)
      .join(" · ");
    if (detail) await log(wid, cid, "Note", detail, time(item.createdAt));
    for (const msg of item.messages || [])
      if (msg.text)
        await log(
          wid,
          cid,
          msg.channel === "whatsapp" ? "WhatsApp" : "Message",
          clean(msg.sender) + " · " + clean(msg.text, 4000),
          time(msg.createdAt),
        );
    for (const event of item.timeline || [])
      if (event.summary)
        await log(
          wid,
          cid,
          event.type === "note" ? "Note" : "Activity",
          clean(event.summary, 4000),
          time(event.createdAt),
        );
  }
  for (const d of state.deals || [])
    if (keys.has(d.contactId)) keys.set(d.id, keys.get(d.contactId));
  for (const n of state.notes || [])
    if (n.body)
      await log(
        wid,
        keys.get(n.entityId) || null,
        "Note",
        clean(n.body, 4000),
        time(n.createdAt),
      );
  for (const t of state.tasks || [])
    if (t.title) {
      const tid = await task(
        wid,
        keys.get(t.contactId) || null,
        clean(t.title, 300),
        time(t.dueAt),
      );
      if (t.done)
        await run(
          "UPDATE tasks SET status='Done',completed=? WHERE id=?",
          time(t.dueAt),
          tid,
        );
    }
  return wid;
}
