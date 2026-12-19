import { request } from "node:https";
import { pipeline } from "node:stream";

function unavailable(res) {
  if (res.headersSent) return res.destroy();
  res.writeHead(502, {
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
  });
  res.end(
    JSON.stringify({
      error: "Mango backend unavailable. Check MANGO_API_ORIGIN.",
    }),
  );
}

// Forward only Mango's API paths and session, never Vercel platform credentials.
function forward(req, res, origin) {
  const target = new URL(origin);
  if (
    target.protocol !== "https:" ||
    target.host === req.headers.host ||
    target.username ||
    target.password ||
    target.pathname !== "/"
  )
    return unavailable(res);
  const headers = { "x-forwarded-proto": "https" };
  for (const h of ["content-type", "sec-fetch-site"])
    if (req.headers[h]) headers[h] = req.headers[h];
  const session = req.headers.cookie?.match(
    /(?:^|; *)mango=[a-f0-9]{64}(?=;|$)/,
  )?.[0];
  if (session) headers.cookie = session.replace(/^; */, "");
  const upstream = request(
    target,
    { method: req.method, path: req.url, headers, timeout: 55000 },
    (response) => {
      res.setHeader("Cache-Control", "no-store");
      for (const h of [
        "content-type",
        "content-disposition",
        "content-security-policy",
        "x-content-type-options",
        "set-cookie",
      ])
        if (response.headers[h]) res.setHeader(h, response.headers[h]);
      res.writeHead(response.statusCode);
      pipeline(response, res, () => {});
    },
  );
  upstream.on("timeout", () => upstream.destroy());
  upstream.on("error", () => unavailable(res));
  req.on("aborted", () => upstream.destroy());
  req.pipe(upstream);
}
export default async function handler(req, res) {
  const url = new URL(req.url, "https://mango.invalid");
  if (["/api", "/api/", "/api/index"].includes(url.pathname))
    req.url = "/api/" + (url.searchParams.get("route") || "");
  if (!/^\/api\/[\w-]+(?:\/[\w-]+)?$/.test(req.url.split("?")[0])) {
    res.writeHead(404);
    return res.end();
  }
  if (process.env.MANGO_API_ORIGIN) {
    try {
      return forward(req, res, process.env.MANGO_API_ORIGIN);
    } catch {
      return unavailable(res);
    }
  }
  process.env.MANGO_SERVERLESS = "1";
  const { default: app } = await import("../server.js");
  return app(req, res);
}
