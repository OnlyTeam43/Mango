-- Mango People — Initial Multi-Workspace SaaS Schema & Strict Row Level Security
-- Migration: 0001_initial_schema.sql

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Shared trigger helpers
-- ---------------------------------------------------------------------------

create or replace function public.handle_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 1. profiles
-- ---------------------------------------------------------------------------

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text not null default '',
  handle text unique,
  avatar_url text,
  avatar_color text not null default '#FF9F0A',
  bio text not null default '',
  timezone text not null default 'UTC',
  status text not null default 'online' check (status in ('online', 'focus', 'away', 'offline')),
  theme_preference text not null default 'system' check (theme_preference in ('light', 'dark', 'system')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create trigger profiles_updated_at
  before update on public.profiles
  for each row execute function public.handle_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(coalesce(new.email, 'member'), '@', 1)),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- 2. workspaces
-- ---------------------------------------------------------------------------

create table if not exists public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  tagline text not null default 'Great ideas. Better together.',
  plan text not null default 'friends' check (plan in ('friends', 'studio', 'scale')),
  accent_color text not null default '#FF9F0A',
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create trigger workspaces_updated_at
  before update on public.workspaces
  for each row execute function public.handle_updated_at();

-- ---------------------------------------------------------------------------
-- 3. workspace_members
-- ---------------------------------------------------------------------------

create table if not exists public.workspace_members (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'admin', 'member', 'guest')),
  title text not null default '',
  joined_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (workspace_id, user_id)
);

create index if not exists idx_workspace_members_workspace on public.workspace_members(workspace_id);
create index if not exists idx_workspace_members_user on public.workspace_members(user_id);

create trigger workspace_members_updated_at
  before update on public.workspace_members
  for each row execute function public.handle_updated_at();

-- ---------------------------------------------------------------------------
-- 4. invitations
-- ---------------------------------------------------------------------------

create table if not exists public.invitations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  email text not null,
  role text not null default 'member' check (role in ('admin', 'member', 'guest')),
  token text not null unique default encode(gen_random_bytes(24), 'hex'),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'revoked', 'expired')),
  invited_by uuid not null references public.profiles(id) on delete cascade,
  expires_at timestamptz not null default (timezone('utc', now()) + interval '7 days'),
  accepted_at timestamptz,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_invitations_workspace on public.invitations(workspace_id);
create index if not exists idx_invitations_email on public.invitations(lower(email));

-- ---------------------------------------------------------------------------
-- 5. directory_entries
-- ---------------------------------------------------------------------------

