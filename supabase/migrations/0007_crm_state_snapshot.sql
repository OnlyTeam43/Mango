-- 0007_crm_state_snapshot.sql
-- Live persistent workspace state for MangoLeads CRM, Bot Copilot (Android/Extension), and Webhooks

create table if not exists public.mango_crm_platform_state (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  state jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.mango_crm_platform_state enable row level security;

drop policy if exists "Owners read own crm platform state" on public.mango_crm_platform_state;
create policy "Owners read own crm platform state"
  on public.mango_crm_platform_state for select
  using (auth.uid() = owner_id);

drop policy if exists "Owners upsert own crm platform state" on public.mango_crm_platform_state;
create policy "Owners upsert own crm platform state"
  on public.mango_crm_platform_state for insert
  with check (auth.uid() = owner_id);

drop policy if exists "Owners update own crm platform state" on public.mango_crm_platform_state;
create policy "Owners update own crm platform state"
  on public.mango_crm_platform_state for update
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);
