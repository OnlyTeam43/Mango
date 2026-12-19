import { cloudApp } from "../cloud.js";
const app = cloudApp();
export default function handler(req, res) {
  const url = new URL(req.url, "https://mango.invalid");
  if (["/api", "/api/", "/api/index"].includes(url.pathname)) {
    const path = url.searchParams.get("route") || "";
    url.searchParams.delete("route");
    req.url = "/api/" + path + url.search;
  }
  return app(req, res);
}