create table if not exists public.directory_entries (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  entry_type text not null check (entry_type in ('person', 'space', 'link')),
  title text not null,
  subtitle text not null default '',
  description text not null default '',
  url text,
  handle text,
  email text,
  avatar_color text not null default '#FF9F0A',
  icon text,
  category text,
  visibility text not null default 'team' check (visibility in ('private', 'team', 'shared')),
  pinned boolean not null default false,
  tags text[] not null default '{}',
  metadata jsonb not null default '{}'::jsonb,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_directory_entries_workspace on public.directory_entries(workspace_id, entry_type);

create trigger directory_entries_updated_at
  before update on public.directory_entries
  for each row execute function public.handle_updated_at();

-- ---------------------------------------------------------------------------
-- 6. channels
-- ---------------------------------------------------------------------------

create table if not exists public.channels (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name text not null,
  slug text not null,
  topic text not null default '',
  is_private boolean not null default false,
  is_archived boolean not null default false,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (workspace_id, slug)
);

create index if not exists idx_channels_workspace on public.channels(workspace_id);

create trigger channels_updated_at
  before update on public.channels
  for each row execute function public.handle_updated_at();

-- ---------------------------------------------------------------------------
-- 7. channel_members
-- ---------------------------------------------------------------------------

create table if not exists public.channel_members (
  id uuid primary key default gen_random_uuid(),
  channel_id uuid not null references public.channels(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('moderator', 'member')),
  last_read_at timestamptz not null default timezone('utc', now()),
  joined_at timestamptz not null default timezone('utc', now()),
  unique (channel_id, user_id)
);

create index if not exists idx_channel_members_channel on public.channel_members(channel_id);
create index if not exists idx_channel_members_user on public.channel_members(user_id);

-- ---------------------------------------------------------------------------
-- 8. messages
-- ---------------------------------------------------------------------------

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  channel_id uuid not null references public.channels(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  parent_message_id uuid references public.messages(id) on delete cascade,
  body text not null,
  is_pinned boolean not null default false,
  edited_at timestamptz,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_messages_channel_created on public.messages(channel_id, created_at desc);
create index if not exists idx_messages_workspace on public.messages(workspace_id);

-- ---------------------------------------------------------------------------
-- 9. message_reactions
-- ---------------------------------------------------------------------------

create table if not exists public.message_reactions (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.messages(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  emoji text not null,
  created_at timestamptz not null default timezone('utc', now()),
  unique (message_id, user_id, emoji)
);

create index if not exists idx_message_reactions_message on public.message_reactions(message_id);

-- ---------------------------------------------------------------------------
-- 10. projects
-- ---------------------------------------------------------------------------

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name text not null,
  description text not null default '',
  status text not null default 'active' check (status in ('planned', 'active', 'paused', 'completed', 'archived')),
  accent_color text not null default '#FF6B4A',
  lead_id uuid references public.profiles(id) on delete set null,
  target_date date,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_projects_workspace on public.projects(workspace_id);

create trigger projects_updated_at
  before update on public.projects
  for each row execute function public.handle_updated_at();

-- ---------------------------------------------------------------------------
-- 11. tasks
-- ---------------------------------------------------------------------------

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  project_id uuid references public.projects(id) on delete cascade,
  title text not null,
  description text not null default '',
  status text not null default 'todo' check (status in ('todo', 'in_progress', 'review', 'done')),
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high', 'urgent')),
  assignee_id uuid references public.profiles(id) on delete set null,
  due_at timestamptz,
  position integer not null default 0,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_tasks_workspace on public.tasks(workspace_id);
create index if not exists idx_tasks_project on public.tasks(project_id);

create trigger tasks_updated_at
  before update on public.tasks
  for each row execute function public.handle_updated_at();

-- ---------------------------------------------------------------------------
-- 12. task_comments
-- ---------------------------------------------------------------------------

create table if not exists public.task_comments (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  task_id uuid not null references public.tasks(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_task_comments_task on public.task_comments(task_id, created_at asc);

create trigger task_comments_updated_at
  before update on public.task_comments
  for each row execute function public.handle_updated_at();

-- ---------------------------------------------------------------------------
-- 13. documents
-- ---------------------------------------------------------------------------

create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  project_id uuid references public.projects(id) on delete set null,
  title text not null default 'Untitled',
  content text not null default '',
  accent text not null default 'mango',
  is_pinned boolean not null default false,
  is_archived boolean not null default false,
  author_id uuid references public.profiles(id) on delete set null,
  last_edited_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_documents_workspace on public.documents(workspace_id);

create trigger documents_updated_at
  before update on public.documents
  for each row execute function public.handle_updated_at();

-- ---------------------------------------------------------------------------
-- 14. attachments
-- ---------------------------------------------------------------------------

create table if not exists public.attachments (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  uploaded_by uuid references public.profiles(id) on delete set null,
  target_type text not null check (target_type in ('message', 'task', 'document', 'directory')),
  target_id uuid not null,
  file_name text not null,
  mime_type text not null default 'application/octet-stream',
  byte_size bigint not null default 0 check (byte_size >= 0),
  storage_path text not null,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_attachments_workspace on public.attachments(workspace_id);
create index if not exists idx_attachments_target on public.attachments(target_type, target_id);

-- ---------------------------------------------------------------------------
-- 15. notifications
-- ---------------------------------------------------------------------------

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  kind text not null check (kind in ('mention', 'reply', 'task_assigned', 'invite', 'system')),
  title text not null,
  body text not null default '',
  link_path text,
  read_at timestamptz,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_notifications_user_unread on public.notifications(user_id, read_at, created_at desc);

-- ---------------------------------------------------------------------------
-- 16. calendar_events
-- ---------------------------------------------------------------------------

create table if not exists public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  project_id uuid references public.projects(id) on delete set null,
  title text not null,
  description text not null default '',
  location text not null default '',
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  all_day boolean not null default false,
  accent_color text not null default '#FF9F0A',
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  check (ends_at >= starts_at)
);

create index if not exists idx_calendar_events_workspace_time on public.calendar_events(workspace_id, starts_at);

create trigger calendar_events_updated_at
  before update on public.calendar_events
  for each row execute function public.handle_updated_at();

-- ---------------------------------------------------------------------------
-- 17. activity_logs
-- ---------------------------------------------------------------------------

create table if not exists public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  summary text not null default '',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_activity_logs_workspace_time on public.activity_logs(workspace_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Security-definer RLS helper functions (prevents recursive policy evaluation)
-- ---------------------------------------------------------------------------

create or replace function public.is_workspace_member(target_workspace_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.workspace_members wm
    where wm.workspace_id = target_workspace_id
      and wm.user_id = auth.uid()
  );
$$;

create or replace function public.has_workspace_role(
  target_workspace_id uuid,
  allowed_roles text[]
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.workspace_members wm
    where wm.workspace_id = target_workspace_id
      and wm.user_id = auth.uid()
      and wm.role = any (allowed_roles)
  );
$$;

create or replace function public.is_channel_accessible(target_channel_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.channels c
    where c.id = target_channel_id
      and public.is_workspace_member(c.workspace_id)
      and (
        c.is_private = false
        or c.created_by = auth.uid()
        or exists (
          select 1
          from public.channel_members cm
          where cm.channel_id = c.id
            and cm.user_id = auth.uid()
        )
      )
  );
$$;

-- ---------------------------------------------------------------------------
-- Enable Row Level Security on every table
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.invitations enable row level security;
alter table public.directory_entries enable row level security;
alter table public.channels enable row level security;
alter table public.channel_members enable row level security;
alter table public.messages enable row level security;
alter table public.message_reactions enable row level security;
alter table public.projects enable row level security;
alter table public.tasks enable row level security;
alter table public.task_comments enable row level security;
alter table public.documents enable row level security;
alter table public.attachments enable row level security;
alter table public.notifications enable row level security;
alter table public.calendar_events enable row level security;
alter table public.activity_logs enable row level security;

-- ---------------------------------------------------------------------------
-- RLS Policies
-- ---------------------------------------------------------------------------

-- profiles
create policy "profiles_select_shared_workspace_or_self"
  on public.profiles for select
  using (
    id = auth.uid()
    or exists (
      select 1
      from public.workspace_members wm_self
      join public.workspace_members wm_other
        on wm_self.workspace_id = wm_other.workspace_id
      where wm_self.user_id = auth.uid()
        and wm_other.user_id = profiles.id
    )
  );

create policy "profiles_insert_self"
  on public.profiles for insert
  with check (id = auth.uid());

create policy "profiles_update_self"
  on public.profiles for update
  using (id = auth.uid())
  with check (id = auth.uid());

-- workspaces
create policy "workspaces_select_member"
  on public.workspaces for select
  using (
    created_by = auth.uid()
    or public.is_workspace_member(id)
  );

create policy "workspaces_insert_authenticated"
  on public.workspaces for insert
  with check (created_by = auth.uid());

create policy "workspaces_update_admin"
  on public.workspaces for update
  using (public.has_workspace_role(id, array['owner', 'admin']))
  with check (public.has_workspace_role(id, array['owner', 'admin']));

create policy "workspaces_delete_owner"
  on public.workspaces for delete
  using (public.has_workspace_role(id, array['owner']));

-- workspace_members
create policy "workspace_members_select_member"
  on public.workspace_members for select
  using (public.is_workspace_member(workspace_id));

create policy "workspace_members_insert_admin_or_bootstrap"
  on public.workspace_members for insert
  with check (
    public.has_workspace_role(workspace_id, array['owner', 'admin'])
    or (
      user_id = auth.uid()
      and role = 'owner'
      and exists (
        select 1 from public.workspaces w
        where w.id = workspace_id and w.created_by = auth.uid()
      )
    )
  );

create policy "workspace_members_update_admin"
  on public.workspace_members for update
  using (public.has_workspace_role(workspace_id, array['owner', 'admin']))
  with check (public.has_workspace_role(workspace_id, array['owner', 'admin']));

create policy "workspace_members_delete_admin_or_self"
  on public.workspace_members for delete
  using (
    user_id = auth.uid()
    or public.has_workspace_role(workspace_id, array['owner', 'admin'])
  );

-- invitations
create policy "invitations_select_member_or_invitee"
  on public.invitations for select
  using (
    public.is_workspace_member(workspace_id)
    or lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );

create policy "invitations_insert_admin"
  on public.invitations for insert
  with check (
    invited_by = auth.uid()
    and public.has_workspace_role(workspace_id, array['owner', 'admin'])
  );

create policy "invitations_update_admin_or_invitee"
  on public.invitations for update
  using (
    public.has_workspace_role(workspace_id, array['owner', 'admin'])
    or lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );

create policy "invitations_delete_admin"
  on public.invitations for delete
  using (public.has_workspace_role(workspace_id, array['owner', 'admin']));

-- directory_entries
create policy "directory_entries_select_member"
  on public.directory_entries for select
  using (public.is_workspace_member(workspace_id));

create policy "directory_entries_insert_member"
  on public.directory_entries for insert
  with check (
    public.is_workspace_member(workspace_id)
    and (created_by is null or created_by = auth.uid())
  );

create policy "directory_entries_update_creator_or_admin"
  on public.directory_entries for update
  using (
    public.is_workspace_member(workspace_id)
    and (
      created_by = auth.uid()
      or public.has_workspace_role(workspace_id, array['owner', 'admin'])
    )
  );

create policy "directory_entries_delete_creator_or_admin"
  on public.directory_entries for delete
  using (
    public.is_workspace_member(workspace_id)
    and (
      created_by = auth.uid()
      or public.has_workspace_role(workspace_id, array['owner', 'admin'])
    )
  );

-- channels
create policy "channels_select_accessible"
  on public.channels for select
  using (public.is_channel_accessible(id));

create policy "channels_insert_member"
  on public.channels for insert
  with check (
    public.is_workspace_member(workspace_id)
    and (created_by is null or created_by = auth.uid())
  );

create policy "channels_update_creator_or_admin"
  on public.channels for update
  using (
    created_by = auth.uid()
    or public.has_workspace_role(workspace_id, array['owner', 'admin'])
  );

create policy "channels_delete_admin"
  on public.channels for delete
  using (
    created_by = auth.uid()
    or public.has_workspace_role(workspace_id, array['owner', 'admin'])
  );

-- channel_members
create policy "channel_members_select_accessible"
  on public.channel_members for select
  using (public.is_channel_accessible(channel_id));

create policy "channel_members_insert_authorized"
  on public.channel_members for insert
  with check (
    exists (
      select 1 from public.channels c
      where c.id = channel_id
        and public.is_workspace_member(c.workspace_id)
        and (
          (c.is_private = false and user_id = auth.uid())
          or c.created_by = auth.uid()
          or public.has_workspace_role(c.workspace_id, array['owner', 'admin'])
        )
    )
  );

create policy "channel_members_delete_self_or_admin"
  on public.channel_members for delete
  using (
    user_id = auth.uid()
    or exists (
      select 1 from public.channels c
      where c.id = channel_id
        and (
          c.created_by = auth.uid()
          or public.has_workspace_role(c.workspace_id, array['owner', 'admin'])
        )
    )
  );

-- messages
create policy "messages_select_accessible"
  on public.messages for select
  using (public.is_channel_accessible(channel_id));

create policy "messages_insert_accessible"
  on public.messages for insert
  with check (
    sender_id = auth.uid()
    and public.is_channel_accessible(channel_id)
  );

create policy "messages_update_sender"
  on public.messages for update
  using (sender_id = auth.uid())
  with check (sender_id = auth.uid());

create policy "messages_delete_sender_or_admin"
  on public.messages for delete
  using (
    sender_id = auth.uid()
    or public.has_workspace_role(workspace_id, array['owner', 'admin'])
  );

-- message_reactions
create policy "message_reactions_select_accessible"
  on public.message_reactions for select
  using (
    exists (
      select 1 from public.messages m
      where m.id = message_id
        and public.is_channel_accessible(m.channel_id)
    )
  );

create policy "message_reactions_insert_self"
  on public.message_reactions for insert
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.messages m
      where m.id = message_id
        and public.is_channel_accessible(m.channel_id)
    )
  );

create policy "message_reactions_delete_self"
  on public.message_reactions for delete
  using (user_id = auth.uid());

-- projects
create policy "projects_select_member"
  on public.projects for select
  using (public.is_workspace_member(workspace_id));

create policy "projects_insert_member"
  on public.projects for insert
  with check (
    public.is_workspace_member(workspace_id)
    and (created_by is null or created_by = auth.uid())
  );

create policy "projects_update_member"
  on public.projects for update
  using (public.is_workspace_member(workspace_id));

create policy "projects_delete_lead_or_admin"
  on public.projects for delete
  using (
    created_by = auth.uid()
    or lead_id = auth.uid()
    or public.has_workspace_role(workspace_id, array['owner', 'admin'])
  );

-- tasks
create policy "tasks_select_member"
  on public.tasks for select
  using (public.is_workspace_member(workspace_id));

create policy "tasks_insert_member"
  on public.tasks for insert
  with check (
    public.is_workspace_member(workspace_id)
    and (created_by is null or created_by = auth.uid())
  );

create policy "tasks_update_member"
  on public.tasks for update
  using (public.is_workspace_member(workspace_id));

create policy "tasks_delete_creator_or_admin"
  on public.tasks for delete
  using (
    created_by = auth.uid()
    or assignee_id = auth.uid()
    or public.has_workspace_role(workspace_id, array['owner', 'admin'])
  );

-- task_comments
create policy "task_comments_select_member"
  on public.task_comments for select
  using (public.is_workspace_member(workspace_id));

create policy "task_comments_insert_member"
  on public.task_comments for insert
  with check (
    author_id = auth.uid()
    and public.is_workspace_member(workspace_id)
  );

create policy "task_comments_update_author"
  on public.task_comments for update
  using (author_id = auth.uid())
  with check (author_id = auth.uid());

create policy "task_comments_delete_author_or_admin"
  on public.task_comments for delete
  using (
    author_id = auth.uid()
    or public.has_workspace_role(workspace_id, array['owner', 'admin'])
  );

-- documents
create policy "documents_select_member"
  on public.documents for select
  using (public.is_workspace_member(workspace_id));

create policy "documents_insert_member"
  on public.documents for insert
  with check (
    public.is_workspace_member(workspace_id)
    and (author_id is null or author_id = auth.uid())
  );

create policy "documents_update_member"
  on public.documents for update
  using (public.is_workspace_member(workspace_id));

create policy "documents_delete_author_or_admin"
  on public.documents for delete
  using (
    author_id = auth.uid()
    or public.has_workspace_role(workspace_id, array['owner', 'admin'])
  );

-- attachments
create policy "attachments_select_member"
  on public.attachments for select
  using (public.is_workspace_member(workspace_id));

create policy "attachments_insert_member"
  on public.attachments for insert
  with check (
    public.is_workspace_member(workspace_id)
    and (uploaded_by is null or uploaded_by = auth.uid())
  );

create policy "attachments_delete_uploader_or_admin"
  on public.attachments for delete
  using (
    uploaded_by = auth.uid()
    or public.has_workspace_role(workspace_id, array['owner', 'admin'])
  );

-- notifications
create policy "notifications_select_recipient"
  on public.notifications for select
  using (user_id = auth.uid());

create policy "notifications_insert_workspace_member"
  on public.notifications for insert
  with check (
    public.is_workspace_member(workspace_id)
    and (actor_id is null or actor_id = auth.uid())
  );

create policy "notifications_update_recipient"
  on public.notifications for update
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy "notifications_delete_recipient"
  on public.notifications for delete
  using (user_id = auth.uid());

-- calendar_events
create policy "calendar_events_select_member"
  on public.calendar_events for select
  using (public.is_workspace_member(workspace_id));

create policy "calendar_events_insert_member"
  on public.calendar_events for insert
  with check (
    public.is_workspace_member(workspace_id)
    and (created_by is null or created_by = auth.uid())
  );

create policy "calendar_events_update_member"
  on public.calendar_events for update
  using (public.is_workspace_member(workspace_id));

create policy "calendar_events_delete_creator_or_admin"
  on public.calendar_events for delete
  using (
    created_by = auth.uid()
    or public.has_workspace_role(workspace_id, array['owner', 'admin'])
  );

-- activity_logs
create policy "activity_logs_select_member"
  on public.activity_logs for select
  using (public.is_workspace_member(workspace_id));

create policy "activity_logs_insert_member"
  on public.activity_logs for insert
  with check (
    public.is_workspace_member(workspace_id)
    and (actor_id is null or actor_id = auth.uid())
  );
