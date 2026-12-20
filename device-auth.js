import {
  createHmac,
  createHash,
  timingSafeEqual,
  randomBytes,
} from "node:crypto";
export function digest(value) {
  return createHash("sha256").update(value).digest("hex");
}
const sign = (value, key) =>
  createHmac("sha256", key)
    .update("mango-call-sync:" + value)
    .digest("hex");
export function issueToken(owner, workspace, key) {
  const body = owner + "." + workspace + "." + randomBytes(24).toString("hex");
  return body + "." + sign(body, key);
}
export function readToken(value, key) {
  if (
    !key ||
    !/^[-a-f0-9]{36}\.[-a-f0-9]{36}\.[a-f0-9]{48}\.[a-f0-9]{64}$/.test(value)
  )
    return null;
  const [owner, workspace, secret, signature] = value.split(".");
  if (
    !timingSafeEqual(
      Buffer.from(signature),
      Buffer.from(sign([owner, workspace, secret].join("."), key)),
    )
  )
    return null;
  return { owner, workspace };
}
