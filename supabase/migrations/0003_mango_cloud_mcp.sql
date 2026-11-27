-- Mango People Phase 2A & 2B — Cloud Sync + Scoped MCP Tokens & Strict RLS
-- Migration: 0003_mango_cloud_mcp.sql

-- ---------------------------------------------------------------------------
-- 1. Scoped MCP / Cross-Platform API Tokens (hashed at rest)
-- ---------------------------------------------------------------------------

create table if not exists public.mcp_tokens (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  label text not null,
  token_prefix text not null,
  token_hash text not null unique,
  scopes text[] not null default array['read', 'write'],
  last_used_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_mcp_tokens_owner on public.mcp_tokens(owner_id);
create index if not exists idx_mcp_tokens_hash on public.mcp_tokens(token_hash);

alter table public.mcp_tokens enable row level security;

create policy "mcp_tokens_owner_select"
  on public.mcp_tokens for select
  using (owner_id = auth.uid());

create policy "mcp_tokens_owner_insert"
  on public.mcp_tokens for insert
  with check (owner_id = auth.uid());

create policy "mcp_tokens_owner_update"
  on public.mcp_tokens for update
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

create policy "mcp_tokens_owner_delete"
  on public.mcp_tokens for delete
  using (owner_id = auth.uid());

-- ---------------------------------------------------------------------------
-- 2. Cloud-Synced Mango CRM Leads
-- ---------------------------------------------------------------------------

create table if not exists public.mango_crm_leads (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  client_id text not null,
  folder text not null check (folder in ('empire', 'cashflow')),
  track text not null default 'General',
  kind text not null default 'contact' check (kind in ('contact', 'audience', 'opportunity')),
  name text not null,
  company text not null default '',
  role text not null default '',
  stage text not null default 'lead' check (stage in ('lead', 'researching', 'contacted', 'qualified', 'proposal', 'won', 'on-hold')),
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  estimated_value text not null default '',
  follow_up_date text not null default '',
  audience_segment text not null default '',
  industry text not null default '',
  persona text not null default '',
  location text not null default '',
  pain_points text not null default '',
  pitch_angle text not null default '',
  email text not null default '',
  phone text not null default '',
  website text not null default '',
  social_handle text not null default '',
  notes text not null default '',
  tags text[] not null default '{}',
  custom_fields jsonb not null default '[]'::jsonb,
  interactions jsonb not null default '[]'::jsonb,
  pinned boolean not null default false,
  source text not null default 'web',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (owner_id, client_id)
);

create index if not exists idx_mango_crm_leads_owner on public.mango_crm_leads(owner_id, folder);

create trigger mango_crm_leads_updated_at
  before update on public.mango_crm_leads
  for each row execute function public.handle_updated_at();

alter table public.mango_crm_leads enable row level security;

create policy "mango_crm_leads_owner_all"
  on public.mango_crm_leads for all
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

-- ---------------------------------------------------------------------------
-- 3. Cloud-Synced Notes & Docs (with checklists & rich markdown)
-- ---------------------------------------------------------------------------

create table if not exists public.mango_notes_docs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  client_id text not null,
  parent_id text,
  folder text not null default 'general' check (folder in ('general', 'empire', 'cashflow')),
  title text not null,
  content text not null default '',
  checklist jsonb not null default '[]'::jsonb,
  tags text[] not null default '{}',
  pinned boolean not null default false,
  source text not null default 'web',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (owner_id, client_id)
);

create index if not exists idx_mango_notes_docs_owner on public.mango_notes_docs(owner_id, folder);

create trigger mango_notes_docs_updated_at
  before update on public.mango_notes_docs
  for each row execute function public.handle_updated_at();

alter table public.mango_notes_docs enable row level security;

create policy "mango_notes_docs_owner_all"
  on public.mango_notes_docs for all
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

-- ---------------------------------------------------------------------------
-- 4. Cloud-Synced Pillar Plans
-- ---------------------------------------------------------------------------

create table if not exists public.mango_pillar_plans (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  client_id text not null,
  folder text not null check (folder in ('empire', 'cashflow')),
  title text not null,
  milestone text not null default '',
  target_date text not null default '',
  status text not null default 'planned' check (status in ('planned', 'in-progress', 'done')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (owner_id, client_id)
);

create index if not exists idx_mango_pillar_plans_owner on public.mango_pillar_plans(owner_id, folder);

create trigger mango_pillar_plans_updated_at
  before update on public.mango_pillar_plans
  for each row execute function public.handle_updated_at();

alter table public.mango_pillar_plans enable row level security;

create policy "mango_pillar_plans_owner_all"
  on public.mango_pillar_plans for all
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

-- ---------------------------------------------------------------------------
-- 5. Cloud-Synced Calendar Events & Shared Files
-- ---------------------------------------------------------------------------

create table if not exists public.mango_calendar_events (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  client_id text not null,
  title text not null,
  event_date text not null,
  event_time text not null default '10:00',
  category text not null default 'meeting' check (category in ('meeting', 'deadline', 'shoot', 'follow-up')),
  folder text not null default 'general' check (folder in ('general', 'empire', 'cashflow')),
  notes text not null default '',
  completed boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  unique (owner_id, client_id)
);

alter table public.mango_calendar_events enable row level security;

create policy "mango_calendar_events_owner_all"
  on public.mango_calendar_events for all
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

create table if not exists public.mango_shared_files (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  client_id text not null,
  name text not null,
  category text not null default 'Docs' check (category in ('Images', 'Docs', 'Scripts', 'Contracts', 'Other')),
  mime_type text not null default 'text/plain',
  size_label text not null default 'Remote',
  storage_path text not null default '',
  external_url text not null default '',
  folder text not null default 'general' check (folder in ('general', 'empire', 'cashflow')),
  notes text not null default '',
  created_at timestamptz not null default timezone('utc', now()),
  unique (owner_id, client_id)
);

alter table public.mango_shared_files enable row level security;

create policy "mango_shared_files_owner_all"
  on public.mango_shared_files for all
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

-- ---------------------------------------------------------------------------
-- 6. Private Storage Bucket for Uploaded & MCP-Ingested Files
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public)
values ('mango-vault', 'mango-vault', false)
on conflict (id) do nothing;

create policy "mango_vault_owner_objects"
  on storage.objects for all
  using (
    bucket_id = 'mango-vault'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'mango-vault'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
