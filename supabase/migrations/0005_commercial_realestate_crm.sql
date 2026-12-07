-- Mango Space Commercial Real Estate CRM Upgrade
-- Migration: 0005_commercial_realestate_crm.sql

-- 1. Extend mango_crm_leads with real estate deal forecasting, WhatsApp & assignment fields
alter table public.mango_crm_leads
  add column if not exists deal_value_numeric bigint not null default 0,
  add column if not exists probability integer not null default 25,
  add column if not exists property_type text not null default 'Commercial',
  add column if not exists whatsapp_number text not null default '',
  add column if not exists expected_close_date text not null default '',
  add column if not exists site_visit_date text not null default '',
  add column if not exists assigned_to text not null default '';

-- 2. Multi-tenant CRM Team Members & Role-Based Access
create table if not exists public.crm_team_members (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  member_email text not null,
  member_name text not null default '',
  role text not null default 'broker' check (role in ('owner', 'admin', 'broker', 'analyst', 'viewer')),
  status text not null default 'invited' check (status in ('active', 'invited')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (owner_id, member_email)
);

create index if not exists idx_crm_team_owner on public.crm_team_members(owner_id);

create trigger crm_team_members_updated_at
  before update on public.crm_team_members
  for each row execute function public.handle_updated_at();

alter table public.crm_team_members enable row level security;

create policy "crm_team_members_owner_all"
  on public.crm_team_members for all
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

-- 3. CRM Workflow Automations
create table if not exists public.crm_automations (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  client_id text not null,
  name text not null,
  trigger_event text not null check (trigger_event in ('lead_created', 'stage_changed', 'followup_due')),
  trigger_value text not null default '',
  action_type text not null check (action_type in ('schedule_followup', 'tag_vip', 'log_reminder', 'notify_team')),
  action_value text not null default '',
  enabled boolean not null default true,
  runs_count integer not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (owner_id, client_id)
);

create index if not exists idx_crm_automations_owner on public.crm_automations(owner_id);

create trigger crm_automations_updated_at
  before update on public.crm_automations
  for each row execute function public.handle_updated_at();

alter table public.crm_automations enable row level security;

create policy "crm_automations_owner_all"
  on public.crm_automations for all
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());
