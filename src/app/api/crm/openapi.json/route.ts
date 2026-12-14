import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    openapi: "3.1.0",
    info: {
      title: "Mango Multi-Agent Omnichannel CRM API",
      version: "1.0.0",
      description:
        "Omnichannel Lead Capture (Instagram, WhatsApp, Meta/Google Ads, Website), Brand Memory RAG, and Main Agent + Phase-2 Locked Node Agents.",
    },
    paths: {
      "/api/crm/agents/nodes": {
        get: { summary: "List Main Agent status, LLM providers, and 3 Locked Node Agent feature flags" },
        post: { summary: "Invoke a domain Node Agent (returns 423 Locked when feature flag is false)" },
      },
      "/api/crm/agent/chat": {
        post: { summary: "Run Main Agent orchestration command or draft a Brand-Memory grounded human reply" },
      },
      "/api/crm/leads/capture": {
        post: { summary: "Capture & deduplicate inbound lead from Website forms, Meta Ads, Google Ads, Social, or API" },
      },
      "/api/crm/copilot/analyze": {
        post: { summary: "Analyze open WhatsApp/Instagram chat screen, persist lead + memory to DB, and return human draft reply" },
      },
      "/api/crm/state": {
        get: { summary: "Load persistent CRM workspace state (session or Bearer pairing token)" },
        put: { summary: "Save persistent CRM workspace state" },
      },
      "/api/crm/webhooks/instagram": {
        get: { summary: "Meta Instagram Graph webhook verification challenge" },
        post: { summary: "Ingest Instagram DM/Comment and draft Brand-Memory human reply" },
      },
      "/api/crm/webhooks/whatsapp": {
        get: { summary: "Meta WhatsApp Cloud API webhook verification challenge" },
        post: { summary: "Ingest WhatsApp inbound message and draft Brand-Memory human reply" },
      },
    },
  });
}
