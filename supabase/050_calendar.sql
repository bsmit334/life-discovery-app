-- 050: connect Lively to your calendar (/calendar). One private address per person that their calendar app reads.
-- token is that address: anyone who has it can read the person's plans, so it is only ever shown to them.
-- readers is when each kind of calendar app last looked, like {"google": "2026-12-23T19:00:00Z"}. No addresses or devices.
-- Run once in the Supabase SQL editor. Safe to run twice. Until it runs, connecting stays hidden.
create table if not exists calendar_feeds (
  user_id text primary key references users(id) on delete cascade,
  token text not null unique,
  include jsonb not null default '{}',
  readers jsonb not null default '{}',
  created_at timestamptz not null default now()
);
alter table calendar_feeds enable row level security;
grant select, insert, update, delete on calendar_feeds to app_server;
drop policy if exists app_server_all on calendar_feeds;
create policy app_server_all on calendar_feeds for all to app_server using (true) with check (true);
