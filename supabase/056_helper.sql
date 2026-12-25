-- 056: the AI helper. It stays switched off after this runs, until it's set up in Vercel (DEPLOY.md, "The AI helper").
-- helper_settings: who turned it on, and whether it may see their food diary (off unless they say so).
-- helper_changes: each change it suggested, so nothing saves without a yes and a saved one can be undone. Kept 30 days.
-- helper_spend: what the AI cost each day, in millionths of a US dollar, for the monthly limit. No names.
-- Run once in the Supabase SQL editor. Safe to run twice.
create table if not exists helper_settings (
  user_id text primary key references users(id) on delete cascade,
  food boolean not null default false,
  created_at timestamptz not null default now()
);
create table if not exists helper_changes (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  status text not null default 'waiting' check (status in ('waiting','saving','saved','undone','dropped')),
  area text not null check (area in ('board','fitness','recipe','food')),
  target text,
  title text not null,
  lines jsonb not null default '[]',
  note text not null default '',
  href text not null default '',
  ops jsonb not null,
  undo jsonb,
  created_at timestamptz not null default now(),
  saved_at timestamptz
);
create index if not exists helper_changes_user_idx on helper_changes(user_id, created_at desc);
create table if not exists helper_spend (
  day date primary key,
  calls int not null default 0,
  micros bigint not null default 0
);
alter table helper_settings enable row level security;
alter table helper_changes enable row level security;
alter table helper_spend enable row level security;
grant select, insert, update, delete on helper_settings, helper_changes, helper_spend to app_server;
drop policy if exists app_server_all on helper_settings;
create policy app_server_all on helper_settings for all to app_server using (true) with check (true);
drop policy if exists app_server_all on helper_changes;
create policy app_server_all on helper_changes for all to app_server using (true) with check (true);
drop policy if exists app_server_all on helper_spend;
create policy app_server_all on helper_spend for all to app_server using (true) with check (true);
