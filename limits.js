import { createHash } from "node:crypto";

export function rateKey(req, workspace) {
  const ip =
    (process.env.VERCEL === "1" && req.get("x-real-ip")) || req.ip || "unknown";
  return createHash("sha256")
    .update(workspace + "/" + ip + "/" + Math.floor(Date.now() / 60000))
    .digest("hex");
}
export async function allowEnquiry(pool, key) {
  const r = await pool.query(
    `WITH cleanup AS (DELETE FROM mango.rate_limits WHERE expires <= $2)
 INSERT INTO mango.rate_limits(bucket,hits,expires) VALUES ($1,1,$2::bigint+120000)
 ON CONFLICT(bucket) DO UPDATE SET hits=rate_limits.hits+1 RETURNING hits`,
    [key, Date.now()],
  );
  return r.rows[0].hits <= 20;
}
