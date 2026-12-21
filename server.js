import { createCRM } from "./crm.js";
import { cloudApp, configured } from "./cloud.js";
import express from "express";
import fs from "node:fs";
import path from "node:path";
import { parseEnv } from "node:util";

if (process.env.VERCEL !== "1" && !process.env.DB_PATH) {
  try {
    const raw = fs.readFileSync(".env.local", "utf8").replace(/^\uFEFF/, "");
    for (const [k, v] of Object.entries(parseEnv(raw))) {
      if (process.env[k] === undefined) process.env[k] = v;
    }
  } catch {
    // Ignore when .env.local is absent
  }
}

const app = configured() ? cloudApp() : await createCRM();
app.use(express.static("dist"));
app.use((req, res, next) => {
  if (
    req.method !== "GET" ||
    req.path.startsWith("/api/") ||
    req.path === "/auth/callback"
  )
    return next();
  res.sendFile(path.resolve("dist/index.html"));
});
app.listen(Number(process.env.PORT || 3000), "0.0.0.0");
