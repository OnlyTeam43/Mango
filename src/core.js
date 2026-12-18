export const stages = [
  "New",
  "Contacted",
  "Qualified",
  "Visit booked",
  "Negotiation",
  "Won",
  "Lost",
];
export const sources = [
  "WhatsApp",
  "Instagram",
  "Website",
  "Referral",
  "Phone",
  "Import",
];
export const day = 86400000;
export const closed = (s) => s === "Won" || s === "Lost";
export const today = (n = 0) =>
  new Date(Date.now() + 19800000 + n * day).toISOString().slice(0, 10);
export function phone(v) {
  const s = String(v || "")
    .trim()
    .replace(/[\s()+.-]/g, "")
    .replace(/^0(?=\d{10}$)/, "");
  return /^(91)?[6-9]\d{9}$/.test(s) ? "91" + s.slice(-10) : "";
}
export function batch(rows, existing) {
  let seen = new Set(existing),
    added = [],
    duplicates = 0,
    invalid = 0;
  for (const row of rows) {
    const mobile = phone(row.phone);
    if (!mobile) {
      invalid++;
      continue;
    }
    if (seen.has(mobile)) {
      duplicates++;
      continue;
    }
    seen.add(mobile);
    added.push({
      phone: mobile,
      name: String(row.name || "").trim() || mobile,
      city: String(row.city || "").trim(),
      consent: /^(yes|true|1|opted in)$/i.test(String(row.consent).trim()),
    });
  }
  return { added, duplicates, invalid };
}
export function matches(c, g) {
  return (
    c.consent &&
    c.phone &&
    (!g.city || g.city.toLowerCase() === c.city.toLowerCase()) &&
    (!g.audience || g.audience === c.audience) &&
    c.stage !== "Lost"
  );
}
export function vcards(list) {
  return list
    .filter((x) => x.phone && x.consent)
    .map((x) => {
      const name = x.name
        .replace(/[\r\n]/g, " ")
        .replace(/[\\;,]/g, (c) => "\\" + c);
      return [
        "BEGIN:VCARD",
        "VERSION:3.0",
        "FN:" + name,
        "N:;" + name + ";;;",
        "TEL;TYPE=CELL:+" + x.phone,
        "END:VCARD",
        "",
      ].join("\r\n");
    })
    .join("");
}
