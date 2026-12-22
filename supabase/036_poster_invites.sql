-- 036: poster invites. Friends who open a plan's link can answer with just a first name, no account.
-- key_hash is a one-way hash of a random cookie on their device, different for every plan, so they can change
-- their answer and nobody can follow them from one plan to another. No email, phone or IP address is kept.
-- Answers are deleted 30 days after the plan's day (180 days after answering when no day was set).
-- Run once in the Supabase SQL editor. Until it runs, invite links work as before and ask people to join.
create table if not exists plan_guests (
  id text primary key,
  plan_id text not null references group_plans(id) on delete cascade,
  key_hash text not null,
  name text not null,
  status text not null check (status in ('in','maybe','out')),
  removed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (plan_id, key_hash)
);
alter table plan_guests enable row level security;
grant select, insert, update, delete on plan_guests to app_server;
drop policy if exists app_server_all on plan_guests;
create policy app_server_all on plan_guests for all to app_server using (true) with check (true);
-- How the invite's poster looks.
alter table share_links add column if not exists look text not null default 'photo';
