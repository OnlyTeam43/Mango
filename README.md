# Mango People — AI Multi-Agent Omnichannel CRM

Industry-grade AI-powered CRM platform designed around **Omnichannel Lead Capture (Instagram, WhatsApp, Meta/Google Ads, Website)** and **Human-Like Conversational Replies grounded in Brand + Lead Memory**.

## 1. Architecture Summary

* **CRM Main Agent (`src/lib/crm/agents/mainAgent.ts`)** — Active in Phase 1. Executes contact management, lead scoring, deduplication, pipeline management, automations, support tickets, marketing segmentation, NL reports, and Brand-Memory human conversation replies end-to-end.
* **3 Locked Domain Node Agents (`src/lib/crm/agents/nodes/`):**
  * `sales_node` (`ENABLE_SALES_AGENT=false`)
  * `marketing_node` (`ENABLE_MARKETING_AGENT=false`)
  * `support_node` (`ENABLE_SUPPORT_AGENT=false`)
  * Each exists as a locked typed stub returning `423 Locked` (`Locked / Coming soon`) until enabled. Unlocking a Phase 2 node requires zero changes to the Main Agent core code—simply implement the node handler and flip its env flag to `true`.
* **Provider-Agnostic LLM Adapter (`src/lib/crm/agents/llmAdapter.ts`)** — Prioritizes **Google Gemini** (`GEMINI_API_KEY`), with seamless fallback support for **OpenAI** and **Anthropic Claude**, plus a built-in Brand-Memory sandbox fallback if no API key is configured yet.
* **Brand & Lead Memory Guardrail (`src/lib/crm/agents/memoryGuardrail.ts`)** — Retrieves versioned Brand Profile, RAG Knowledge chunks (`pgvector` / cosine vector search), and per-lead memory before generating any message, scrubbing banned words and refusing ungrounded claims.

## 2. Quick Setup (Vercel + Supabase + Gemini)

1. Copy `.env.example` to `.env.local` and set:
   * `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
   * `GEMINI_API_KEY` (recommended default)
   * `CRM_META_VERIFY_TOKEN` for Instagram & WhatsApp webhooks
2. Run SQL migrations in Supabase (`supabase/migrations/0001` through `0006_multi_agent_crm.sql` with `pgvector`).
3. Install & run locally:
   ```bash
   npm install
   npm run dev
   ```
4. Sign in at `/workspace` and click the free **CRM** button below **Notes & Docs**.

## 3. Optional Docker Local Stack (Postgres + pgvector + Redis)

```bash
docker compose up -d
```

## 4. Connect Instagram & WhatsApp Webhooks

* **Instagram Graph Webhook:** `https://mangoleads.vercel.app/api/crm/webhooks/instagram`
* **WhatsApp Cloud API Webhook:** `https://mangoleads.vercel.app/api/crm/webhooks/whatsapp`
* **Universal Ads & Website Form Capture:** `POST https://mangoleads.vercel.app/api/crm/leads/capture`
* **OpenAPI 3.1 Spec:** `https://mangoleads.vercel.app/api/crm/openapi.json`

## 5. Tests & Verification

```bash
node --test tests/crm-agent.test.ts
npx tsc --noEmit
npm run lint
npm run build
```
