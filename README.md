# Mango People

> **Great ideas. Better together.**

A private, Apple-inspired collaborative workspace platform for friends and small teams—combining live Directory management, calm project spaces, and a personal Bento scratchpad with a multi-tenant Supabase + Vercel SaaS architecture.

## Phase 1 (Implemented & Verified)
- **Apple-Inspired Mango Design System:** Warm Mango iridescent palette (`#FF9F0A`, `#FFB340`, `#FF6B4A`, `#FF375F`, `#AF52DE`) over crisp Light (`#F5F5F7` / `#FFFFFF`) and Obsidian Dark (`#0B0B0F` / `#15151A`) themes with System theme support and `prefers-reduced-motion` accessibility.
- **Marketing Landing Page (`/`):** Floating frosted glass navigation, pill sub-nav, Mango-gradient display hero with layered product showcase, interactive carousel + 12-column Bento grid, privacy architecture section, and direct **`Workspace`** entry with zero login wall.
- **No-Login Workspace Shell (`/workspace`):**
  - Left-side collapsible **Hamburger Menu** (desktop rail + mobile slide-over drawer) with **Directory** first, **Home Bento** second, and upcoming modules (*Real-time Conversation, Collaboration, Projects & Tasks, Notes & Docs, Calendar & Files, Mango Intelligence*) gated cleanly behind polished **Coming Soon** modals.
  - **Interactive Directory:** Searchable, filterable People, Spaces, and Shared Links with add/edit/delete, pin/favorite, contextual detail panel (desktop sidebar / mobile bottom sheet), and `localStorage` persistence.
  - **Home Bento Scratchpad:** Today's focus tasks, auto-saved quick notes, and live Circle Pulse counters.
  - **Quick Search (`Cmd/Ctrl + K`):** Instant jump across Directory entries and roadmap previews.
- **Supabase & Vercel Foundation:** Multi-workspace relational schema and strict PostgreSQL Row Level Security in `supabase/migrations/0001_initial_schema.sql`, SSR/browser Supabase helpers in `src/lib/supabase/`, and `.env.example`.

## Local Development

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000` (Landing Page) or `http://localhost:3000/workspace` (Direct Workspace).

## Deploying on Vercel & Supabase (Free Tier)
1. Create a free Supabase project and apply `supabase/migrations/0001_initial_schema.sql` via the Supabase SQL Editor or CLI.
2. Copy `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` into Vercel Project Environment Variables.
3. Deploy the Next.js App Router repository directly to Vercel (`npm run build`).
