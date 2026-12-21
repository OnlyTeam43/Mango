import { digest } from "./device-auth.js";
import { closed, phone } from "./src/core.js";

// The user can override keyword rules or choose "Note only" in the phone inbox.
export function followupRule(text, choice, status) {
  if (choice === "note" || /\b(do not contact|don't contact|stop messaging|call mat kar|message mat kar|unsubscribe)\b/i.test(text)) return null;
  let mode = choice;
  if (mode === "auto") {
    if (/\b(quote|quotation|price|rate|pricing|budget|daam|kimat|keemat)\b|कीमत|भाव/i.test(text)) mode = "quote";
    else if (/\b(demo|visit|meeting|appointment|trial)\b|डेमो/i.test(text)) mode = "meeting";
    else if (status !== "Connected" || /\b(callback|call back|phone|call)\b/i.test(text)) mode = "callback";
  }
  const [title, prompt] = {
    quote: ["Follow up on pricing", "Would you like a detailed quotation or help comparing options?"],
    meeting: ["Confirm meeting or demo", "What time would work for a meeting or demo?"],
    callback: ["Call customer back", "When would be a good time to call you back?"],
    auto: ["Follow up on conversation", "How would you like to proceed after our conversation?"],
  }[mode];
  return { title, prompt };
}

export async function saveCallNote({ w, device, input, check, one, run, now, task, log }) {
  const { ref, at, direction, body, choice, due } = input;
  const number = phone(input.phone);
  check(typeof ref === "string" && /^[a-f0-9-]{36}$/.test(ref) && number &&
    Number.isSafeInteger(at) && at > 0 && at <= Date.now() + 300000 &&
    ["in","out","missed"].includes(direction) && typeof body === "string" &&
    body.trim() && body.length <= 4000 && ["auto","quote","meeting","callback","note"].includes(choice) &&
    (!due || (Number.isSafeInteger(due) && due > at && due < 8640000000000000)), "Check the call, note and reminder.");
  const callId = digest([w.id,number,new Date(at).toISOString(),direction].join("/"));
  // Device keys never grant general CRM read access. Verify this device uploaded that specific call.
  const call = await one("SELECT c,status,at FROM calls WHERE w=? AND id=? AND device=?",w.id,callId,device.id);
  check(call, "This call is not linked to a lead on this device.", 409);
  const c = await one("SELECT * FROM contacts WHERE w=? AND id=? AND phone=?", w.id,call.c,number);
  check(c, "Lead number changed.", 409);
  const id = digest("call-inbox/"+w.id+"/"+device.id+"/"+ref);
  if (await one("SELECT id FROM events WHERE w=? AND id=?",w.id,id)) return { saved:true, repeated:true };
  const stamp = now();
  const note = body.trim();
  await log(w.id,c.id,"Note",note,stamp,id);
  await run("UPDATE events SET folder=?,tags=? WHERE w=? AND id=?", "Call inbox", "call, "+call.status.toLowerCase(),w.id,id);
  const memory = [c.memory,call.at.slice(0,10)+" · "+note].filter(Boolean).join("\n").slice(-4000);
  const supplied = typeof input.name === "string" ? input.name.trim().slice(0,120) : "";
  const name = supplied && (c.name === "+"+number || c.name === number) ? supplied : c.name;
  // Older queued notes are retained without superseding a later conversation.
  const recent = !c.lastAt || c.lastAt <= call.at;
  const rule = recent && !closed(c.stage) ? followupRule(note,choice,call.status) : null;
  const draft = rule ? "Hi"+(name && name !== "+"+number && name !== number ? " "+name : "")+", this is "+w.name+". "+rule.prompt : c.draft;
  await run("UPDATE contacts SET name=?,memory=?,draft=?,updated=?,version=version+1 WHERE w=? AND id=?",name,memory,draft || "",stamp,w.id,c.id);
  if (rule) {
    const when = new Date(due || Date.now()+Number(w.delay || 24)*3600000).toISOString();
    await run("UPDATE tasks SET status='Cancelled' WHERE w=? AND c=? AND auto=1 AND status='Open' AND title IN ('Return missed call','Retry unanswered call','Record call outcome and next step','Make first contact','Follow up on pricing','Confirm meeting or demo','Call customer back','Follow up on conversation')",w.id,c.id);
    await task(w.id,c.id,rule.title,when,1,"High");
    await log(w.id,c.id,"Follow-up",rule.title+" · "+when);
    return {saved:true, followup:rule.title, due:when};
  }
  return {saved:true};
}
