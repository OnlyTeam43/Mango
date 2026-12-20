-- Private server schema. Only the trusted backend connects as the schema owner.
begin;
create schema if not exists mango;
revoke all on schema mango from public;
set local search_path = mango, pg_catalog;
create table if not exists workspaces(id text primary key,owner text not null,name text not null,demo integer default 0,delay integer default 24);
create index if not exists workspace_owners on workspaces(owner);
create table if not exists members(
 workspace_id text references workspaces on delete cascade,
 account text not null, role text not null check(role in ('owner','caller')),
 primary key(workspace_id,account));
create index if not exists by_account on members(account);
create table if not exists profiles(account text primary key, active text references workspaces, email text not null);
create table if not exists contacts(
 id text primary key,workspace_id text not null references workspaces on delete cascade,
 name text,phone text,city text,audience text,consent integer,stage text,source text,amount bigint,created text,updated text,
 version integer default 1,memory text default '',requirement text default '',draft text default '',
 "lastAt" text default '',"lastStatus" text default '',marketing integer default 0,tags text default '',
 rowid bigint generated always as identity,unique(workspace_id,phone),unique(workspace_id,id));
create table if not exists events(
 id text primary key,workspace_id text not null references workspaces on delete cascade,c text,kind text,body text,at text,
 folder text default '',tags text default '',pinned integer default 0,filename text default '',mime text default '',file bytea,
 rowid bigint generated always as identity,foreign key(workspace_id,c) references contacts(workspace_id,id));
create table if not exists tasks(
 id text primary key,workspace_id text not null references workspaces on delete cascade,c text,title text,due text,status text,auto integer,
 priority text default 'Medium',repeat text default 'Never',completed text default '',
 foreign key(workspace_id,c) references contacts(workspace_id,id));
create table if not exists groups(id text primary key,workspace_id text not null references workspaces on delete cascade,name text,city text,audience text,url text,count integer);
create table if not exists invites(workspace_id text references workspaces on delete cascade,g text,c text,status text,primary key(workspace_id,g,c));
create table if not exists receipts(workspace_id text references workspaces on delete cascade,ref text,contact text,primary key(workspace_id,ref));
create table if not exists brain(workspace_id text primary key references workspaces on delete cascade,config text,secret text);
create table if not exists library(id text primary key,workspace_id text not null references workspaces on delete cascade,name text,body text,rowid bigint generated always as identity);
create table if not exists campaigns(id text primary key,workspace_id text not null references workspaces on delete cascade,name text,due text,body text,rowid bigint generated always as identity);
create table if not exists recipients(workspace_id text not null references workspaces on delete cascade,campaign text,c text,status text,message text,rowid bigint generated always as identity,primary key(workspace_id,campaign,c));
create table if not exists decisions(id text primary key,workspace_id text not null references workspaces on delete cascade,at text,kind text,detail text,tokens integer);
create table if not exists pushes(workspace_id text references workspaces on delete cascade,session text,endpoint text,subscription text,primary key(workspace_id,endpoint));
create table if not exists calls(id text primary key,workspace_id text not null references workspaces on delete cascade,c text not null,at text not null,direction text not null,status text not null,seconds integer not null,device text not null,
 foreign key(workspace_id,c) references contacts(workspace_id,id));
create table if not exists devices(id text primary key,workspace_id text not null references workspaces on delete cascade,name text,token text,expires text);
create table if not exists rate_limits(bucket text primary key,hits integer not null,expires bigint not null);
create index if not exists expire_rates on rate_limits(expires);
create index if not exists phone_history on calls(workspace_id,c,at desc);
create index if not exists call_feed on calls(workspace_id,at desc);
create index if not exists contact_feed on contacts(workspace_id,created desc,rowid desc);
create index if not exists activity on events(workspace_id,c,at desc);
create index if not exists notes on events(workspace_id,kind,at desc);
create index if not exists scheduled on tasks(workspace_id,status,due);
create index if not exists task_contact on tasks(workspace_id,c);
create index if not exists decision_history on decisions(workspace_id,at desc);
do $$ declare item text;
begin
 for item in select tablename from pg_tables where schemaname='mango' loop
   execute format('alter table mango.%I enable row level security',item);
 end loop;
end $$;
revoke all on all tables in schema mango from public;
commit;
