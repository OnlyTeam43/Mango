-- Mango Space CRM — Dual-Pillar Contacts, Target Audiences & Pipeline
-- Migration: 0002_mango_space_crm.sql

create table if not exists public.crm_records (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid references public.workspaces(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  folder text not null check (folder in ('empire', 'cashflow')),
  track text not null default 'General',
  kind text not null default 'contact' check (kind in ('contact', 'audience', 'opportunity')),
  name text not null,
  company text not null default '',
  role text not null default '',
  stage text not null default 'lead' check (stage in ('lead', 'researching', 'contacted', 'qualified', 'proposal', 'won', 'on-hold')),
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  estimated_value text not null default '',
  follow_up_date date,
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
  pinned boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_crm_records_owner on public.crm_records(owner_id);
create index if not exists idx_crm_records_workspace on public.crm_records(workspace_id);
create index if not exists idx_crm_records_folder_stage on public.crm_records(folder, stage);

create trigger crm_records_updated_at
  before update on public.crm_records
  for each row execute function public.handle_updated_at();

create table if not exists public.crm_interactions (
  id uuid primary key default gen_random_uuid(),
  record_id uuid not null references public.crm_records(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  channel text not null default 'note' check (channel in ('note', 'call', 'email', 'dm', 'meeting')),
  note text not null,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_crm_interactions_record on public.crm_interactions(record_id);

alter table public.crm_records enable row level security;
alter table public.crm_interactions enable row level security;

create policy "crm_records_select"
  on public.crm_records for select
  using (
    owner_id = auth.uid()
    or (
      workspace_id is not null
      and exists (
        select 1 from public.workspace_members wm
        where wm.workspace_id = crm_records.workspace_id
          and wm.user_id = auth.uid()
      )
    )
  );

create policy "crm_records_insert"
  on public.crm_records for insert
  with check (owner_id = auth.uid());

create policy "crm_records_update"
  on public.crm_records for update
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

create policy "crm_records_delete"
  on public.crm_records for delete
  using (owner_id = auth.uid());

create policy "crm_interactions_select"
  on public.crm_interactions for select
  using (
    exists (
      select 1 from public.crm_records cr
      where cr.id = crm_interactions.record_id
        and (
          cr.owner_id = auth.uid()
          or (
            cr.workspace_id is not null
            and exists (
              select 1 from public.workspace_members wm
              where wm.workspace_id = cr.workspace_id
                and wm.user_id = auth.uid()
            )
          )
        )
    )
  );

create policy "crm_interactions_insert"
  on public.crm_interactions for insert
  with check (
    author_id = auth.uid()
    and exists (
      select 1 from public.crm_records cr
      where cr.id = crm_interactions.record_id
        and cr.owner_id = auth.uid()
    )
  );

create policy "crm_interactions_delete"
  on public.crm_interactions for delete
  using (author_id = auth.uid());
