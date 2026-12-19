const seeds = new Set([
  "crm-empire-builder-1",
  "crm-empire-audience-2",
  "crm-cashflow-vibe-1",
  "crm-cashflow-video-2",
  "crm-cashflow-yt-3",
  "doc-mango-playbook",
  "doc-real-estate-research",
  "doc-youtube-scripts",
]);
async function list(client, table, owner) {
  const rows = [];
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await client
      .from(table)
      .select("*")
      .eq("owner_id", owner)
      .order("id")
      .range(offset, offset + 499);
    if (error) {
      if (["42P01", "PGRST205"].includes(error.code)) return [];
      throw Object.assign(
        Error("Unable to read previous Mango records. Please retry."),
        { status: 503 },
      );
    }
    rows.push(...data.filter((x) => !seeds.has(x.client_id)));
    if (data.length < 500) return rows;
  }
}
// Read only the signed-in owner's previous Mango Space records. Never mutate
// legacy tables or infer a messaging opt-in from an imported number.
export async function previousRecords(client, id, state) {
  const [leads, docs, records] = await Promise.all(
    ["mango_crm_leads", "mango_notes_docs", "crm_records"].map((t) =>
      list(client, t, id),
    ),
  );
  const contacts = [...(state.contacts || [])],
    deals = [...(state.deals || [])],
    notes = [...(state.notes || [])],
    tasks = [...(state.tasks || [])];
  const seen = new Set(contacts.map((c) => c.id));
  for (const x of [...leads, ...records]) {
    const key = x.client_id || x.id;
    if (seen.has(key)) continue;
    seen.add(key);
    contacts.push({
      id: key,
      name: x.name,
      phone: x.phone,
      email: x.email,
      role: x.role,
      company: x.company,
      location: x.location,
      tags: x.tags,
      source: x.source,
      instagramHandle: x.social_handle,
      about: [x.notes, x.estimated_value, x.pain_points]
        .filter(Boolean)
        .join(" · "),
      createdAt: x.created_at,
      timeline: (x.interactions || []).map((i) => ({
        summary: i.summary || i.body || i.text,
        type: i.type || "note",
        createdAt: i.createdAt,
      })),
    });
    deals.push({
      contactId: key,
      id: x.id,
      stageId: x.stage === "proposal" ? "proposal_sent" : x.stage,
      value: x.deal_value_numeric || 0,
    });
    if (
      x.follow_up_date &&
      Number.isFinite(Date.parse(x.follow_up_date)) &&
      x.stage !== "won"
    )
      tasks.push({
        contactId: key,
        title: "Follow up",
        dueAt: x.follow_up_date,
      });
  }
  for (const doc of docs)
    notes.push({
      body: [doc.title, doc.content].filter(Boolean).join("\n"),
      createdAt: doc.created_at,
    });
  return { ...state, contacts, deals, notes, tasks };
}
