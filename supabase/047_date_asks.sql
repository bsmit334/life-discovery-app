-- 047: asking someone out (/plan/date). One row per invite: the ideas and days on offer, and the one answer.
-- by_key is a one-way hash of a random cookie on the phone that answered, different for every invite.
-- The name and by_key are wiped 30 days after the date (180 days after it was made when no day was picked).
-- Run once in the Supabase SQL editor. Safe to run twice. Until it runs, "Ask someone out" stays hidden.
create table if not exists date_asks (
  plan_id text primary key references group_plans(id) on delete cascade,
  to_name text not null default '',
  ideas jsonb not null,
  days jsonb not null default '[]',
  time_text text not null default '',
  status text not null default 'waiting' check (status in ('waiting','yes','later','no','off')),
  by_key text,
  by_user text references users(id) on delete set null,
  name text not null default '',
  idea int,
  created_at timestamptz not null default now(),
  answered_at timestamptz
);
create index if not exists date_asks_by_user_idx on date_asks(by_user) where by_user is not null;
alter table date_asks enable row level security;
grant select, insert, update, delete on date_asks to app_server;
drop policy if exists app_server_all on date_asks;
create policy app_server_all on date_asks for all to app_server using (true) with check (true);
