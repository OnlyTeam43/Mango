const closed = (s) => s === "Won" || s === "Lost";
const words = (s) =>
  String(s || "")
    .toLowerCase()
    .match(/[\p{L}\p{M}\d]+/gu)
    ?.filter((t) => t.length > 1) || [];

// Sparse TF-IDF vectors. Rebuild from the permitted workspace subset so deletion
// and changed note permissions take effect immediately, without a remote index.
export function retrieve(query, documents, limit = 5) {
  const df = new Map();
  const tokens = documents.map((d) => words(d));
  for (const row of tokens)
    for (const term of new Set(row)) df.set(term, (df.get(term) || 0) + 1);
  function vector(terms) {
    const v = new Map();
    for (const t of terms) v.set(t, (v.get(t) || 0) + 1);
    let norm = 0;
    for (const [term, n] of v) {
      const value =
        (1 + Math.log(n)) *
        (1 + Math.log((1 + tokens.length) / (1 + (df.get(term) || 0))));
      v.set(term, value);
      norm += value * value;
    }
    return { v, norm: Math.sqrt(norm) || 1 };
  }
  const q = vector(words(query));
  return tokens
    .map((terms, i) => {
      const doc = vector(terms);
      let dot = 0;
      for (const [t, v] of q.v) dot += v * (doc.v.get(t) || 0);
      return { i, score: dot / (doc.norm * q.norm) };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((x) => documents[x.i]);
}

// Rank work, not people. Conversion history is a small tie breaker, not a
// probability claim. Only explicit Won/Lost outcomes train the source prior.
export function prioritize(contacts, tasks, now = Date.now()) {
  const history = new Map(),
    due = new Map();
  for (const c of contacts)
    if (closed(c.stage)) {
      const stats = history.get(c.source) || { won: 0, n: 0 };
      stats.n++;
      if (c.stage === "Won") stats.won++;
      history.set(c.source, stats);
    }
  for (const t of tasks)
    if (
      t.c &&
      (!t.status || t.status === "Open") &&
      (!due.has(t.c) || due.get(t.c).due > t.due)
    )
      due.set(t.c, t);
  return contacts
    .filter((c) => !closed(c.stage))
    .map((c) => {
      const task = due.get(c.id);
      const recent = c.lastStatus;
      const stats = history.get(c.source);
      const signal =
        stats?.n >= 10 ? Math.round((10 * (stats.won + 2)) / (stats.n + 4)) : 5;
      const waiting = task && Date.parse(task.due) > now;
      const missed = ["Missed", "Not connected"].includes(recent);
      const title = task?.title || (missed ? "Call back" : "Review next step");
      let score = waiting ? 0 : task ? 55 : 10;
      if (!waiting && missed) score += 20;
      if (!waiting && task?.priority === "High") score += 10;
      if (!waiting) score += signal;
      return {
        id: c.id,
        name: c.name,
        score,
        title,
        due: task?.due,
        waiting: !!waiting,
        reason: waiting
          ? "Scheduled later"
          : missed
            ? recent
            : task
              ? "Due now"
              : "No scheduled task",
        history: stats?.n >= 10 ? stats : null,
      };
    })
    .sort(
      (a, b) =>
        b.score - a.score ||
        String(a.due || "").localeCompare(String(b.due || "")),
    );
}
export function callRule(status, stage) {
  if (closed(stage)) return null;
  if (status === "Missed")
    return { title: "Return missed call", priority: "High", minutes: 0 };
  if (status === "Not connected")
    return { title: "Retry unanswered call", priority: "High", minutes: 60 };
  return {
    title: "Record call outcome and next step",
    priority: "Medium",
    minutes: 15,
  };
}
