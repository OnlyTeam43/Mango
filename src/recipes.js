export const channels = {
  Call: ["Connected", "No answer", "Busy", "Not placed"],
  WhatsApp: ["Sent", "Seen", "Replied", "Not sent"],
  SMS: ["Sent", "Seen", "Replied", "Not sent"],
};
export const defaults = [
  [
    "Introduction",
    "Namaste {{Name}} ji, I’m reaching out from {{Business}} about your enquiry. What are you looking for?",
  ],
  [
    "Follow-up",
    "Hi {{Name}}, just following up on our conversation. Is this a good time to discuss the next step?",
  ],
  [
    "Meeting confirmation",
    "Hi {{Name}}, can you confirm our meeting and your preferred time?",
  ],
  [
    "Proposal",
    "Hello {{Name}}, would you like me to send a proposal for {{Requirement}}?",
  ],
  [
    "Re-engagement",
    "Hi {{Name}}, are you still looking for help with {{Requirement}}?",
  ],
].map(([name, body], i) => ({ id: "default" + i, name, body }));
export function personalize(body, c, w) {
  const values = {
    name: c.name,
    city: c.city || "your area",
    business: w.name,
    requirement: c.requirement || "your enquiry",
    amount: c.amount ? String(c.amount) : "the agreed amount",
  };
  return body.replace(/\{\{(\w+)\}\}/g, (s, k) => values[k.toLowerCase()] ?? s);
}
export function draftFor(c, w) {
  if (c.draft) return c.draft;
  if (["Missed", "Not connected"].includes(c.lastStatus))
    return personalize(
      "Hello, this is {{Business}} following up on your call. What can we help you with, and when would be a good time to call back?",
      c, w,
    );
  if (c.lastStatus === "No answer" || c.lastStatus === "Busy")
    return (
      "Hi " +
      c.name +
      ", I tried calling from " +
      w.name +
      ". What time would work better for you?"
    );
  if (c.stage === "Meeting booked") return personalize(defaults[2].body, c, w);
  if (["Vendor", "Supplier", "Distributor"].includes(c.audience) && c.stage === "New" && !c.lastStatus)
    return personalize(
      "Hello {{Name}}, I’m reaching out from {{Business}}. Could you share your current pricing and availability" +
        (c.requirement ? " for {{Requirement}}" : "") + "?",
      c, w,
    );
  if (c.requirement)
    return (
      "Hi " +
      c.name +
      ", following up about " +
      c.requirement +
      ". What would you like to do next?"
    );
  return personalize(
    defaults[c.lastStatus || c.stage !== "New" ? 1 : 0].body,
    c,
    w,
  );
}
export const localTime = (t) =>
  new Date(+new Date(t) + 19800000).toISOString().slice(0, 16);
export const iso = (s) => (s ? s + ":00+05:30" : "");
