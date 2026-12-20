do $mango$
declare
  item text;
begin
  -- Use explicit schema names even if the SQL editor resets search_path.
  create schema if not exists mango;
  revoke all on schema mango from public;
  create table if not exists mango.workspaces(id text primary key,owner text not null,name text not null,demo integer default 0,delay integer default 24);
  create index if not exists workspace_owners on mango.workspaces(owner);
  create table if not exists mango.members(
   workspace_id text references mango.workspaces on delete cascade,
   account text not null, role text not null check(role in ('owner','caller')),
   primary key(workspace_id,account));
  create index if not exists by_account on mango.members(account);
  create table if not exists mango.profiles(account text primary key, active text references mango.workspaces, email text not null);
  create table if not exists mango.contacts(
   id text primary key,workspace_id text not null references mango.workspaces on delete cascade,
   name text,phone text,city text,audience text,consent integer,stage text,source text,amount bigint,created text,updated text,
   version integer default 1,memory text default '',requirement text default '',draft text default '',
   "lastAt" text default '',"lastStatus" text default '',marketing integer default 0,tags text default '',
   rowid bigint generated always as identity,unique(workspace_id,phone),unique(workspace_id,id));
  create table if not exists mango.events(
   id text primary key,workspace_id text not null references mango.workspaces on delete cascade,c text,kind text,body text,at text,
   folder text default '',tags text default '',pinned integer default 0,filename text default '',mime text default '',file bytea,
   rowid bigint generated always as identity,foreign key(workspace_id,c) references mango.contacts(workspace_id,id));
  create table if not exists mango.tasks(
   id text primary key,workspace_id text not null references mango.workspaces on delete cascade,c text,title text,due text,status text,auto integer,
   priority text default 'Medium',repeat text default 'Never',completed text default '',
   foreign key(workspace_id,c) references mango.contacts(workspace_id,id));
  create table if not exists mango.groups(id text primary key,workspace_id text not null references mango.workspaces on delete cascade,name text,city text,audience text,url text,count integer);
  create table if not exists mango.invites(workspace_id text references mango.workspaces on delete cascade,g text,c text,status text,primary key(workspace_id,g,c));
  create table if not exists mango.receipts(workspace_id text references mango.workspaces on delete cascade,ref text,contact text,primary key(workspace_id,ref));
  create table if not exists mango.brain(workspace_id text primary key references mango.workspaces on delete cascade,config text,secret text);
  create table if not exists mango.library(id text primary key,workspace_id text not null references mango.workspaces on delete cascade,name text,body text,rowid bigint generated always as identity);
  create table if not exists mango.campaigns(id text primary key,workspace_id text not null references mango.workspaces on delete cascade,name text,due text,body text,rowid bigint generated always as identity);
  create table if not exists mango.recipients(workspace_id text not null references mango.workspaces on delete cascade,campaign text,c text,status text,message text,rowid bigint generated always as identity,primary key(workspace_id,campaign,c));
  create table if not exists mango.decisions(id text primary key,workspace_id text not null references mango.workspaces on delete cascade,at text,kind text,detail text,tokens integer);
  create table if not exists mango.pushes(workspace_id text references mango.workspaces on delete cascade,session text,endpoint text,subscription text,primary key(workspace_id,endpoint));
  create table if not exists mango.calls(id text primary key,workspace_id text not null references mango.workspaces on delete cascade,c text not null,at text not null,direction text not null,status text not null,seconds integer not null,device text not null,
   foreign key(workspace_id,c) references mango.contacts(workspace_id,id));
  create table if not exists mango.devices(id text primary key,workspace_id text not null references mango.workspaces on delete cascade,name text,token text,expires text);
  create table if not exists mango.rate_limits(bucket text primary key,hits integer not null,expires bigint not null);
  create index if not exists expire_rates on mango.rate_limits(expires);
  create index if not exists phone_history on mango.calls(workspace_id,c,at desc);
  create index if not exists call_feed on mango.calls(workspace_id,at desc);
  create index if not exists contact_feed on mango.contacts(workspace_id,created desc,rowid desc);
  create index if not exists activity on mango.events(workspace_id,c,at desc);
  create index if not exists notes on mango.events(workspace_id,kind,at desc);
  create index if not exists scheduled on mango.tasks(workspace_id,status,due);
  create index if not exists task_contact on mango.tasks(workspace_id,c);
  create index if not exists decision_history on mango.decisions(workspace_id,at desc);

  foreach item in array array[
    'workspaces', 'members', 'profiles', 'contacts', 'events', 'tasks',
    'groups', 'invites', 'receipts', 'brain', 'library', 'campaigns',
    'recipients', 'decisions', 'pushes', 'calls', 'devices', 'rate_limits'
  ] loop
    execute pg_catalog.format('alter table mango.%I enable row level security', item);
    execute pg_catalog.format('revoke all on table mango.%I from public', item);
  end loop;
end;
$mango$;
