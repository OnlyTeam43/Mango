-- 0006_multi_agent_crm.sql
-- Multi-Agent Omnichannel CRM (PostgreSQL + pgvector + RLS + DPDP/GDPR Compliance)

create extension if not exists pgcrypto;
create extension if not exists vector;

-- 1. Brand Profile & Versioned Memory
create table if not exists public.crm_brand_profiles (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  version integer not null default 1,
  is_active boolean not null default true,
  company_name text not null,
  industry text not null default '',
  products_services jsonb not null default '[]'::jsonb,
  pricing_rules text not null default '',
  usps jsonb not null default '[]'::jsonb,
  target_audience text not null default '',
  faqs jsonb not null default '[]'::jsonb,
  policies jsonb not null default '{}'::jsonb,
  voice jsonb not null default '{}'::jsonb,
  updated_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_crm_brand_profiles_ws on public.crm_brand_profiles(workspace_id, is_active);

-- 2. RAG Knowledge Docs & Vector Chunks (Gemini text-embedding-004 768 dims)
create table if not exists public.crm_knowledge_docs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  title text not null,
  source_type text not null default 'upload',
  source_ref text not null default '',
  raw_content text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.crm_knowledge_chunks (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  doc_id uuid not null references public.crm_knowledge_docs(id) on delete cascade,
  chunk_index integer not null default 0,
  content text not null,
  embedding vector(768),
  created_at timestamptz not null default now()
);

create index if not exists idx_crm_knowledge_chunks_hnsw
  on public.crm_knowledge_chunks using hnsw (embedding vector_cosine_ops);

-- 3. Omnichannel Contacts & Per-Lead Memory
create table if not exists public.crm_contacts (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name text not null,
  email text not null default '',
  phone text not null default '',
  instagram_handle text,
  whatsapp_handle text,
  company text not null default '',
  role text not null default '',
  location text not null default '',
  source text not null default 'website_form',
  campaign_name text,
  tags text[] not null default '{}',
  custom_fields jsonb not null default '{}'::jsonb,
  ai_score integer not null default 50,
  ai_score_breakdown jsonb not null default '{}'::jsonb,
  assigned_to uuid references auth.users(id),
  consent_marketing boolean not null default true,
  consent_updated_at timestamptz not null default now(),
  auto_reply_enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_crm_contacts_ws_source on public.crm_contacts(workspace_id, source);
create index if not exists idx_crm_contacts_dedupe on public.crm_contacts(workspace_id, lower(email), phone);

create table if not exists public.crm_lead_memories (
  contact_id uuid primary key references public.crm_contacts(id) on delete cascade,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  summary text not null default '',
  preferences jsonb not null default '[]'::jsonb,
  objections jsonb not null default '[]'::jsonb,
  past_purchases jsonb not null default '[]'::jsonb,
  sentiment text not null default 'neutral',
  updated_at timestamptz not null default now()
);

create table if not exists public.crm_messages (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  contact_id uuid not null references public.crm_contacts(id) on delete cascade,
  sender text not null,
  channel text not null,
  body text not null,
  approved_by text,
  grounded_from_memory boolean not null default false,
  created_at timestamptz not null default now()
);

-- 4. Sales Pipeline & Deals
create table if not exists public.crm_pipeline_stages (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  slug text not null,
  label text not null,
  color text not null default '#FF9F0A',
  probability integer not null default 20,
  sort_order integer not null default 1
);

create table if not exists public.crm_deals (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  contact_id uuid references public.crm_contacts(id) on delete set null,
  title text not null,
  stage_slug text not null default 'new_lead',
  value numeric(14, 2) not null default 0,
  probability integer not null default 15,
  expected_close_date date,
  lost_reason text,
  owner_id uuid references auth.users(id),
  last_activity_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 5. Automations, Approvals, Support Tickets & Marketing Campaigns
create table if not exists public.crm_automation_rules (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name text not null,
  active boolean not null default true,
  trigger_type text not null,
  condition_json jsonb not null default '{}'::jsonb,
  actions_json jsonb not null default '[]'::jsonb,
  require_human_approval boolean not null default true,
  runs_count integer not null default 0,
  last_run_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.crm_approval_queue (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  tool_name text not null,
  risk_reason text not null,
  contact_id uuid references public.crm_contacts(id) on delete set null,
  channel text,
  proposed_payload jsonb not null default '{}'::jsonb,
  preview_text text not null,
  status text not null default 'pending',
  decided_by uuid references auth.users(id),
  decided_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.crm_tickets (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  contact_id uuid references public.crm_contacts(id) on delete set null,
  subject text not null,
  channel text not null default 'whatsapp',
  priority text not null default 'medium',
  status text not null default 'open',
  assigned_to uuid references auth.users(id),
  sla_first_response_due timestamptz,
  sla_resolution_due timestamptz,
  resolution_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.crm_campaigns (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name text not null,
  channel text not null default 'whatsapp',
  segment_filter jsonb not null default '{}'::jsonb,
  status text not null default 'draft',
  subject_or_hook text not null default '',
  variant_a text not null default '',
  variant_b text,
  metrics jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- 6. Integrations, DPDP/GDPR Consent & Agent Audit Logs
create table if not exists public.crm_integrations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  provider text not null,
  category text not null,
  connected boolean not null default false,
  encrypted_config text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.crm_consent_records (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  contact_id uuid not null references public.crm_contacts(id) on delete cascade,
  regulation text not null default 'DPDP_GDPR',
  marketing_opt_in boolean not null default true,
  source text not null,
  recorded_at timestamptz not null default now()
);

create table if not exists public.crm_audit_logs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  actor_type text not null,
  actor_id text not null,
  tool_name text not null,
  target_summary text not null,
  approval_status text not null default 'auto',
  pii_redacted boolean not null default true,
  created_at timestamptz not null default now()
);

-- Enable RLS across all new CRM platform tables
alter table public.crm_brand_profiles enable row level security;
alter table public.crm_knowledge_docs enable row level security;
alter table public.crm_knowledge_chunks enable row level security;
alter table public.crm_contacts enable row level security;
alter table public.crm_lead_memories enable row level security;
alter table public.crm_messages enable row level security;
alter table public.crm_pipeline_stages enable row level security;
alter table public.crm_deals enable row level security;
alter table public.crm_automation_rules enable row level security;
alter table public.crm_approval_queue enable row level security;
alter table public.crm_tickets enable row level security;
alter table public.crm_campaigns enable row level security;
alter table public.crm_integrations enable row level security;
alter table public.crm_consent_records enable row level security;
alter table public.crm_audit_logs enable row level security;

-- pgvector semantic similarity search RPC
create or replace function public.match_crm_knowledge(
  p_workspace_id uuid,
  p_query_embedding vector(768),
  p_match_count int default 4
)
returns table (
  chunk_id uuid,
  doc_id uuid,
  content text,
  similarity float
)
language sql
stable
as $$
  select
    c.id as chunk_id,
    c.doc_id,
    c.content,
    1 - (c.embedding <=> p_query_embedding) as similarity
  from public.crm_knowledge_chunks c
  where c.workspace_id = p_workspace_id
    and c.embedding is not null
  order by c.embedding <=> p_query_embedding
  limit p_match_count;
$$;
