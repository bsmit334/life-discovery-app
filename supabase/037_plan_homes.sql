-- 037: hosting at your place. The address of a plan at someone's home, kept in its own table so it can never
-- be read along with the plan, its public invite or its poster.
-- Only the person who made the plan, the friends they invited themselves, and anyone they say yes to can see it.
-- "shown" holds the ids of people the host said yes to. Addresses are deleted 7 days after the plan's day
-- (60 days after they were last changed when no day was set).
-- Run once in the Supabase SQL editor. Until it runs, plans work as before and hosts send their address themselves.
create table if not exists plan_homes (
  plan_id text primary key references group_plans(id) on delete cascade,
  address text not null,
  detail text not null default '',
  shown jsonb not null default '[]',
  updated_at timestamptz not null default now()
);
alter table plan_homes enable row level security;
grant select, insert, update, delete on plan_homes to app_server;
drop policy if exists app_server_all on plan_homes;
create policy app_server_all on plan_homes for all to app_server using (true) with check (true);
