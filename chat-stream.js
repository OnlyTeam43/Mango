// Gemini SSE and Mango NDJSON both use UTF-8 lines. A network chunk
// can end inside a character or contain several events.
export async function* lines(body) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let pending = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      pending += decoder.decode(value, { stream: true });
      const rows = pending.split(/\r?\n/);
      pending = rows.pop();
      for (const row of rows) if (row) yield row;
    }
    pending += decoder.decode();
    if (pending) yield pending;
  } finally {
    reader.releaseLock();
  }
}
